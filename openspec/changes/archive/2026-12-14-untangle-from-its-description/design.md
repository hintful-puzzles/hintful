# Design

## Context

Split from `free-form-games-from-their-descriptions` (2026-12-10), whose
design.md § "The gap lists (task 1.1, 2026-12-10)", § "Untangle" is this
change's gap list, read at `709ebd44b`, and whose rules
(`describe-the-whole-catalog/design.md` § "What every group does") bind this
one. It starts once that change is archived, so that the list board is built.
Its first task reads the list again against the engine as it then is.

## What the list found that a builder must not miss

- **The compiled `place` is never listed**: it binds over every integer, so
  nothing in the engine that lists moves (rival judging, shuffles, `still
  allowed`) can serve; the planner makes every move.
- **The ID holds only the lines.** The start is laid round a circle from `n`,
  so the compiler's rule that `id` writes every layer bends for a laid start.
- **The crossing test's order is load-bearing**: `cross()` is not symmetric
  where a point lies on a line, and the description's `crosses` and
  `hint.ts`'s `crossingsAt` both read the later line first. A crossing pass
  that does not keeps the hint's counts one off the red lines.
- **The compiled view `crossed` costs 10 to 13 times `findCrossings`**: the
  draw needs a pass of its own.
- **The hint reads the snap preference and pixel constants** (`TS_MIN` 16,
  the 12 px grab, `PLAY_MARGIN` 8); the engine's planner is given no `Ui`.
- **Planners moved, none kept as the game's own**, as the owner chose for
  `pushes` and `tours`: `planar.ts` (626), `solution.ts` (280),
  `geometry.ts` (60), the search of `hint.ts`, `endgame.ts` (703) and
  `landing.ts` (55), and the generator's planar graph (171).

## The gap list (1.1, 2026-12-14)

Read again against `engine/position/` and `describe/` at `e9e9b8fcf`, the
list board built (Numgame, Cube) and the line games archived. **The tiling
boards lend nothing but the list board**: a tiling's faces, edges and dots
are fixed by its grid (`engine/fill/tessellation.ts`, `position/tiling.ts`),
and nothing on either holds a point whose place is in the position. So the
points board is its own look, and the only new "not a grid" is coordinates.

| Need | | What serves it, or what it is |
|---|---|---|
| Move `place`, finish | M | compiled, exact |
| Params `10`, 4 to 2,000, menu boards | M | a list board whose length a number setting `gives`, its letter `""` (Ball Sort writes one bare) |
| The board a square of `floor(sqrt(3n))` units | N | `draw.density` 3 on the points look: no formula, so the expression language needs no root |
| `id`: lines as pairs, reversed pairs read, a self line refused | N | segment `joins` |
| The start laid round a circle from `n` | N | segment `circle`: layers the desc does not write, laid; the compiler's "`id` writes every layer" counts them |
| Lines drawn red where they cross | N | the points look's own pass, the later line first, held to the compiled `meets` by a fixture test |
| Drag, grab within 12 px, clamp, snap | N | gesture `place` over coordinates (`hold` is cell to cell) |
| Keys: nearest point by arrow, Tab/Space cycle, Enter picks up and puts down, arrows move a held point | N | a cursor over points, part of that gesture |
| Preferences snap, crossed lines, numbers | N | no position game has one; stated on the gesture and the look, with the keys kept so stored values do |
| Draw: frame, lines, points by role, numbers, held-neighbor color | N | `engine/position/points-draw.ts` |
| Win sweep | M | `sweepRanks` |
| Points glide, Solve slower, a drop lands at once | N | tween of coordinate layers; `settled` is met; Solve is a `line`, so `via` says it |
| Marks at a spot and at a crossing, a line from a point to its spot | N | mark kinds `spot` and `crossing`; planner facts of kinds `spot` and `crossings` |
| A clause in a step's term, and a journey's `sequence` relation | N | `say` terms take a clause; `relation: planned` reads the planner's |
| Hint planner | N | moved, as `untangles`; `plan` gains the snap preference, which the position hint does not pass on today (`positionHint`'s `plan(start, aux)`) |
| Keep-track within half a pixel, same crossings | N | a planner may say whether a move follows its step |
| Deal: scattered points, greedy planar lines of at most four, shuffled round the circle until one crosses; `aux` | N | `deal.graph`, a start that makes the relation |
| Solve: nearest of eight turns, every point placed | N | planner `solve` returns a `line` of `place` |
| No solution where the lines cannot be drawn apart | N | `hasNoSolution` from the planner's planarity test |
| Callouts, sentences, held finger | M | `positionCallouts` (over the point mark kind), `voice`, `ignoresSecondaryButton` |

New 15, met 4. The status bar's `Moves: N` comes with every position game,
which Untangle had none of: a difference the flip lists.

## Decisions

1. **Points at coordinates are a look and a gesture, not a new board.** The
   board stays the position board: the list is the points, the layers their
   coordinates, a move the compiled `place`. Concept keys: `draw: points`,
   gesture `point`, deal `graph`, planner `untangles`.
2. **The engine reads straight lines' crossings as geometry**, not through the
   description: the red lines, the hint's counts and the deal all need one
   pass, and the compiled `crossed` costs ten times it. What would be a second
   copy of the rule is held to the compiled `finished` on the fixture and by
   the planner on the position it is asked of, as `gathers` does.
3. **The preferences' keys stay** (`snap-to-grid`, `show-crossed-edges`,
   `vertex-style`), so a player's stored choice carries over.
4. **Capability order**: the board and its ID (2.1, played: the compiler
   refuses a move with no gesture, so 2.3 is part of it), the deal (2.2),
   layouts and Solve (2.4), the planner with its marks
   (2.5), the flip (2.6). Each reads only what is before it.

## The drafts

Keys that exist parse today; a new one parses when its task adds it to the
schema.

```yaml
settings:
  n: { kind: number, letter: "", kw: number-of-points, name: Number of points,
       gives: size, min: 4, max: 2000, default: 10, words: "{n} points",
       doc: "How many points the puzzle has. More points means more lines to untangle." }
id:
  - { joins: joined }                 # a relation as `a-b` pairs
  - { circle: [xnum, ynum, denom] }   # new: laid, unwritten
play:
  gestures:
    place:                            # new: a point dragged anywhere
      point: p
      at: [px, py, pd]
      does: drag a point to move it
      snap: { kw: snap-to-grid, name: Snap points to a grid }
  draw:
    - points: [xnum, ynum, denom]     # new: the points look
      lines: joined
      density: 3
      crossed: { kw: show-crossed-edges, name: Show edges that cross another edge, default: true }
      numbers: { kw: vertex-style, name: Display style for vertices, choices: [Circles, Numbers] }
  boards: ["6", "10", "15", "20", "25"]
  default: "10"
  noMistakes: Any arrangement of the points with no lines crossing wins, so there is no single answer to check a move against.
  hintMarks:
    ring: the point to move and the spot to drop it on, and the points a journey moves after it.
    outline: the crossings the move clears.
deal:
  graph: { relation: joined, degree: 4 }   # new
hint:
  planner: { untangles: place }            # new
  say:
    - step: clear
      when: "told = move and after < before"
      ring: &move { point: "{point}", spot: spot }
      terms:
        better: better
        change: &change                     # new: a clause in a term
          step: change
          terms: { how: how, before: before, after: after, n: n, some: some }
          marks: { outline: { cleared: cleared } }
    - step: rearrange
      when: "told = move"
      ring: *move
      terms: { better: better, change: *change, opens: opens }
    - step: journeyFirst
      when: "told = first"
      ring: { point: "{point}", spot: spot, all: "moved" }
      terms: { better: better, change: *change, legs: legs, finishes: finishes }
      relation: planned                     # new: the planner's own
    - step: journeyNext
      when: "told = next"
      ring: { point: "{point}", spot: spot, rest: "rest" }
      terms: { better: better, change: *change, left: left }
      relation: planned
    - step: journeyLast
      when: "told = last"
      ring: *move
      terms: { better: better, change: *change }
      relation: planned
```

The planner's facts: `point` (cell), `spot`, `cleared` (crossings), `moved`
and `rest` (cells), `how` (the clause's words), `told` (`move`, `first`,
`next`, `last`), `before`, `after`, `n`, `opens`, `legs`, `left` (numbers),
`some`, `better`, `finishes` (flags), `relation`.

## The planner `untangles` (2.5, 2026-12-14)

The search, the endgame and the landing moved to `engine/points/`, which the
hand-written hint says in its own words until the flip; `engine/position/`
gives them the description's facts. Held to the hand-written hint step by step
on 40 dealt boards of 6 to 25 points, snapped and not (816 steps: same moves,
same sentences), then pinned by `position/untangles.test.ts`.

Where the drafts changed: the fact of how many crossings are cleared is
`removed`, `n` being the number of points; a `continues` fact marks a
journey's later legs; the last `say` entry has no `when`, as every planner's.

One wording fix, in both descriptions: a move that raises one crossing now
says "from 1 crossing", not "from 1 crossings".

## What the flip changed for a player (2.6, 2026-12-14)

Game IDs, shared links, the params string and the preference keys are as they
were, and a seed deals the same desc and `aux` (checked on the 20-point seed
the old tests pinned).

- A saved game from before does not load.
- A status line under the board counts the moves. A solution is one step of
  Undo and counts one move for each point ("Auto-solved. Moves: 25").
- A move that raises one crossing says "from 1 crossing".
- An empty params string reads as the default 10 points, as every game from a
  description reads one; it was refused.

Looked at in the app (Chrome): a drag, the keyboard's cursor and carry, a
hint's frame and sentence, numbered points, dark mode, Solve on 25 points, and
`play-smoke` to the solve.

## The figures (3.1, 2026-12-14)

Judged by `docs/descriptions.md` § "Judging a family moved onto its
description", against `f526cac47`, the commit before the change's first code.

1. **Lines.** The game's 4,187 lines of TypeScript go (tests excluded), and
   `src/engine/` and `src/describe/` gain 4,237 net. About two thirds are the
   planners, the layouts and the planarity test, moved into `engine/points/`,
   which names no game; the rest is the points board (`position/points-draw`,
   `points-input`, `graph-deal`) and the compiler's keys for it. The
   description goes from 191 lines to 289.
2. **Capabilities**, each a concept: a look of points at coordinates joined by
   lines; a gesture that puts a point anywhere, with a cursor over points; a
   deal of a planar graph; ID segments for a relation as pairs and for a start
   laid round a circle; a planner that takes crossings off; marks at a spot
   and at a crossing; a clause as a step's term; a planner's own relation
   between steps.
3. **Met against new**: 4 met, 15 new (§ "The gap list"). The low share is the
   family's last and least alike game: nothing before it held a coordinate.
4. **Cost**, against the hand-written game (`--base f068f48f1`, the commit
   before the flip). Walk instructions 3.361 → 3.250 G over 8 boards, five
   rounds (-3%). Deal instructions 0.046 → 0.066 G (+42%), a fraction of a
   millisecond a board: no menu board's median deal is over 1 ms in either
   tree. Walks of 15, 20 and 25 points are over 100 ms in both (medians of 5
   boards, hand-written / born: 286 / 270, 684 / 728, 3917 / 4326 ms, the
   intervals overlapping), so none is newly over the bar.
5. **Steps**: 27 and 27 on the same boards.
6. Not a born game.
