## Why

Route: `ready-the-engine-for-next-games`, step 1.

Two fill modes refuse a description unless it states everything their one
game uses (read 2026-12-19):

- **`play.sequence`** (Ascent): `src/describe/fill/sequence.ts` refuses a
  description that does not word all 25 `SEQUENCE_STEP_IDS`, about nine of
  them for arrows alone (`near`, `nearPlaced`, `nearLine`, `pointer`, `loose`,
  `named`, `tooFar`, `alsoFar`, `pointers`). The Rikudo-like game in
  `next-games` has no arrows, and would have to word them.
- **`play.turns`** (Net): `src/describe/fill/turns.ts` refuses one that does
  not word all 27 `TURNING_STEP_IDS` (seven of them loop and seal traps), and
  the schema requires `loops` (a rule to name) and `reasons` with all four keys
  `fit`, `loop`, `seal` and `strand`. The Net variant without connectivity has
  no loop rule.

Loopy's planner already does it the other way: `src/describe/fill/reasoning.ts`
derives the steps it needs from the roles the description uses
(`TILING_ROLES[role].steps`), and a technique no role names is said by its own
`says`.

## What Changes

- The step ids a sequence or turning description must word follow from what it
  turns on: arrows for the sequence mode; `loops` and each reason key used for
  the turning mode.
- `play.turns.loops` and each key of `play.turns.reasons` become optional in
  the schema, and the mode's drawing, words and hint read each only where it
  is stated.
- Ascent and Net compile and play exactly as before; their descriptions are
  unchanged.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none, unless a requirement's wording changes: see `.openspec.yaml`)

## Impact

`src/describe/fill/sequence.ts`, `src/describe/fill/turns.ts`,
`src/describe/description.schema.json`, `src/engine/fill/sequence/`,
`src/engine/fill/turning/`, a fixture for each mode with the optional parts
left out, and `docs/descriptions.md` where it states these keys.
