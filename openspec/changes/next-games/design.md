## Context

This change is the list and its order. Each game is a change of its own
(`docs/work-management.md`).

## Each game's own engine work

Found by the review of 2026-12-19 (read from code; re-check first). Work
more than one game pays for is done (the route
`ready-the-engine-for-next-games`, archived 2026-12-19); this is
what goes in the game's own change, as engine capabilities another game could
adopt.

- **Rikudo-like.** A grid's `edges` is `true` or `king`, and on a sheared hex
  `king` adds a non-neighbor: the board needs edges between hex neighbors. The
  sequence renderer draws no edge clues, and the sequence hint's premises
  (`fill/sequence/premises.ts`, `runs.ts`) know numbers, walls and arrows but
  no given link, so a link technique would strike what its words do not name.
  `outline: hexagonal` is drawn as hexagons only by the sequence renderer
  (`fill/render/setup.ts` tests for `sheared`): refuse it elsewhere, or draw it.
- **Sheep and Wolves.** No built-in says which side of the loop a face is on
  (`grid-core.ts` keeps the exterior face as `null`; `generate/loopgen.ts`
  colors faces and drops it). It needs that built-in, the deductions on it
  (faces across a line differ, across a non-line match), and a mark the player
  can shade a face with, since a hint uses only marks the player can make;
  Loopy's notes are corners and pairs only. `describe/fill/reasoning.ts`
  refuses `play.reasoning` without `autoRuleOut.counts`, which a board of
  animals and no numbers lacks. Face two-coloring is a standard Slitherlink
  technique: Loopy's hints could use it too.

## Net with loops, the measurements

Taken 2026-12-24 with a throwaway solver, its counter checked against every
wiring of a 3×3. The rules tried are Net's without "one network" and "no loops":
every wire meets a wire.

- **It would be a ruleset of Net, not a game.** The board, pieces, notes and
  controls are Net's, and it brings none of its own. Of Net's four ideas only
  the first, fit the sides you know, stays sound; the other three rest on the
  two rules dropped.
- **Unique boards deal at once.** Sides wired at random give one answer on 40%
  to 90% of boards, 5×5 to 9×11. Wiring afresh the squares left open gave one on
  every board asked for, 100 a row up to 11×13, in about five wirings at most.
- **With a border, fitting solves them.** Of 16.0 million unique bordered boards,
  4×4 to 9×11, 1,940 needed anything more: 0.15% on the worst row, 9×11.
- **Wrapping boards have a harder tier.** 2% to 7% of unique ones need more than
  fitting. A board with no blank and no cross gives fitting nowhere to start, and
  a fifth to a third of those wired have one answer. Following one way of turning to
  a contradiction settled all 1,000 looked at. The shortest such trial passes
  through 6 or 7 squares at the median, and the longest a board needs through up to 27.
- **Net asks more.** Fitting alone finishes 74, 63 and 30 of 100 dealt Easy
  boards at 5×5, 7×7 and 9×11, and starts none of the wrapping ones.

**Decided: dropped** (the owner, 2026-12-24). On a bordered board it is Net with only
its first idea left, and its hint would teach nothing Net's does not.

## Rubber bands, the measurements

Taken 2026-12-24 with a throwaway dealer and solver, the counter checked against
every pairing of lines on 300 boards of 3×3.

- **The picture must be one color.** With each band in its own color the picture
  shows which band goes where, and every crossing shows the order: Mikado's
  picking order, read backward. In one color, the puzzle is which lines are one band.
- **The rules tried.** A band is pulled tight, so it is convex and turns at a
  peg once. A cap on each peg hides which line goes on to which. Bands were laid
  one at a time, so one on top of another anywhere is on top of it everywhere,
  and none go round in a circle. The player paints each line with its band.
- **It is a game of its own** (`docs/new-game.md` § "Before you start"), judged by
  reading the rules. Knots shares the pegs and the over and under, but is a game
  of moves with nothing to deduce, so neither keeps the other's techniques. The
  convex bands, their deal and their deductions would all be new.
- **Boards of one answer deal at once**: 93% to 99% of those dealt at random, 4×4
  with 4 bands to 8×8 with 12. But most of those are shallow.
- **Crowded boards ask more.** Each band the best of many tries at sharing pegs,
  and no lines meeting or crossing at under 15°, which could not be told apart:

| Board | One answer, of 300 | Shape alone solves | The order is needed too | Neither, a peg at a time | Rounds, median (most) |
| --- | ---: | ---: | ---: | ---: | --- |
| 4×4, 5 bands | 125 | 73 | 37 | 15 | 3 (6) |
| 5×5, 6 bands | 170 | 118 | 45 | 7 | 3 (6) |
| 5×5, 8 bands | 159 | 84 | 59 | 16 | 4 (7) |
| 6×6, 8 bands | 200 | 136 | 61 | 3 | 3 (7) |
| 8×8, 12 bands | 254 | 192 | 62 | 0 | 3 (6) |

- **A hint has something to say.** The solver works at one peg: of the ways to pair
  its lines, it drops each that would bend a band inward or put two bands each on
  top of the other, and keeps what the rest agree on. The three columns are three
  tiers, the last with no technique yet.
- **Prior art**, by web search and store pages. Copying a pattern of bands onto
  pegs is common (geoboard cards, "Uzzle Stretch & Sketch"). "Overlap: Spatial
  Reasoning" asks the order of shapes in a stack, and an app of
  SmartGames (<https://apps.apple.com/us/app/id1007290404>) asks for a picture to
  be rebuilt by stacking tiles. None found asks which lines
  of a one-color picture are one band.

**Decided: built, as a game of its own** (the owner, 2026-12-24, to "try it in
earnest"): `add-rubber-bands`.

## Plugs, the prototype

Built 2026-12-24, a page on Knots' rope board, and gone since Knots has the
ruleset (`add-plugs-to-knots`).

- **The rules it tries.** Each rope has two sockets, and either plug fits
  either. No rope comes off. Done is every plug in a socket of its rope and no
  two ropes crossing.
- **Prior art.** Phone games of the kind ask for each plug in a matching socket
  once its rope is untangled ("Untie Tangled Wires Puzzle", "Plug Em All", by
  their store pages). None found states its rule for a tangle, or has a solver.
- **Matching without color.** Each rope has a symbol, on its plugs, in its
  sockets' holes and in a corner of each socket's plate, where a plug in the
  hole leaves it to be seen. A rope lying across can still hide the corner.
- **The tangle matters.** Ten deals a size, each played 20 times by carrying
  plugs to free sockets of their own in any order: at most 4% finished. The rest
  ended with a plug that had no way home, or with every plug home and the ropes
  tangled.

| Board | Moves in the hint's line, median (most) | Of those, not to an own socket | Deal, median ms | Every plug home, still tangled |
| --- | --- | --- | ---: | ---: |
| 4×4, 3 ropes | 7 (10) | 2 | 19 | 71% |
| 4×4, 4 ropes | 11 (12) | 3 | 12 | 63% |
| 4×5, 5 ropes | 15 (16) | 5 | 64 | 22% |
| 5×6, 6 ropes | 15 (17) | 3 | 64 | 31% |
| 6×6, 7 ropes | 19 (21) | 5 | 145 | 24% |
| 6×8, 8 ropes | 21 (24) | 6 | 156 | 13% |

- **Lines are long**, two to three times Knots' on boards of a size, as nearly
  every plug starts away from home and must be carried there. Deals with some
  plugs home already would shorten them.
- **Decided: a ruleset of Knots** (the owner, 2026-12-24), not a game of its own.

## Fixed ends

The owner's idea, 2026-12-24, from other games of the kind: some ropes, or all,
have one end that cannot be moved. Twisted Tangle has such pins
(<https://rollic.helpshift.com/hc/en/11-twisted-tangle/faq/559-what-are-the-obstacles>).

**Decided: a modifier and not a ruleset** (the owner, 2026-12-24), since it changes which ends move and
not the goal, so it goes with either. Measured on twelve boards a row, one end
of each rope fixed against none, with a throwaway search:

| Board | Moves, none fixed: median (most) | Every rope fixed | Solved with every rope fixed |
| --- | --- | --- | --- |
| Knots 4×4, 4 ropes | 3 (5) | 5 (8) | 12 of 12 |
| Knots 5×6, 5 ropes | 4 (5) | 4 (9) | 12 of 12 |
| Knots 6×6, 6 ropes | 4 (5) | 6 (11) | 10 of 12, 2 past the search |
| Plugs 4×4, 4 ropes | 19 (35) | 11 (18) | 12 of 12 |
| Plugs 5×6, 6 ropes | 31 (42) | 24 (32) | 12 of 12 |
| Plugs 6×8, 8 ropes | 41 (66) | 43 (60) | 9 of 12, 3 past the search |

The Knots boards are dealt ones with ends then fixed at random. The Plugs ones
are tangled by random moves from the finish, a fixed end in its own socket, so
their lines are longer than the prototype's deals and compare only along a row.

## Candidates for the next games

Looked up on 2026-12-25, for what gives code of one game a second user. None is here
under any name. What each lacks is read from the descriptions and mostly inferred:
re-check it, and prototype the deal, before building.

| Genre | Rules | Second user for | Lacks | Known to deal |
| --- | --- | --- | --- | --- |
| Yajilin | Shade squares, none side by side, and draw one loop through all the rest; an arrow counts the shaded squares that way | Pearl's loops, Tracks' marks on squares | Loops that leave lone gaps, arrow counts | No generator found |
| Ricochet Robots | Robots slide until something stops them; bring one to its target | None by `npm run fan-in`; it widens Inertia's slide | Several robots, walls between squares, a shortest-line planner | A plan, so one answer is not needed. A solver does 12 moves in 79 ms (<https://kevincox.ca/2023/09/02/ricochet-robots-solver/>) |
| LITS | Shade four squares in each region; all connect, no 2×2 is shaded, equal shapes never touch | Norinori's regions grown round the answer | A sampler of four-square shapes, comparing shapes | A generator checks for one answer, its strongest rules by trial (<https://github.com/sen-ltd/lits>) |
| Nurikabe | Each number is an island of that size; the sea connects, with no 2×2 | Filling's growth, Range's connection | An island-and-sea sampler, squares out of reach | A game on sale does (<https://store.steampowered.com/app/2964540>); few random boards have one answer |
| Kakuro | Fill runs with different digits that make each sum | Crossing's walls, Keen's sums | Typing along a run with no list, two sums in a wall | Most of a thesis's boards needed no search; it deals none |
| Statue Park | Place a set of shapes, none side by side, the rest connected | Boats' pieces and fleet | Bent shapes that turn | No generator found; the most new engine work |
| Heyawake | Shade counted squares in rooms, none side by side, the rest connected | Range's connected rest | Rooms as givens | No generator found; may feel like Range |
| Aquarium | Fill tanks to a level to match line counts | Seismic's areas | A level rule | Claimed for boards tested by hand; may be shallow |

## One engine-plugin slot instead of one-game description keys

A selector such as `untangles`, `pushes` or `tubes` would have given way to one
generic slot, for example `planner: { use: untangle, … }`, whose module declares its
own parameter type and documentation. The owner agreed to wait (2026-12-19) and judge
it by how many selectors these games gave a second user.

Judged 2026-12-26, `add-merge-to-one` alone unbuilt, by `npm run fan-in` on the
descriptions of 2026-12-22 and of today:

- **No planner got a second user**, and two came with one game each (`mends`,
  `brings`). `tubes` got one: Beadwork deals and draws by it.
- **A shared board does not make a shared planner.** Beadwork has Ball Sort's tubes and
  could not use its planner, which lists every position: Beadwork has too many.

**Decided: no generic slot.** `hint.planner` is already one place, one key
in it names the planner, and the schema documents and checks what each takes. `use:`
would respell that and share nothing more. What was scattered was the compiler's
side, a chain of tests of the planner's name whose last branch took any planner left
out for `journeys`. It is now a table with an entry a planner (`PLANNERS` in
`src/describe/compile-position-hint.ts`), so one left out does not typecheck.
