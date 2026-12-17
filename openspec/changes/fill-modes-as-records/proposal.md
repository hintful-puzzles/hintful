## Why

The architecture review of 2026-12-15 found that three objects of the fill
engine, and one dispatch of the position engine, grow by a field or a
branch for each capability added. Every capability can see and overwrite
every other's state, and adding a mode means editing the hub in several
places. Figures re-checked 2026-12-15, the planner kinds and the casts
2026-12-17:

- **`FillUi`** (`src/engine/fill/play.ts:461`) has about 60 optional fields,
  and each gesture keeps a drag slot of its own: `claim`, `squarePress`,
  `stroke`, `hubDrag`, `followDrag`, `spanDrag`, `noteDrag`, `sequence`,
  `turns` and so on.
- **`FillPlay`** (`play.ts:67`) has 69 members.
- **`fillGame`** (`src/engine/fill/game.ts:187`, about 540 lines) is a
  hand-ordered branch over the modes. For example `shaped()` tries hubs,
  then follow, sequence, spans, turns, tiling and parts in turn
  (`game.ts:341`). Further down, `buttons` applies only when the other
  inputs are all null.
- **Cross-mode special cases leak into shared code.** For example
  `countsNumbers` (`game.ts:162`) tests `play.sequence` and `play.turns` by
  name.
- **The position engine's hint** (`src/engine/position/hint.ts`) dispatches
  its 15 planner kinds with an `"untangles" in planner` … chain at line
  780, inside `positionHint` (line 230, about 1,000 lines). Only `slides`
  has two users.
- **The generic `C`** (the clue record) is undone by casts: 119
  `as keyof C` casts across `src/engine`.
- **Layout and naming:**
  - `src/engine/fill/` has 136 top-level files beside well-organized
    subdirectories.
  - Drawing modules are named `-render` in fill (8) but `-draw` in
    position (12).
  - Bare names (`along`, `alone`, `tie`, `done`, `click`, `picks`,
    `changed`) do not say what they are.
  - Nothing in the names says that the boundary between `fill/` and
    `position/` is the game family (filling games against planning games),
    though there are no cross-imports between the two.

`fill-engine-by-concern` (archived) already set the rule that a concept is
a module that registers with the code that runs it. The modes never did.

## What Changes

- **A fill mode is one record.** It has a name, how it is detected from the
  compiled module, its Ui state (one field of its own type, under the
  mode's key), and its input, render, status and status-count hooks.
  `fillGame` iterates the registered modes in one declared order, and no
  longer branches on them. `FillUi` keeps the fields every board shares
  (cursor, notes, scroll) plus one keyed slot per mode. `FillPlay`'s
  per-mode options move under each mode's key.
- **A position planner is one record in a registry** keyed by its
  description key. `positionHint` keeps the shared walk and calls the
  planner's own hint. The `in` chain goes.
- **A subdirectory per mode and per planner**, for example
  `fill/sequence/`, `fill/turning/`, `fill/tiling/`, `fill/spans/` and
  `position/planners/pushes.ts`. One drawing suffix (`-draw`) across both
  trees, and the bare names renamed for what they hold.
- **A branded `ClueKind` string replaces the generic `C`**, together with
  its casts.
- **The fill/position boundary is stated**: in `docs/engine-catalog.md`,
  and in the directory names if a rename reads better (a decision recorded
  in design.md).

## Capabilities

### New Capabilities

(none: an internal refactor; no game ID, save, control or picture changes)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/`, `src/engine/position/`, `src/describe/compile-fill.ts`
and `src/describe/fill/` (which write the modes' data), and
`docs/engine-catalog.md` and `docs/descriptions.md` (the paths they cite).
Every fill and position game is exercised, and none changes. Saves and
game IDs are untouched.
