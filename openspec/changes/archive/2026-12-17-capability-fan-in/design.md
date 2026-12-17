## Context

This change is part of the route `clean-after-the-restructuring`, which
orders the changes filed from the 2026-12-15 architecture review. It is the
only change on that route that serves new games, not cleanliness. It can go
at any point on the route, because it only measures.

The scratch harness from the review shows the method. It made one Node
inspector `Session`, called `Profiler.startPreciseCoverage` with
`detailed: false`, took coverage once to clear what game construction had
run, then took it again after each game's script and kept the modules in
which any named function had a nonzero count. The script per game was a
new `Midend`, `newGame`, `redraw` into a `RecordingDrawing`, `saveGame` /
`loadGame`, presses on a lattice, keys, up to 25 hint steps and solve. It
ran as a vitest file, since node's type stripping does not load the engine
(the project memory's scratch-runner note says the same: throw the report
from a temp vitest file).

## Goals / Non-Goals

**Goals:**

- A count per capability that is a lower bound as much as an upper one. A
  module is reported as used by a game when the game runs it in play, and
  apart from that when the game runs it only while it is built.
- Description-schema keys counted per game, read from the loaded
  descriptions (after `load.ts`'s rewrites, so a key the loader adds is
  counted where it lands).
- A ranked list of single-user capabilities, each with candidate adopter
  genres.

**Non-Goals:**

- No guard in the gate. The figure is meant to fall as games are added. A
  failing threshold would push sessions to fake a second user.
- No decision on the schema's shape (below, open question).

## Decisions

- **Runtime coverage, not the import graph.** Every fill game imports
  `fillGame` and every position game `positionParts`, and those import
  every module, so a static graph says every module has every user.
  Coverage is the instrument for build-time code too. This design first
  gave that to static inclusion from the compiled module, and no compiled
  module imports anything from `fill/` or `position/` (checked 2026-12-17:
  only the generated `*.game.ts` imports `fillGame` or `positionGame`). So
  the tool loads every counted module first, then takes coverage around the
  import of the one game, and reports what ran there apart from what ran
  in play.
- **The driver goes deeper than the review's.** It covers every preset
  from `getPresets`, three Custom params sampled from `paramConfig`'s
  ranges, each preference toggled one at a time from
  `getPreferencesConfig`, and three seeds per configuration. The hint
  walk runs to the end of the board, not 25 steps. Cost is counted, not
  timed (the machine is always busy). The tool prints a line per game as
  it goes, as AGENTS.md requires of a run allowed more than ten minutes.
- **A crash in the driver is a finding, not noise.** The review's driver
  hit a redraw crash on Word Trail's default board
  (`render/layers/live-errors.ts:153`), filed as its own change. The tool
  reports every error with its game and step, and keeps going.
- **Adopters come from a subagent's prior-art search, credited.** For
  each single-user capability the report gives one to three puzzle genres
  that would use it as written, citing where the genre is described (for
  example a puzzle wiki or a publisher's rules page). The tool itself
  holds no list of genres: the mapping is written into this design as the
  next-games list, and the tool prints only the counts.
- **How the next-games list is drawn.** Rank candidate games by how many
  single-user capabilities each would adopt, weighted by the lines those
  capabilities hold. Break ties by player value (a well-known genre over an
  obscure one). A candidate that would need a new capability of its own
  counts that against it. The list goes into this design under "Next
  games", for the owner to choose from. It is not filed as changes from
  here.

## Open Questions

- **One engine-plugin slot instead of one-game keys?** The review proposed
  splitting the schema into language keys (quantifiers, sets, marks,
  clues) and engine-plugin selectors such as `untangles`, `pushes` and
  `tubes`. A selector would be replaced by one generic slot, for example
  `planner: { use: untangle, … }`, whose module declares its own parameter
  type and documentation. This is not decided. The fan-in report is the
  evidence for it: if the next round of games gives most selectors a second
  user, the case is weaker. Raise it with the owner with the report in
  hand.

## Risks / Trade-offs

- [Coverage counts a function that ran but did nothing the game needed]
  → Accepted: the count is of reach, not of need. A module whose only
  "user" is incidental shows up as reached by many games, which errs
  toward sharing, so the single-user list stays conservative.
- [The deeper driver is slow] → One game per line of progress, and a
  `--game` filter for one game.

## The first full report (2026-12-17)

`npm run fan-in`, all 67 games, about 25 minutes. Run it again for current
figures.

| Modules played by | Modules | Lines |
| --- | ---: | ---: |
| no game | 6 | 621 |
| one game | 168 | 40,445 |
| two games | 27 | 6,603 |
| 3 to 9 games | 29 | 4,024 |
| 10 or more | 114 | 31,893 |
| all | 344 | 83,586 |

217 of the 625 description keys are in one game's description. Both figures
agree with the review's scratch harness (162 of 333 modules, 215 of 626
keys), and the deeper driver leaves 6 modules that nothing ran, where the
review's left 18.

The games holding the most single-user lines: Ascent 4,531 (14 modules),
Loopy 3,735 (11), Net 3,283 (8), Sokoban 1,905 (3), Bridges 1,886 (6), Map
1,596 (7), Cube 1,568 (5), Thrums 1,291 (6), Pegs 1,254 (3), Spokes 1,232
(4), NumGame 1,208 (4), Ball Sort 1,176 (4), Signpost 1,155 (4).

## Next games

For the owner to choose from; none is filed. Drawn 2026-12-17 from the report
above and a prior-art search. "Lines" is the single-user code the game would
give a second user, approximate and assuming the whole cluster carries over:
it was judged from the modules and descriptions, and nothing was prototyped.

| | Game | Rules | Second user for | Lines | Needs new | Source |
| ---: | --- | --- | --- | ---: | --- | --- |
| 1 | Rikudo | A path of numbers 1 to N through a hex grid, some numbers and some links given | Ascent | 4,300 | A given-link clue | [arXiv 2101.09332](https://arxiv.org/abs/2101.09332) |
| 2 | Sheep and Wolves | Slitherlink with sheep that must be inside the loop and wolves outside | Loopy | 3,600 | Symbol clues, inside/outside deductions | [GMPuzzles](https://www.gmpuzzles.com/blog/?p=3614) |
| 3 | Infinity Loop | Turn the tiles until no line end is loose; closed loops and several pieces allowed | Net | 3,100 | Net's rules without connectivity; whether unique boards deal is unproven | [App Store](https://apps.apple.com/us/app/id977028266) |
| 4 | Parking Jam | Drive every car off the lot, each when its way out is clear | Thrums | 1,290 | Car art. Close to Thrums, so it stretches the capability least | [CrazyGames](https://www.crazygames.com/game/parking-jam-dqq) |
| 5 | Hoppers | Peg solitaire in which the red frog must be the last one left | Pegs | 1,250 | A second kind of piece, in the finish and the dead-end proof | [Wikipedia](https://en.wikipedia.org/wiki/Hoppers_(game)) |
| 6 | 24 | Make 24 from four numbers, each used once, with + − × ÷ | NumGame | 1,210 | A use-all finish | [Wikipedia](https://en.wikipedia.org/wiki/24_(puzzle)) |
| 7 | Tilt maze | A ball rolls until a wall stops it; collect every goal | Inertia | 1,050 | Almost nothing | [clickmazes](https://clickmazes.com/newtilt/new-ixtilt2d.htm) |
| 8 | Sokomind Plus | Sokoban where each numbered box has its own numbered target | Sokoban | 1,900 | Labeled box-to-goal matching, in the estimate and the dead-position proofs. Rules thinly verified | [Wikipedia](https://en.wikipedia.org/wiki/Sokoban) |
| 9 | Tower of Hanoi | Move the disks to the target peg, never a larger on a smaller | Ball Sort | 1,180 | Ordered sizes, disk art, columns that are not interchangeable | [Wikiwand](https://wikiwand.com/en/Tower_of_Hanoi) |
| 10 | Nurimaze | Shade whole regions so that the rest is a maze with no loops | Map | 1,550 | Large: a 2x2 rule, tree connectivity and their hints. Speculative | [GMPuzzles](https://www.gmpuzzles.com/blog/?p=19204) |
| 11 | Fill-In | Fit every listed word into a crossword grid | Crossing | 740 | Letter values, a word-grid dealer | [Wikipedia](https://en.wikipedia.org/wiki/Fill-In_(puzzle)) |

Sokomind and Nurimaze sit below games with fewer lines because of what they
would need new.

Rikudo, Hoppers, 24 and Tilt maze could each ship as a mode of the game whose
code they use. That is a product choice, and a mode gives the capability no
second game in this count.

Do not propose, as already in the collection: Rush Hour (Slide, Lengthwise),
Water Sort (Ball Sort), Numberlink (Path, Pairs), Arrow Path (Signpost),
Numbrix (Ascent). No convincing second user was found for Bridges, Cube,
Spokes, Untangle, SameGame, Subsets, Twiddle, Galaxies or Netslide.
