## Context

This change belongs to the route `clean-after-the-restructuring`, and it is
the one change of that route that owns `biome.json`'s complexity settings.
The other changes split functions as part of their own restructuring. Each
of them follows the ratchet rule below, so the ceiling falls as the route
goes, and not only in this change's own commits.

The existing requirement, `build-pipeline` "A complexity ceiling is set
from the tree's own distribution", chose the ceiling by the size of the
exception list it produced. In practice the ceiling then never fell: one
suppression exists in the whole tree
(`engine/position/backward-deal.ts:25`), and the ceiling sat at 130.

## Goals / Non-Goals

**Goals:**

- Bring the ceiling to 25 in steps, and keep it there.
- Hold function length and parameter count with the same mechanism.
- Make the falling ceiling the only progress record.

**Non-Goals:**

- Splitting a function only to make its number drop. A split that names
  no concept is worse than the long function. Where no honest split
  exists, the site carries a suppression stating why its shape is
  inherent (input arbitration, a redraw diff, a deduction loop, a
  generated table).
- Rewriting the functions that another change of the route restructures.

## Decisions

**The target is 25, not Biome's default 15.** Solver, geometry and hint
code here has inherent branching (a deduction rung tries several shapes,
and a tile's redraw compares several layers). At 15 the exception list
would be several hundred sites long and would stop being read. 25 is
about where a function still fits on a screen with its branching visible.
Today 374 functions are over 25, so the last step is the long one, and the
earlier steps (100, 80, 60, 40) are each a bounded piece of work: 24, 22,
35 and 92 functions above the next value. The step after 40 is re-measured
when it is reached, and if the 25 step turns out to be mostly inherent
shapes, the target is reconsidered with the owner, not quietly kept or
dropped.

**The ceiling stops at 40; new code is held to 25** (the owner,
2026-12-16). At 40, 377 functions were above 25, spread over 26–40, and
the splits above 40 landed their parts in that band: going on meant
touching most of them for a number. So the tree-wide cap stays at 40, and
`scripts/checks/new-complexity.ts`, a gate step over a commit's or push's
changed files, holds a function the change writes to 25 and one it edits
to its own score. A function is matched across the two versions by its
header line, so a move keeps its score and a rename is a new function.
Biome cannot scope a rule to a diff, and lints only files on disk under
its config's globs, so the step copies both versions beside a config at 25.
15 was weighed and refused: the evidence for any threshold is thin
(Cognitive Complexity tracks reading time and rated difficulty, not
correctness; Muñoz Barón et al., ESEM 2020), and below 25 this code's
deduction and redraw branching would be split for the number. Length is
the next lever: one study finds no classical complexity metric predicts an
LLM's success once length is controlled for (arXiv 2602.07882).

**Length stops at 80; new code is held to 40** (the owner, 2026-12-16).
Measured that day over the non-test code: 25 functions over 120 lines, 65
over 100, 138 over 80, 264 over 60 and 576 over 40. To 80 the splits still
name a concept (a walk's setup, a move's legality and play, a tile's
notes); below about 60 most would split a code emitter, a redraw or a
declarative builder for the number, the shape this design refuses. So the
tree-wide cap stops at 80, as complexity stops at 40, and a function a
change writes is held to 40 lines and one it edits to its own length, by
the same diff-scoped check as complexity (`new-complexity.ts` extended to
length, matching a function by its header line).

**The ratchet rule.** The ceiling equals the tree's highest unsuppressed
score after every commit that touches a function at the top. A commit that
splits the highest function lowers the ceiling in the same diff. This makes
the ceiling a fact about the tree, not a goal. A suppression's reason
states the constraint at the site, and the suppression count is the work
queue (`docs/testing.md` § "Metrics and instruments": "the suppression
list is the work queue").

**Length and parameters ride the same ratchet.**

- `noExcessiveLinesPerFunction` starts at the tree's maximum and steps
  down to 80 lines; new code is held to 40 (below).
- `useMaxParams` starts at 18 and steps down to 6. The fix for a
  many-parameter function is usually an options object, which is also
  what the closure factories need when they are split.
- Biome has no nesting-depth rule. Cognitive complexity already weights
  nesting, so none is added.

**Split order, and ownership.**

1. Left to other changes of the route:
   - `describe/compile-expr.ts` `call()` (128) and its `walk` (129) go to
     `one-formula-semantics`, whose per-built-in table dissolves them.
   - `engine/fill/game.ts` `fillGame` (114, 539 lines) and
     `engine/position/hint.ts` `positionHint` (89, 1,016 lines) go to
     `fill-modes-as-records`, which replaces both with a registry of
     modes and planners.
   - The midend's hint and input state go to `engine-state-has-an-owner`.

   This change does not split them. Those changes come after this one on
   the route, so when a cap's next value is below one of these, the
   function gets a suppression naming the change that replaces it, and that
   change deletes the suppression when it lands; its replacement is then
   held to the cap of the day. Waiting for them instead would hold every
   cap at 129 until stage 4. (2026-12-15: `positionHint`'s length is
   suppressed this way, so the length cap starts at 670.)
2. **This change's own first targets**, the 130–120 cluster, and
   `position/backward-deal.ts:25`, whose suppression hides the tree's
   highest score (183) under a reason that names no inherent shape:
   - `position/path-draw.ts:232`
   - `hint/described-firing-hint.ts:611` (`stepsAt`, and
     `describedFiringHint` around it, 596 lines)
   - `describe/fill/play.ts:310`
   - `generate/divvy.ts:61`
   - `describe/compile-technique.ts:630`
   - `fill/numbers.ts:517`
   - `describe/fill/derive.ts:358`
   - `position/carry-input.ts:122`
   - `fill/render/tile.ts:167`
   - `fill/turning-render.ts:551`
   - `describe/fill/sample.ts:259`
   - `generate/rectangles.ts:129`
   - `describe/compile-position-play.ts:961`
3. `describe/compile.ts` `compileGame` (about 556 lines) is split into
   named passes. `descriptions-in-typescript` emits provenance from the
   same passes, so whichever of the two lands second follows the first's
   pass names.
4. After that, the list `npm run metrics` gives, from the top.

**Test files are outside the length rule.** A test file's `describe`
callback is a list of cases (one runs 3,948 lines), and its length says
nothing about a function's shape. Complexity and parameters still apply to
tests.

**The harness measures what the gate holds.** `npm run metrics` measured
only `src/`, and, since compiled descriptions moved to the gitignored
`src/generated/`, measured them too (its stripped copy is not a git tree):
172 saturated readings that were not ours. It now copies `src`, `scripts`,
`vite-plugins` and `research`, excludes `src/generated/` by name, and lists
the top sites of all three rules. The start snapshot is
`metrics/2026-12-15-start/` in this change.

**No committed report.** The metrics harness already writes the list with
file, line and score under `metrics/<date>/`, on demand and never in the
gate (`build-pipeline` "Refactoring metrics are measured on demand"). The
progress record is the value in `biome.json` and its git history.

## Risks / Trade-offs

- **A split can change behavior.** Every split is a pure refactor and is
  verified by the gate. A split in hint or deal code also runs
  `npm run test:hint-sweeps`, since a reordered firing changes behavior
  (AGENTS.md).
- **Long work.** The 40 → 25 step is the bulk. Each step is a commit of
  its own and leaves the tree green, so the change can be paused between
  steps.
