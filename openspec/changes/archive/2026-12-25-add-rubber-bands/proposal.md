## Why

The owner asked for it by name (2026-12-24): "Please build it, I want to try it in
earnest." `next-games` proved that boards of one answer deal, and that a hint has
deductions to give.

## What Changes

- A new game, **Rubber Bands**. The picture shows bands stretched round pegs, all in
  one color, with the band on top seen at each crossing. The player works out
  which lines are one band and paints each band in a color of its own.
- The rules: a band is pulled tight, so it never bends inward or crosses itself;
  it turns at a peg once; the bands were laid one at a time, so one on top of
  another anywhere is on top of it everywhere, and none go round in a circle.
- A hint that explains each step at one peg.
- The engine gains a deduction board whose cells are dealt lines (design.md § "What
  the engine gains").

## Capabilities

### New Capabilities

- `rubberbands`: the game's rules, params, description, generation, solver,
  controls, hint, status bar and look.

### Modified Capabilities

- `described-fill-game` and `description-formulas`: the board of dealt lines and
  its built-ins. Their deltas are written with the code (tasks.md 1).
- `engine-input`: a target selected and then given its value; a key that wears its
  color's symbol. `engine-colors`: an unfinished piece is pale.

## Impact

`src/games/rubberbands/`, `src/engine/fill/`, `src/describe/` and its schema, a
capability fixture, the help page and the icons. No game here changes.
