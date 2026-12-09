# Design

## Context

Filed 2026-12-09 from `describe-the-whole-catalog` task 1.5, whose design.md
§ "What every group does" binds this change. Non-test TypeScript at filing:
Inertia 2,431 lines (`solver.ts` 673, `render.ts` 471, `hint.ts` 431,
`state.ts` 399, `index.ts` 315, `generator.ts` 126), Sokoban 3,031
(`solver.ts` 853, `hint.ts` 525, `render.ts` 414, `state.ts` 426,
`index.ts` 358, `generator.ts` 260, `motion.ts` 153).

Nothing else is read yet. Task 1.1 writes the gap lists, and this file's
sections are added from them, with the order, the decisions and the drafts.

## Carried from gaps.md § "Moving pieces"

- Met for later games, from Slide and Thrums: a hold gesture and a full
  search; losses counted in the `Ui` and a layer that shows a loss
  (Inertia); a press that makes one of two moves.
- Run until blocked is stated in Inertia's description, and has no drawing
  or planner on the position board yet.
- New by the group's own list: a push, a walk then a push as one gesture,
  and a two-ended push search (Sokoban).
- Pegs and Ball Sort: the carry gesture, `reaches` and the planner's numeric
  key are met; their cost lesson (a full-position sweep is 1.9 times the
  hand-written deal) applies to Sokoban's search.
