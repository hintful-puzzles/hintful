## Delete before moving

The unused options go first: each is deleted and the typecheck says whether
anything supplied it, tests included. What a test alone supplies goes with that
part of the test. The moved modules are then smaller, and their `State`, `Move`
and `Target` generics can become fill's types where one caller is left.

Found by it (2026-12-31): besides the builders' options, the description
language's `{ supplied: flag | number | element | elements | words }` had no
description using it and went, its `several` staying. `NoteEncoding` became
`FullNotes`, a function from a cell to its full notes, since every caller's
encoding was a bit a value. The candidate plan is no longer generic.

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

Read and decided (2026-12-31):

| Module | Now in | Why |
| --- | --- | --- |
| `described-firing-hint`, `described-hint`, `described-rules-out`, `tie-steps`, `glance`, `carried` | `fill/hint/` | a firing over a fill board's marks, ending in a `FillMove` |
| `candidate-*`, `latin-hint`, `latin-notes`, `hint-text`, `entry-mistakes`, `pencil-prefs` | `fill/candidates/` | notes, and singles read off them |
| `note-taking-cell`, `line-ahead`, `line-chains` | `fill/` | entry into a cell, and numbered lines; several modes read them |
| `line-drawing` | `fill/trace/` | the trace mode's input |
| `slide-planner`, `permutation-*`, `position-store`, `search-outcome`, `finish-search` | `position/search/` | a search over positions |
| `position-runtime` | `position/` | the family's compiled rules |

Stay in `hint/`: `hint-plan`, `move-judge`, `stated`, `stated-clauses`,
`step-voice`, `callouts`, `hint-reference`, `apart-by-position`,
`rival-judging` and `best-by`. They speak facts, marks, sentences and choices,
neither family's moves. `border-grid` and the wires stay in `mechanics/`:
they are geometry.

Types moved down: `GridSpace` and what a run keeps on it to `board/space/`, the
symmetries to `board/symmetry.ts`, `Traced` beside the walk that returns it.
`points/` reads any record of arrays, and `live-errors.ts` the contract's own
`Violation`. `generate/` reads `GridSpace` from `board/space/`.

Modules move with `scripts/move-modules.mjs`. Generated modules import some of
these paths (`hint/stated.ts`, `hint/step-voice.ts`), so the compiler's paths
move too.

## Folding the edge builder in

`describedEdgeHint` serves one mode, and the firing builder already takes
elements that are no squares. Try the fold once the options are gone. Whether
it fits is not known, and leaving the two apart is an acceptable end.

Tried 2026-12-31, and it does not fit. A span's step needs its own reading of
facts into targets (the fewest and most a span may still hold, before and
after), its own move, its own track, its drawing of terms and its refusal of a
contradiction, so each would be an option with one user, which is what this
change removes. What the two have in common they already share: `ladderWalk`,
`judgeWalked`, `statedSentence` and `spokenOf`. With one caller the edge
builder is no shared shape either, so it went into it, `fill/spans/hint.ts`.

## What the moves cost

`enrollment.ts` reads the text of every family module, since a family's files
count as its games' code. So a push that changes a moved module runs the
guards that import it whole, where a module of `hint/` narrowed them to the
games that reach it. Every module of `fill/` and `position/` already cost this.
