# Architecture Decision Records

One file per decision, [MADR](https://adr.github.io/madr/)-style. Process rules are in
[0001](0001-record-architecture-decisions.md). Copy any existing ADR as the template.

| # | Decision | Date | Status |
|---|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | 2026-10-03 | accepted |
| [0002](0002-modular-monolith.md) | Modular monolith with layered modules | 2026-09-14 | accepted |
| [0003](0003-go-gin-gorm-postgres-stack.md) | Go + Gin + GORM + PostgreSQL | 2026-09-14 | accepted |
| [0004](0004-sql-migrations-as-schema-source.md) | Hand-written SQL migrations are the only schema source | 2026-09-16 | accepted |
| [0005](0005-integration-tests-on-real-postgres.md) | Unit tests plus integration tests on a real Postgres | 2026-09-16 | accepted |
| [0006](0006-ci-fail-fast-pinned-tools.md) | Fail-fast CI with pinned tool versions | 2026-09-17 | accepted |
| [0007](0007-swagger-dev-only-root-basepath.md) | swaggo docs, dev-only UI, root basePath | 2026-09-17 | accepted |
| [0008](0008-soft-delete.md) | Soft delete for athletes and movements, hard delete for measurements | 2026-09-19 | accepted |
| [0009](0009-free-text-load.md) | Prescribed load is free text | 2026-09-19 | superseded by [0034](0034-load-in-kg.md) |
| [0010](0010-coach-jwt-auth.md) | Coach-only JWT auth with in-process rate limiting | 2026-09-20 | accepted |
| [0011](0011-tenant-isolation-single-helper.md) | Tenant isolation through one scoping helper | 2026-09-20 | accepted |
| [0012](0012-no-organization-layer.md) | No organization layer above coach | 2026-09-20 | accepted |
| [0013](0013-response-envelope-explicit-helpers.md) | Response envelope written by explicit helpers | 2026-09-23 | accepted |
| [0014](0014-athlete-list-offset-pagination.md) | Offset pagination and private-by-default athlete list | 2026-10-02 | accepted |
| [0015](0015-child-ownership-via-parent-lookup.md) | Child tables prove ownership through the parent lookup | 2026-10-03 | accepted |
| [0016](0016-current-plan-latest-started.md) | The current plan is the latest one that has started | 2026-10-06 | accepted |
| [0017](0017-plan-day-cap-in-schema.md) | A plan has at most 7 days, enforced by the schema | 2026-10-06 | accepted |
| [0018](0018-workout-logs-snapshot-prescription.md) | Workout logs snapshot the prescription, not the plan rows | 2026-10-07 | accepted |
| [0019](0019-unusable-body-reference-is-a-field-error.md) | An unusable id in the request body is a field error, not a 404 | 2026-10-07 | accepted |
| [0020](0020-movement-filter-vocabularies.md) | Movement muscle group and equipment are closed vocabularies | 2026-10-08 | superseded by [0028](0028-drop-movement-filters.md) |
| [0021](0021-universal-rows-forbidden.md) | Changing a universal row is a 403; another coach's row stays a 404 | 2026-10-08 | accepted |
| [0022](0022-delete-movement-in-use.md) | Deleting a movement a plan uses is allowed, as a soft delete | 2026-10-08 | accepted |
| [0023](0023-migrations-in-compose-service.md) | Migrations run in a one-shot Compose service before the API starts | 2026-10-08 | accepted |
| [0024](0024-trusted-proxies-explicit.md) | Forwarded client IPs are trusted only from configured proxies | 2026-10-10 | accepted |
| [0025](0025-coach-accounts-by-cli.md) | Coach accounts are created by a CLI, not a public signup endpoint | 2026-10-11 | accepted |
| [0026](0026-healthz-cached-not-hidden.md) | /healthz caches its database ping instead of hiding behind a secret path | 2026-10-11 | accepted |
| [0027](0027-platform-package-for-infrastructure.md) | Shared infrastructure lives under internal/platform | 2026-10-12 | accepted |
| [0028](0028-drop-movement-filters.md) | Movement has no muscle group or equipment until the library outgrows search | 2026-10-13 | accepted |
| [0029](0029-blush-theme-day-buttons-home.md) | Light blush theme, with day buttons on the home screen | 2026-10-19 | accepted |
| [0030](0030-react-spa-same-origin.md) | React single-page app, served by Caddy on the API's origin | 2026-10-19 | accepted |
| [0031](0031-auth-token-in-httponly-cookie.md) | The browser's auth token lives in an httpOnly cookie, with no CORS | 2026-10-19 | accepted |
| [0032](0032-current-plans-endpoint.md) | Each athlete's current plan comes from its own endpoint, not the athlete list | 2026-10-19 | accepted |
| [0033](0033-save-day-replaces-blocks.md) | The builder saves a whole day by replacing its blocks | 2026-10-19 | accepted |
| [0034](0034-load-in-kg.md) | Prescribed load is a weight in kg | 2026-11-10 | accepted |
| [0035](0035-plan-share-links.md) | A plan is shared through one stored, expiring token | 2026-11-14 | superseded by [0042](0042-plan-share-links-never-expire.md) |
| [0036](0036-plan-pdf-rendered-in-browser.md) | The plan PDF is an image of the page, made in the browser | 2026-11-14 | accepted |
| [0037](0037-movement-category-stays-text.md) | A movement category stays a normalised name, not a table | 2026-11-16 | accepted |
| [0038](0038-session-attendance-opt-in-table.md) | Session attendance lives in its own opt-in tables, not on `plan` | 2026-11-16 | accepted |
| [0039](0039-backups-pulled-to-laptop.md) | Database backups are pulled to the owner's laptop, not pushed to a bucket | 2026-11-30 | accepted |
| [0040](0040-shared-plan-shows-latest-measurement.md) | The shared plan shows the athlete's latest measurement | 2026-12-01 | accepted |
| [0041](0041-backup-pull-uses-read-only-key.md) | The backup pull uses its own read-only SSH key | 2026-12-03 | accepted |
| [0042](0042-plan-share-links-never-expire.md) | A plan's share link never expires and never changes | 2026-12-05 | accepted |
| [0043](0043-bmi-derived-on-client.md) | BMI is derived on the client, with adult ranges and range-relative words | 2026-12-05 | accepted |
| [0044](0044-ocean-steel-palette.md) | Ocean steel replaces the blush pink palette | 2026-12-12 | accepted |
| [0045](0045-onboarding-guide.md) | Hints follow the coach's work; the tour shows example data | 2026-12-18 | accepted |
