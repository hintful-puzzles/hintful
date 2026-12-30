# One move target, owned by the engine

## Why

Many games are about finishing in few moves, and each says so differently.
Flood loses the board at a hard limit; Backstop and Slide say `(min 5)`;
shuffled Sixteen, Twiddle and Netslide boards say `(target 7)`; Cube asks for
"as few moves as possible" and gives nothing to aim at. The owner decided on
2026-12-30: one engine-led target, like the timer, as a par in golf, with the
proved minimum where there is one, and no hard limit anywhere.

## What Changes

- The engine works out a target for a board from its game's own planner and
  says it beside the moves: `min` where the planner proves its line shortest,
  `par` where the line is good and unproved. No game declares anything.
- Every board of such a game has one, as the owner asked on seeing the first
  version (2026-12-30): where a planner's line is long, a search made for the
  purpose gives the par. Inertia says its moves, beside the gems.
- Passing the target changes nothing on the board.
- The solved message gives the moves beside the time, against the target.
- A `show-target` preference, on by default, in every game that has a target.
- **BREAKING** Flood is no longer lost on moves. Its limit, its count of lost
  boards, its "Extra moves permitted" setting and its Easy, Medium and Hard go.
  An old ID, link or save opens, its limit read and ignored.
- Sokoban counts pushes, which its planner plans, and not walks.
- An ID no longer writes the minimum (Backstop, Slide); one that holds it
  opens, the number ignored, since the engine works it out.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ts-engine`: the move target, its preference and the solved message.
- `described-position`: the limit goes; which planners give a target.
- `flood`, `backstop`, `slide`, `sokoban`, `sixteen`, `twiddle`, `netslide`,
  `inertia`:
  what each one's status bar and ID say.
- `moving-pieces`, `engine-hints`: wording that named the par or Flood's limit.

## Impact

`src/engine/position/` (planners, board, desc, game), `src/engine/midend/`, the
description schema and compiler, `src/puzzle/` (the readout, the solved
message), the descriptions named above and their cases, `help/features.md`,
`docs/descriptions.md`, `docs/mechanics.md`.
