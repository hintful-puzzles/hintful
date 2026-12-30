## Delete before moving

The unused options go first: each is deleted and the typecheck says whether
anything supplied it, tests included. What a test alone supplies goes with that
part of the test. The moved modules are then smaller, and their `State`, `Move`
and `Target` generics can become fill's types where one caller is left.

## What moves, judged by vocabulary and not by who imports it

A count of importers proposes; reading the module decides.

- **Likely to fill**: the candidate and Latin hint modules, the
  `described-*` builders, and `note-taking-cell.ts` and `line-drawing.ts` from
  `mechanics/`.
- **Likely to `position`**: `slide-planner.ts`, `permutation-planner.ts` and
  `permutation-parts.ts`.
- **Stay**: the tilings of `board/grid/`, the algorithms of `generate/`,
  `points/` and the painters of `render/pieces/`. They speak geometry, and are
  what the next game adopts.

Modules move with `scripts/move-modules.mjs`. Generated modules import some of
these paths (`hint/stated.ts`, `hint/step-voice.ts`), so the compiler's paths
move too.

## Folding the edge builder in

`describedEdgeHint` serves one mode, and the firing builder already takes
elements that are no squares. Try the fold once the options are gone. Whether
it fits is not known, and leaving the two apart is an acceptable end.
