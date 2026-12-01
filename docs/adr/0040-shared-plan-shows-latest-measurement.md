# 0040 — The shared plan shows the athlete's latest measurement

- Status: accepted
- Date: 2026-12-01
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

[0035](0035-plan-share-links.md) kept the share link to the coach's name and phone and the
athlete's name, so "the page carries nothing else personal". Coaches want the athlete's latest
body measurement on the plan page and its PDF ([0036](0036-plan-pdf-rendered-in-browser.md)), so
the athlete sees where they stand next to the plan. Weight and girths are personal, so this
narrows 0035's stance; the rest of 0035 stands.

## Decision Drivers

- The athlete is the person the link is sent to, and the numbers are their own.
- The PDF is an image of the page, so whatever the page shows, the PDF shows.
- No new setting for one coach to manage.

## Considered Options

1. Always include the latest check-in, read when the link is opened
2. A per-share opt-in the coach ticks when sharing
3. The latest value of each metric, each possibly from a different date

## Decision Outcome

Chosen option: **1**. `GET /public/plans/:token` adds `latest_measurement`: the newest check-in by
date (ties as in the measurement list), with its date and the eight metrics, unrecorded ones
null; no ids or timestamps. It is null when the athlete has none and when the link has expired.
It is read when the link opens, so a check-in recorded after sharing shows without re-sharing.
Option 2 adds a column and a toggle for a choice the coach makes the same way every time; it
can still be added if a coach asks to hide it. Option 3 would show numbers under one date that
weren't measured on that date.

### Consequences

- Good: the athlete's page and PDF carry their current numbers with no extra step for the coach.
- Bad: anyone holding a live link also sees the athlete's latest weight and girths.
