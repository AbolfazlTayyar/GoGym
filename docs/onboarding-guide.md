# Onboarding guide

How the first-login guide works, how to extend it, and where its redesign stands. The decision and
rejected options are in [ADR 0045](adr/0045-onboarding-guide.md); the look is the
[guide-hints board](design/boards/onboarding-guide/guide-hints.png).

## What it is

Two parts, both in `web/src/guide/`:

- **Hints.** Bubbles that appear by themselves on the coach's real screens while they work, one at
  a time. Each points at one control with a ring and waits until the coach does the real thing
  (or taps «باشه» on an information tip). No example data; the page stays usable under them.
- **The tour.** «راهنمای برنامه» in the sheet behind «سلام مربی». A modal that shows the real pages
  with example data (`example.ts`), inert, one lit control per step. It is replayable; hints are not.

## Files

| File | Job |
|---|---|
| `hints.ts` | The hint list, in priority order, plus `whereHint` and the skip lists `athleteAdded` / `planWritten`. |
| `Hints.tsx` | Picks the first waiting hint whose target is on screen, waits `settleMs` and for the coach to stop touching / typing / swiping, then shows it. Marks hints done. |
| `progress.ts` | Progress per coach in `localStorage` (`gogym.hints.<coachId>`): `{ done: string[], off: boolean }`. |
| `steps.ts`, `Guide.tsx`, `GuideRoot.tsx`, `ExampleScreen.tsx`, `example.ts`, `state.ts` | The tour. |
| `Spotlight.tsx`, `spot.ts`, `Guide.module.css` | The ring, dim and bubble, shared by both. |
| `chime.ts`, `SoundButton.tsx` | The arrival chime and its mute button (step 4 below proposes removing them). |
| `Hints.test.tsx`, `Guide.test.tsx` | Hint order and rules; every tour target exists on its screen. |

Wiring: `<Hints>` is mounted in `web/src/components/RequireAuth.tsx`; `<GuideRoot>` in `web/src/main.tsx`; the tour opens from `SignOutSheet.tsx`.

## How a hint is defined

```ts
{
  id: "share",              // stored in progress.done; never rename a shipped id
  title: "…", text: "…",
  target: '[data-hint="…"]',// the ringed control; present only on the screen and state it's about
  doneWhen: '…',            // selector whose appearance means the coach did it (omit = info tip, closes with «باشه»)
  tip: true,                // has doneWhen but also offers «باشه»
  after: "save",            // waits until that hint is done
}
```

Screens mark controls with `data-hint` (directly or through a `hint` prop on `BigButton`,
`PillButton`, `SessionToggle`, `Adder`). A marker can be conditional (`hint={dirty ? "save" : undefined}`) so the hint shows only in the right state.

On a coach's first load (no saved progress) the app asks whether they already have athletes or
plans and pre-marks `athleteAdded` / `planWritten` as done, so an existing coach doesn't get
onboarding they don't need. When adding or removing onboarding hints, keep those lists in step.

## The current hints (9)

1. `athlete`: add the first athlete
2. `new-plan`: write a plan
3. `movement`: first movement
4. `superset`: tip
5. `save`
6. `swipe`: tip
7. `open-day`
8. `share`: tip
9. `session`: tip, only when a plan counts sessions

`whereHint` («راهنما رو دوباره می‌خواین؟») shows once on home after «فعلاً نه».

## Adding a guide for a future feature

**A hint (the usual case)** is two lines:

1. Mark the control: `data-hint="my-feature"`.
2. Add an entry to the **end** of `hints` in `hints.ts` (list order is priority, so it never
   jumps ahead of onboarding on a shared screen; or give it `after: "save"`).

That's enough for every coach, old and new: progress is a list of finished ids, so a new id is
"not done" for everyone and shows the first time they reach that screen, once. No version flag,
no migration. Add a case to `Hints.test.tsx`.

Known blocker until step 3 is done: **a coach who tapped «فعلاً نه» has `off: true` and never sees
any hint again, including new feature hints.** These are the experienced coaches a feature hint is
for. Do step 3 (remove the global off) before shipping the first feature hint.

**A short tour of its own** (rare): `Guide` plays the fixed `steps` list. A feature tour would need
`Guide` to take its steps as a prop and an entry point to open it. Build that only when a feature
actually needs it. A new query on a tour screen needs an example answer in `example.ts`, or the
tour calls the API.

Renaming a marked control silently loses its hint; `Hints.test.tsx` covers only the order.

## Redesign status (December 2026)

A product review of the board found the guide too long and its exit risky. Agreed plan, one step
at a time, each approved before building:

| Step | What | Status |
|---|---|---|
| 1 | Cut hints from 15 to 9. Dropped `athlete-fields`, `attendance`, `builder-back`, `measurements`, `day-back`, `profile-back`. Board redrawn. | Done |
| 2 | Merge hints shown back to back on one screen | Nothing left to merge after step 1 |
| 3 | Make «فعلاً نه» safe: rename to «رد کن», close only the current hint (mark it done), drop the `off` flag and the "stop all" behaviour; one button per bubble («رد کن» on action hints, «باشه» on tips); `whereHint` becomes the last hint for everyone. Touches `Hints.tsx`, `progress.ts`, `hints.ts`, tests, board, ADR 0045's "«فعلاً نه» stops them all". | Proposed, awaiting approval |
| 4 | Remove the chime and speaker button: delete `chime.ts`, `SoundButton.tsx`, the mute setting, the two sound icons in `data.js` / `icons.tsx`, the two chime tests, the board's speaker and "Sound turned off" frame, ADR's chime paragraph. | Proposed, awaiting approval |
| 5 | Drop the dim for hints (ring only) | Tried and reverted at the owner's request: the dim stays |
| 6 | Shorten copy to one line starting with a verb; send the 9 texts for approval first | Not started |
| 7 | Bubble never covers its target; mostly holds already, check frame 4 (superset) on a phone | Not started |

Open question: on the board, «+ سوپرست»'s white pill was removed (the app has none), but with the
dim the board can't show an undimmed hole, so the ring looks muddy. Option (a): give it the open
card's own pale background. Option (b): leave it. Recommended: (a). Not decided.

The guide code, ADR 0045 and the board are not committed yet.

## Updating the board

The board is HTML in `design/boards/onboarding-guide/src/guide-hints.html`; the PNG is rendered
from it with headless Chrome and cropped to content plus 14px:

```sh
google-chrome-stable --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --window-size=1406,6200 --screenshot=board.png \
  "file://$PWD/docs/design/boards/onboarding-guide/src/guide-hints.html"
magick board.png -format '%@\n' info:   # e.g. 1406x4138+0+45 → height 4138+45+14
magick board.png -crop 1406x4197+0+0 +repage docs/design/boards/onboarding-guide/guide-hints.png
```

Frames are `<div class="col">` blocks, three per `<div class="row">`; numbers in each `<h2>` and
in the intro paragraph are by hand. A lit element carries `class="hole"`.
