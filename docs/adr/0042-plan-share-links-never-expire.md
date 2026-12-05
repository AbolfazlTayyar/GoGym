# 0042 — A plan's share link never expires and never changes

- Status: accepted
- Date: 2026-12-05
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

[ADR 0035](0035-plan-share-links.md) gave each plan one token that expired 30 days after the
coach's latest share, and replaced the token on every share. In use, that broke links athletes
already had: the athlete bought the plan and keeps it, but the link died after 30 days, or as
soon as the coach tapped "copy link" again for anyone. Links already sent sit in chats we can't
reach, so every rule that ends a link breaks one the coach can't fix.

## Decision Drivers

- A plan the athlete bought stays readable through the link they were sent.
- Links already sent before this change keep working, including ones past their old expiry.
- A leaked link is low-risk: the plan is a list of movements that needs the coach to explain it.

## Considered Options

1. One permanent token per plan, made on the first share and returned on every share after
2. Keep replacing the token on every share, but drop the expiry
3. Keep the expiry and make it longer

## Decision Outcome

Chosen option: **1**. `POST /plans/:id/share` sets `share_token` only when it is null
(`COALESCE` in one `UPDATE … RETURNING`, so two first shares racing still agree on one token)
and answers 200 with it. `share_expires_at` and its CHECK are dropped, so every token already
stored opens its plan again. `GET /public/plans/:token` loses `status` and `expires_at`, and
`athlete` and `plan` are never null. The rest of 0035 stands: the unscoped read, the 404s for
an unknown token or a deleted plan or athlete, the per-IP rate limit and `X-Robots-Tag: noindex`.
The noindex matters more now, since a link that leaks into a public channel no longer dies on
its own.

Option 2 still breaks a sent link whenever the coach copies the link again. Option 3 only moves
the day the athlete's link breaks.

There is no way to reset a link short of deleting the plan. A "new link" action can be added
later without a schema or API change if a real case needs it.

### Consequences

- Good: a link, once sent, works for as long as the plan exists.
- Good: one column and one CHECK fewer; no expired page to build or test.
- Bad: a leaked link can't be ended without deleting the plan.
