## Why

Word Trail's default board crashes its redraw after ordinary play
(reproduced 2026-12-15). A run of left and right presses and drags across
the board, then a redraw, throws `TypeError: Cannot read properties of
undefined (reading '1')` at `errorWords`
(`src/engine/fill/render/layers/live-errors.ts:153`), called from
`src/engine/fill/render.ts:356`. In the app the worker's redraw throws, so
the board stops repainting. This is a significant bug on a typical board,
the second head of `docs/work-management.md` § "What a session files".

How it is reached: `errorWords` places each broken clue by its kind. Exactly
one kind kept at the board's records is handled, the one drawn beneath the
board (`const beneath = setup.counted?.kind ?? setup.listed`, line 145).
Every other kind falls through to `listOf(state.dealt, kind).at[q]`, which
assumes a clue list with cells. A kind declared `at: board` is a
`FieldClue` record with no `at` array (`isFieldClue`,
`src/engine/fill/board.ts`). Word Trail is the only description with two
such kinds (`lengths` and `trail`; `git grep -c 'at: board'
src/games/*/*.description.yaml`), so a broken clue of the second one reaches
`undefined[q]`. Boats, Crossing, Guess, Undead and Wordguess each have one.
(Corrected 2026-12-15 by the reproducer: Word Trail's list is `play.boxes`,
which `beneath` never named, so the kind that crashes is `lengths` itself;
`trail` cannot break. design.md has the detail.)

The engine-wide answer, which this change makes: the placement of a broken
clue is decided per kind when the game is built, and a kind with no place
is an error when the game is built, not at a player's redraw. This makes
the whole class impossible, not only Word Trail's case.

## What Changes

- `errorWords`' chain of `includes` tests becomes a per-kind placement,
  computed once in `render/setup.ts` from the description: line, margin,
  slot, disc, center, gap, the record beneath the board, or none.
- A clue kind at the board that is not drawn beneath the board places its
  breach as decided in design.md (its cells in error, read from its fields),
  not through `listOf`.
- A kind with no placement throws when the game is built.
- A regression case in Word Trail's `wordtrail.cases.yaml` replays a
  position whose lengths are broken, redraws, and counts the boxes drawn in
  error.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-fill-game`: a broken clue of every dealt kind has a place it is
  drawn, decided when the game is built.

## Impact

`src/engine/fill/render/layers/live-errors.ts`,
`src/engine/fill/render/setup.ts`, a test. No save, game ID or preference
changes.
