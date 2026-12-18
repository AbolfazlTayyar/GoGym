# Architecture

How the codebase is shaped, and the precedent later feature modules should follow. This
documents decisions already made in code — if it and the code disagree, the code wins; fix
this doc.

## Package layout

```
internal/
  athlete/ coach/ measurement/ membership/ movement/ plan/   feature modules
  server/                                         wires the features together
  platform/                                       shared infrastructure
    config/ db/ httpx/ search/ tenant/ testutil/ validate/
```

The React frontend lives in `web/` at the repo root, a separate npm project built to static files
(see [ADR 0030](adr/0030-react-spa-same-origin.md)); nothing under `internal/` knows about it.

Features sit directly under `internal/`. Code that features share and that knows no feature goes
in `internal/platform/`. **A `platform` package never imports a feature package.** That rule is
what keeps `platform/` from becoming a miscellaneous folder. `server` imports every feature to
construct it, so it stays out of `platform/`. See [ADR 0027](adr/0027-platform-package-for-infrastructure.md).

## Module layout

Each feature lives in its own `internal/<module>` package, split by responsibility:

| File | Responsibility |
|---|---|
| `model.go` | GORM struct(s) for the module's table(s), tagged to match `migrations/*.sql` exactly. |
| `repository.go` | Persistence — the only place that talks to `*gorm.DB` for this module's tables. |
| `service.go` | Business logic: validation, orchestration, anything that isn't "shape an HTTP response" or "run a query." |
| `handler.go` | Gin handlers, request/response DTOs, and their swagger annotations (see [CLAUDE.md](../CLAUDE.md)). |
| `routes.go` | A `RegisterRoutes` function that mounts the module's endpoints onto the router groups it's given. |

`internal/coach` is the reference implementation of this shape (added in the coach-auth task,
`docs/tasks/backend.md` **[A1]**) — copy its structure rather than inventing a new one.

## Wiring a module in

`internal/server/server.go` is the only place that constructs modules and mounts routes. The
pattern, per module:

```go
repo := <module>.NewRepository(gormDB)
svc := <module>.NewService(repo, ...)
handler := <module>.NewHandler(svc)
<module>.RegisterRoutes(v1, protected, handler)
```

`v1` is the `/api/v1` group; `protected` is the same group with `coach.AuthMiddleware` applied,
for every route that isn't `/auth/*`. Register unauthenticated routes on `v1` directly and
everything else on `protected`.

### When the wiring outgrows `server.go`

Keeping every module's wiring inline in `server.New` is deliberate: it's a few lines per module,
and reading it top to bottom shows the cross-module dependency graph. Revisit it when any of
these happens:

- Module wiring reaches about 10 modules, or finding one in `New` takes scrolling. Next step:
  move the module blocks into `registerModules(v1, cfg, gormDB)` in `internal/server/modules.go`
  and leave `New` with the engine, middleware and infra routes. One wiring place in the package
  still holds, but ADR 0002 names `server.go`, so decide whether that wording needs a
  superseding ADR.
- The same dependencies (logger, clock, config) get passed to most constructors. Bundle them in
  a small `Deps` struct.
- A module needs to start and stop something (a background worker, scheduled reminders). That
  needs an `App` with `Run`/`Shutdown` instead of `router.Run`, and is the point to weigh a DI
  framework with lifecycle hooks such as `uber-go/fx`.

Don't reach for a DI framework or `init()` self-registration before that. Both hide the
dependency graph that the inline wiring makes visible.

## Tenant isolation

Every coach-owned table carries `coach_id`, and `internal/platform/tenant` is the single place that
scoping decision is made. The reason is leak-prevention, not future-proofing: a rule enforced
by discipline across a dozen handlers is one forgotten `WHERE` away from serving one coach's
athletes to another.

- `tenant.Scope(db, coachID)` returns `db.Where("coach_id = ?", coachID)`. Every repository
  query against a tenant-owned table must be built from this, never a hand-written
  `.Where("coach_id = ?", ...)` — see [CLAUDE.md](../CLAUDE.md#data-access-conventions).
  Constructing an unscoped query for a tenant-owned table should look visibly wrong in review.
- `tenant.ScopeWithUniversal(db, coachID)` widens that to `coach_id = ? OR coach_id IS NULL`
  for tables with universal, system-seeded rows (today only `movement`). It is for reads only:
  an update or delete must still pick its row through `tenant.Scope`, so a coach can see a
  universal row but never modify it.
- `tenant.SetCoachID` / `tenant.CoachIDFromContext` move the authenticated coach's id through
  the Gin context; `coach.AuthMiddleware` sets it after validating the JWT, handlers/services
  read it from there.
- A lookup that's out of scope for the authenticated coach (another coach's row) must 404, not
  403 — don't leak that the row exists at all.
- A child row with no `coach_id` that is addressed by its own id gets a flat route
  (`/plans/:id`, `/measurements/:id`), not one nested under its athlete: a nested path carries a
  parent id the server would then have to check against the child's. The service loads the row,
  then checks its parent through the parent's tenant-scoped lookup (`athlete.Service.Get`) before
  using it, so another coach's child 404s like a missing one — see
  [ADR 0015](adr/0015-child-ownership-via-parent-lookup.md).
- A plan share link is the one read without a coach: its token proves access, so
  `athlete.Repository.FindForSharedPlan` reads the athlete unscoped, for that path only and never to
  pick a row to change — see [ADR 0035](adr/0035-plan-share-links.md).
- A write to a universal row is the one 403 (`forbidden`): the coach can already read that row,
  so refusing it openly leaks nothing — see [ADR 0021](adr/0021-universal-rows-forbidden.md).
- Postgres row-level security was considered as defense in depth and deliberately deferred:
  v1 has exactly one enforcement path —
  this package — so a second, DB-level copy of the same rule is redundant until something else
  (a background job, an admin console) can construct a query against tenant-owned tables
  outside this path.
- An organization layer above coach is **not planned** — the app stays per-manager (decided
  2026-09-20, superseding the hedge in `docs/product-direction.md` §7). The single choke point
  earns its keep on leak-prevention alone; that it would also make an `org_id` switch a
  one-file change is a side benefit, not a roadmap item. Don't design around it.

## Response envelope

Every `/api/v1` body goes through the explicit helpers in `internal/platform/httpx` (shape and usage in
[CLAUDE.md](../CLAUDE.md#api-response-conventions)). A response-rewriting middleware that
wrapped whatever a handler wrote was considered and rejected:

- It has to buffer every response body in order to re-marshal it.
- It moves the real shape of the response out of the handler, so the handler's swagger
  annotation silently stops describing what the endpoint returns. With explicit helpers, the
  annotation and the code that writes the body stay in the same place.

Gin's own responses that never reach a handler (unmatched path, wrong method, recovered panic)
are routed through the same helpers in `internal/server/fallback.go`, so those aren't the only
bodies a client can't parse.

## Auth

`internal/coach` owns the one login this app has: login, JWT issuance/validation, and
`AuthMiddleware`. Login sets the JWT as the httpOnly `gogym_auth` cookie and logout clears it;
the middleware reads that cookie, or a Bearer header for Swagger UI, curl and other non-browser
clients. The frontend shares the API's origin, so there is no CORS middleware — see
[0031](adr/0031-auth-token-in-httponly-cookie.md). Passwords are bcrypt-hashed, never logged or stored in plaintext. `/auth/*`
is rate-limited in-process, keyed by both IP and phone (`internal/coach/ratelimit.go`) — a
simple sliding-window limiter, sufficient for v1's single-instance deployment; a
multi-instance deployment would need a shared store instead. The IP is `c.ClientIP()`, which honors
`X-Forwarded-For` only from peers listed in `TRUSTED_PROXIES` (empty trusts none), so a caller
can't pick its own bucket — see [0024](adr/0024-trusted-proxies-explicit.md).

There is no signup endpoint. Coach accounts are created, and passwords reset, with
`cmd/coachctl`, which goes through the same `coach.Service` and is built into the image
(`docker compose exec api coachctl ...`). It reads the password from stdin. A signed-in coach
changes their own password with `PUT /api/v1/coaches/me/password`, rate-limited per coach; it
leaves other sessions signed in, and a forgotten password still needs `coachctl`. Self-service
signup returns when a second coach needs it — see [0025](adr/0025-coach-accounts-by-cli.md).
