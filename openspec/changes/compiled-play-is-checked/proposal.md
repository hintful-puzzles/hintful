## Why

Route: `capabilities-own-their-code`, step 1. Two gaps between the compiler
and the engine, both reproduced 2026-12-31:

- **A mode ignores keys the compiler accepts.** `highlights` and
  `buttonOrder`, planted in the descriptions of Net, Bridges, Ascent and
  Signpost, compile. In a reviewer's run of seven modes, 67 pairs of mode and
  key changed neither the drawing, the pointer's moves nor the status line,
  and 17 of them offered a preference that does nothing. `wrap` is refused in
  Net and accepted in Ascent. No shipped game of a mode has one of the 14 keys
  involved, so the cost falls on an author, not a player.
- **No type ties what is emitted to what is read.** `FillPlay`
  (`src/engine/fill/play.ts`) is written by hand, every field optional, and
  `plainPlayOf` (`src/describe/fill/play.ts`) spreads every key it does not
  name. With `FillPlay.carry` and its readers renamed and the compiler left
  alone, the typecheck gave no new error. Whether a behavior test would catch
  it was not tried.

The exclusions are written by hand in at least four places: the schema's
`oneOf` for `play`, `mode-keys.ts`, `DRAWN_ON_THE_GRID` in
`src/describe/fill/shared-board.ts` (five keys, for five modes, leaving out
sequence, follow and tiling), and `cell-only.ts` with the `check*` functions of
`src/describe/fill/play.ts`.

## What Changes

- Each fill mode states the `play` keys it takes, in a leaf the compiler can
  read, as `mode-keys.ts` is. The compiler refuses any other, naming the key
  and the mode.
- The hand-kept lists that statement covers go.
- The `play` a module exports is checked against the engine's type, with an
  unknown key an error. The same for `position`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/mode-keys.ts`, `src/engine/fill/play.ts`,
`src/engine/position/` (its `play` type), `src/describe/fill/`,
`src/describe/description.schema.json` and `docs/descriptions.md`.
