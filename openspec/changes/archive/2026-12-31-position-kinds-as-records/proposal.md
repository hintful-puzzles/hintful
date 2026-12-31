## Why

Route: `capabilities-own-their-code`, step 2.

In `src/engine/position/` the planners and the ID segments are registries.
How a game draws, how it is played and how it is dealt are not: each is a union
that shared files take apart with `"x" in y`. Measured 2026-12-31 with the
TypeScript checker:

| Axis | Kinds | Checks | Files |
| --- | --- | --- | --- |
| draw | 15 | 80 | 7 (`game.ts` 27, `look.ts` 19, `hint-speaker.ts` 14, `text.ts` 12) |
| gesture | 8 | 41 | 7 (`game.ts` 22, `hint-play.ts` 12) |
| start | 18 | 25 | `game.ts` |

- **A new kind falls into defaults without a sound.** With a made-up draw kind
  in the union, the typecheck reports only `look.ts:428` and `text.ts:80`; the
  size, the preferred tile and the callouts (`sizeOf`, `preferredTileOf`,
  `calloutCellsOf` in `game.ts`) take the grid's.
- **`game.ts` is mostly capability code**: about 990 of its 1,697 lines, 467 of
  them deals. It imports 87 modules, and 83 commits touched it from 2026-12-01
  to 12-31.
- `PositionUi` has 23 fields, each but `cursor` one gesture's or feature's.

Fill had the same shape until `fill-modes-own-their-board` gave its modes
records. Since then Lamps changed `fill/game.ts` by one line, while Mikado,
Beadwork and Backstop changed `position/game.ts` by +71, +62 and +52.

## What Changes

- One record for each kind of start, of drawing and of gesture, in the kind's
  own file and listed in a registry, as `planners/registry.ts` does it. A field
  whose answer may be "the grid's" is required, so the author chooses.
- `game.ts` assembles, and names no kind.
- What a gesture keeps in the `Ui` is in its slot, as `fill/slot.ts` does it.
- `compile-position-play.ts` (2,902 lines) is split by what it compiles:
  gestures, drawing, ID segments, sizes and menu. The segments are checked from
  one table, as `describe/fill/id-checks.ts` does it.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/position/`, `src/describe/compile-position-play.ts` and
`compile-position-deal.ts`, and `docs/engine-catalog.md`.
