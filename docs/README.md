# GoGym — Docs

Start here. Every document below has one job; if two of them seem to disagree, the one listed
higher wins.

## Working documents

| Document | What it is | When you touch it |
|---|---|---|
| [tasks/](tasks/README.md) | The build checklists — backend, deployment and frontend in separate files, one task per feature, each with a paste-ready prompt and a checkpoint. Tracks progress with ✅ / ⬜. | Constantly. This is the doc you work from. |
| [spec.md](spec.md) | What v1 is and, just as importantly, what it is not. Users, entities, the six MVP features, out-of-scope list. | When scope changes. Rare on purpose. |
| [er-diagram.md](er-diagram.md) | The schema. Hand-maintained, **not** generated. | In the **same commit** as any migration — see [CLAUDE.md](../CLAUDE.md). |
| [architecture.md](architecture.md) | The module layout new feature modules should follow, how they're wired into `internal/server`, and the tenant-isolation pattern (`internal/platform/tenant`), and which packages belong in `internal/platform`. | When a new module's shape or wiring deviates from `internal/coach`'s precedent, or the tenant-scoping decision changes. |
| [onboarding-guide.md](onboarding-guide.md) | How the first-login hints and the tour work, how to add a hint for a new feature, and where the guide's redesign stands. | When changing the guide or adding a feature hint. |
| [adr/](adr/README.md) | Architecture Decision Records — one file per decision, with the options that were rejected and why. | When a task makes a decision with real alternatives — see [CLAUDE.md](../CLAUDE.md#architecture-decision-records). |

## Product thinking

This exists because the goal shifted from "a tool for one coach" to "something other coaches pay
for." It is not committed scope.

| Document | What it is |
|---|---|
| [product-direction.md](product-direction.md) | The post-v1 hypothesis: why v1 alone is hard to sell, what is missing, and in what order to fix it. Explicitly unvalidated — it is reasoning from these docs, not from users. The parts of it that must happen *during* v1 are already folded into [tasks/](tasks/README.md) as the tasks marked `[A1]`–`[A4]`. |
| [stakeholder-brief.md](stakeholder-brief.md) | How the coach works and what they need from the app, in their own words: instant plan lookup in a crowded gym, fast plan writing on a phone, RTL with Jalali dates. Input for the *Frontend stack decision* in [tasks/backend.md](tasks/backend.md). |
| [discussions/](discussions/README.md) | Product and business conversations kept as records: the questions asked, the answers at the time, and the recommendation. Starts with how the app could make money. |
| [design/](design/boards/) | Design boards for the screens, one folder per design topic (`boards/<topic>/`, PNG with its HTML in `src/`), and the palette options. |

If it ever conflicts with [tasks/](tasks/README.md), the task files are what gets built — fix the task text,
don't work from the rationale.

## Generated — do not edit by hand

| Path | Notes |
|---|---|
| [swagger/](swagger/) | Swagger/OpenAPI output from `swag init`. Regenerate with `make swagger` after changing any annotated handler. It is committed because the binary imports it for its registration side effect, so a stale run ships stale docs. The import path is `docs/swagger` — **this directory cannot be moved or renamed** without updating [internal/server/server.go](../internal/server/server.go). |

## Archive

| Path | Notes |
|---|---|
| [archive/prestart-roadmap.md](archive/prestart-roadmap.md) | The original pre-code planning doc — stack choices, architecture shape, the eleven SDLC steps. Its decisions have all been made and now live in the docs above, but the reasoning is still worth having. Kept for history; don't plan from it. |

## Conventions

- Docs are hand-written and reviewed like code. Anything generated goes in its own directory and
  says so at the top.
- A doc that has been superseded moves to `archive/` rather than being deleted — the reasoning
  behind a decision outlives the decision.
- Cross-references use relative links so they work on GitHub and in an editor alike.
