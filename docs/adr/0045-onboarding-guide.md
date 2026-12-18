# 0045 — Hints follow the coach's work; the tour shows example data

- Status: accepted
- Date: 2026-12-18
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

A new coach should learn how the app flows, and be able to see it again. The chosen design dims the
real screens and lights one control at a time. A new coach has no athletes, plans or movements, so
most of those controls don't exist until they make them.

## Decision Drivers

- Example data must never reach the database or be mistaken for the coach's own.
- The guide shows the screens as they are, without a second copy of them to keep up to date.
- Later features may need their own short guide.

## Considered Options

1. Render the real screens with their own router and query cache, pre-filled with example data
2. Create sample athletes and plans in the coach's account
3. Draw separate copies of the screens (slides or animated stories)

## Decision Outcome

Two parts, both in `web/src/guide/` and both drawn in
[guide-hints](../design/boards/onboarding-guide/guide-hints.png) or following it in style.

**Hints** appear by themselves on the coach's own screens, one at a time, as they work: each is
shown when the control it is about is on screen, which the screen marks with `data-hint`, and has been for a moment, so the coach sees the screen first, and never while they are touching it or have a row swiped open. The page
stays usable under them. «فعلاً نه» stops them all.

**The tour** is opened from the account sheet and uses option **1**: a modal layer beside the app's
router, where each step mounts a real page in a memory router with a query cache that already holds
every answer, so nothing is fetched, and the page is `inert`, so nothing can be tapped or saved. A
screen takes what a coach would have typed or swiped from that router's state.

Opening the tour by itself on first login was built first and dropped: it showed the flow, but the
coach learns it better by doing it.

Each bubble arrives with a short two-note chime, made with Web Audio so there is no file to load.
A speaker button on the bubble mutes it, remembered per phone.

Which hints are done is kept in `localStorage`, per coach. Who finishes them isn't recorded.

Option 2 writes rows the coach has to delete and needs a way to tell them apart. Option 3 drifts
from the app with every change to a screen.

### Consequences

- Good: no backend or schema change.
- Good: a redesigned screen shows in the guide as it is; `Guide.test.tsx` fails if a lit control is gone.
- Bad: renaming a marked control silently loses its hint; `Hints.test.tsx` covers only the order.
- Bad: a new query on one of those screens needs an example answer in `guide/example.ts`, or the
  guide calls the API for it.
- Bad: a coach on a new phone, or with cleared storage, sees the hints again.
- Bad: moving hint progress or completion tracking to the server later starts with no history.
