# 0044 — Ocean steel replaces the blush pink palette

- Status: accepted
- Date: 2026-12-12
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

The app was drawn for one coach and its blush pink suits her. Other coaches, men among them, are
about to try it, and a pink app reads as made for women. [ADR 0029](0029-blush-theme-day-buttons-home.md)
chose the blush look. Which palette do the coaches see, and how does the owner get the pink back
exactly if the change is wrong?

## Decision Drivers

- Neutral enough for any coach, but not as cold as plain gray.
- The first coach has to still like it: she picked from boards drawn with each palette.
- Going back to the pink must be exact, not approximate.

## Considered Options

1. Keep the pink
2. Ocean blue, Terracotta, Graphite or Dusty navy ([design/palettes/](../design/palettes/))
3. Ocean steel: Ocean blue's accent `#0077B6` with steel blue-gray tints in place of the cyan ones

## Decision Outcome

Chosen option: **3**, the palette the first coach and the owner picked from the boards. The cyan
tints of plain Ocean blue looked too shiny, so the light tints are steel gray and the ink is a deep
blue-black.

Tokens are renamed by role, not color: `--pink` became `--accent`, `--pinkText` `--accentText`,
`--rose` `--accent2`, `--blush` `--tint`, `--blush2` `--tint2` and `--petal` `--tintLine`, so a
palette change never leaves a name that lies. The colors that were hard-coded across the CSS
(shadows, the sheet background, the warm-brown text on cream, the chart) now come from tokens, so
`tokens.css` is the whole palette except two files that can't read variables:
`public/favicon.svg` and the `theme-color` meta in `index.html`.

### Consequences

- Good: one file changes the palette, and the old one is kept whole in
  `web/src/styles/theme-blush.css`, under the new role names. Importing it after `tokens.css`, and setting the favicon's
  fill to `#FF0057` and `theme-color` to `#FFCBD5`, gives the app exactly as it was at commit
  `ad01ea2`.
- Bad: the names lie. `--accent` and `--tint` hold blues, and the concept 8 boards (and
  `docs/design/src/blush.css`) still draw the pink app.
- Bad: `theme-blush.css` is not imported, so nothing stops it from drifting if a token is added to
  `tokens.css` later. A new token needs its blush value added there too.
