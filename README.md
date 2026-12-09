# GoGym

A coaching app for one gym coach and their athletes. The coach manages athletes and measurements,
builds training plans from a movement library, shares plans as public links or PDFs, and records
attendance. Go API (Gin, GORM, Postgres) plus a React app in `web/`.

Docs: [spec](docs/spec.md), [architecture](docs/architecture.md), [ADRs](docs/adr/README.md),
[ER diagram](docs/er-diagram.md).

## Requirements

- Go (version in `go.mod`)
- Node (version in `web/package.json` `engines`)
- Docker, for Postgres and migrations
- [golangci-lint](https://golangci-lint.run) for `make lint` (optional)

## Run locally

```sh
cp .env.example .env          # defaults work for local dev; keep APP_ENV=development
docker compose up -d db       # Postgres on :5432
docker compose up migrate     # applies migrations/; prints "no change" when current
```

Start the API and the web app in two terminals:

```sh
make run                      # API on http://localhost:8080
cd web && npm ci && npm run dev   # app on http://localhost:5173
```

Vite proxies `/api` and `/healthz` to the API, so open <http://localhost:5173>. Swagger UI is
served at <http://localhost:8080/swagger/index.html> in development only.

There is no signup. Create a coach, then log in with the phone number and password:

```sh
echo 'your-password' | go run ./cmd/coachctl create -first-name Ada -last-name Coach -phone 09123456789
echo 'new-password'  | go run ./cmd/coachctl reset-password -phone 09123456789
```

To try it on a phone over the LAN, run Vite with `npm run dev -- --host`.

## Common commands

| Command | What it does |
|---|---|
| `make test-unit` | Go tests without containers |
| `make test` | Full Go suite; integration tests start Postgres through testcontainers (needs Docker) |
| `make lint` | golangci-lint |
| `make migrate-up` / `migrate-down` | Apply / revert one migration with the `migrate` CLI |
| `make swagger` | Regenerate `docs/swagger/` after changing handler annotations |
| `make web-test` / `make web-build` | Frontend tests / production build |
| `docker compose up --build` | Run the whole stack (db, migrations, API) in Docker |

## Production

The VPS runs the same compose file plus `docker-compose.prod.yml`, which adds Caddy for HTTPS and
unpublishes the API and database ports. In the server's `.env`, set `APP_ENV=production`,
`DOMAIN`, `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`, `TRUSTED_PROXIES=172.30.0.10`,
and a strong `DB_PASSWORD` and `JWT_SECRET`. Then:

```sh
docker compose up -d --build
docker compose exec -T api coachctl create ...   # same flags as above
```

Changing `JWT_SECRET` and restarting the api logs everyone out.
