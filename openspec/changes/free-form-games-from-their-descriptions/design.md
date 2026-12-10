# Design

## Context

Filed 2026-12-10 from `describe-the-whole-catalog` task 1.5, whose design.md
§ "What every group does" binds this change. Non-test TypeScript at filing:
Numgame 1,634 lines (`render.ts` 497, `index.ts` 325, `state.ts` 282,
`solver.ts` 234, `hint.ts` 213, `generator.ts` 56), Cube 2,061 and Untangle
4,187.

All three descriptions state `position`, `freedom: transition`, `moves` and
`steps` already. Nothing else is read yet. Task 1.1 writes the gap lists,
and this file's sections are added from them, with the order, the decisions
and the drafts.

## Carried from gaps.md § "Moving pieces"

- Each of the three is near a model of its own, so the share met may start
  low; a new game is recommended for family (Cube, Untangle), not required.
- Met for later games, from the families before: a press that selects first
  (Same Game), the carry gesture and a target read off the legal moves (Pegs,
  Ball Sort), the aim gesture and a token's travel (Inertia), a full search
  and a score or count in the status bar, a deal at random made good by the
  planner, and `deal.backward`.
- Numgame's places are a list in reading order that no rule reads as a
  rectangle (`space.cells: places`); a pick of two numbers and an operator
  is a move binding a source, a target and which of four moves.
- Cube's tilings are the moving pieces' own, not the fill board's.
- Cost lesson from Inertia and Sokoban: a planner moved into the engine is
  moved, not removed, and counts against the line ratio; § 1.1 says for each
  planner whether it is moved or replaced, and raises a planner kept as the
  game's own with the owner before building.
