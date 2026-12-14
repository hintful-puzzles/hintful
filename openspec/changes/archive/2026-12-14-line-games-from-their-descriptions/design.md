## Context

Filed 2026-12-13 at `de326444b` (this change's baseline), when
`region-games-from-their-descriptions` was archived, as the route's task
1.4 (`describe-the-whole-catalog/design.md` § "The order"). The route's
`gaps.md` § "Lines and loops" was read at `fd9ed95f9` (2026-11-28) and is
superseded by § "The gap list (1.1)" here.

The region family's figures (its design.md § "The figures (3.1)", 3) set
this change's question: the share of needs a flip found built did not
rise, because each game brought a deal and a gesture of its own and the
order was set by what had to be built first. So this change orders by
shared needs, and each game says which it expects to find built
(§ "Decisions" 2).

## Goals / Non-Goals

**Goals:**

- Every game of this change played from its description, its directory
  holding no TypeScript but tests.
- The fill board on a tiling that is not a square grid (Loopy, Net).
- The family judged by `docs/descriptions.md` § "Judging a family moved
  onto its description", against a worktree of the baseline, with the
  share of needs each flip found built set against what § "Decisions" 2
  expected.

**Non-Goals:**

- Untangle, which has a change of its own and goes after this one (the
  owner, 2026-12-10).

## The rules

The route's design.md § "What every group does", unchanged: a game a
commit, run in the app before it is done; every capability adoptable,
tested on a fixture of its own with a plant for `npm run probe`; a game
may change to fit the engine, never significantly worse, each difference
listed in its flip's task and in § "What each flip changed for a player";
a flip moves the game's tests to its `cases.yaml` and updates the guides
for what it added; a deal timed near the bar is timed on 100 seeds.

## The gap list (1.1)

Read at the baseline from source, one reader two games, nothing run. *Met*
names what does it; *New* names a concept. Lines are non-test TypeScript.
Each flip reads its game's entry again against the tree it starts from.

**What holds for all of them.** Ladder, rules, answer check, callouts,
tiers and hint words already compile from each description. Met for every
edge answer: the half grid, the nearest-edge press, the sweep, the `line`
and `cross` painters, `play.blank`, mistakes and Solve. A clue's domain
formula can fix a dealt edge. No fill module uses
`engine/mechanics/line-drawing.ts`. Where a hint's terms are `supplied` by
TypeScript, the flip restates them as formulas, or adds the term they
need.

### Pearl (2,303)

Met: the edge answer and sweep; ladder, live errors; Check and Solve; size
bounds (`tiers.Normal.sum`); `WxH`, `d` with `tierLetters: et`; the desc
as a `stream` with `codes` (check that trailing blanks round-trip).

New:
1. **A line drawn square to square** (`index.ts:117` adopts
   `line-drawing.ts`): drag, retrace, closing a loop, a click near an
   edge, the keyboard path (Enter, Ctrl/Shift arrows), its preview.
2. **A closed loop's open edges read as none**, for status, live errors
   and the finish (`solver.ts:153`, `oneLoopHeld`); `heldValues` reads
   only `closed` and `alone`.
3. **A loop grown as the deal**, biased toward a clue's sites
   (`generator.ts:48,186`, on `generate/loopgen.ts`).
4. **Hiding only some values of a kind** (`generator.ts:291`); dropping
   it changes deals only.
5. **A clue disc on a cell over an edge answer**, red when broken, ringed
   by a hint (`render.ts:358`); `discs.ts` has corner, point and center.
6. **A win wave along the loop** (`render.ts:383`).
7. **A board's look as a preference**, grid or dots (`index.ts:200`).
8. **A step that also draws what the rules carry on** (`hint.ts:236`,
   the owner's decision of 2026-09-27), and **crosses the board already
   shows are not asked** (`hint.ts:387`).
9. **A setting an ID may omit, read as a stated value**: a `d`-less ID is
   Easy (`state.ts:97`), and the fill codec gives the default board's tier,
   Normal here (§ "Decisions" 4).

To check: that the fill hint's keep-track covers a step of several edges
(`hint.ts:545`). The description reads `faces` only in `bent`, which a
grid with edges can restate, so Pearl needs no tiling.

### Path (3,046)

Met: walls as a domain formula on the `wall` clue; the `choice` size
setting and `d` letters `entu`; numbers as a `stream` with `apart: "_"`;
tier bounds, transpose, the search tier.

New:
1. A line drawn square to square (Pearl 1), with a line capacity and a
   stop at a cross or wall.
2. **A drag that replaces the line ahead of it**, over numbered chains
   (`moves.ts:56`).
3. **Paths laid as the deal**: random joined paths (`generator.ts:129`)
   and a backbite Hamiltonian path (`one-path-generator.ts:59`; Ascent's
   generator has it too).
4. **A deal mended and stripped by editing the sample**, cutting,
   joining and renumbering, not by hiding clues (`generator.ts:176-292`,
   `one-path-generator.ts:112-220`).
5. **Walls dealt at random off the answer**, kept where needed
   (`one-path-generator.ts:177`).
6. **An ID segment for a clue at edges** as wall runs (`state.ts:286`,
   on `game-id/wall-runs.ts`).
7. **A given wall drawn on an edge answer**: an edge at its blank value
   draws nothing, and `play.gaps` is refused there.
8. A clue disc over line ends, filled when its chain is complete
   (`render.ts:435`; Pearl 5).
9. **Color by chain**: pairs' colors, or a ramp changing at each number
   (`render.ts:204,654`).
10. **A live error over a whole piece of line**, and a full square's open
    edges read as none (`solver.ts:275`; Pearl 2).
11. A win wave along the lines (Pearl 6).
12. **A desc refused for a gap or an unpaired number** (`state.ts:313`).

### Tracks (3,479)

Met: line-end clues at the right and bottom; a default-on flag (`o`).

New:
1. **Marks a player puts on cells beside an edge answer**: two targets, a
   track or a cross per square, saved, undone, hinted, judged, and read by
   the ladder (`index.ts:166-228,547`, `moves.ts:32`, `solver.ts:141`).
2. **A right press that reaches an edge only in a narrow strip**
   (`index.ts:381`).
3. **A straight drag laying cell marks** on an edge board
   (`index.ts:443`); `play.straight` is a cell answer's.
4. **A line drag that opens only from a square already on a line**
   (`index.ts:302`; Pearl 1).
5. **A rule on what may be placed**: no third rail (`moves.ts:52`).
6. **A square's sides dealt as givens**, on a lifted square
   (`state.ts:324`); `given` is refused on edges.
7. **Exits off the rim**, drawn as a stub with a letter
   (`render.ts:730`).
8. **Line clues at the top and right**, outlined by a hint
   (`render.ts:699`).
9. **A square's picture composed from its sides** (`render.ts:369`).
10. **An ID segment for a cell's set of sides**, and line numbers with
    one marked (`state.ts:294`).
11. A path from rim to rim as the deal, detoured round a refused clue,
    with givens added while the ladder progresses (`generator.ts:54-350`;
    Path 3 and 4).
12. **Walk roles stated** (`prerequisite`, `fallback`, `solver.ts:104`):
    the engine takes them and no description key says them.
13. An evidence bar on a side and a ring on an emptied square
    (`render.ts:232`; check against `edge-rings`).
14. Live errors reading a full square's open sides as none, a flash
    along the path, a text format with line glyphs.

### Wordtrail (1,967)

Met: the edge board and cross sweep, dark squares by domain,
`deal.lettered`, `onWord` live errors.

New:
1. A line drawn square to square (Pearl 1).
2. **A directed edge**: one in and one out, no loop, a click cycling
   right, reverse, off (`line-drawing.ts` has the rules).
3. **A direction arrow** on a line, a ring on a chain's first square.
4. **A chain colored by the list slot it fills** (`render.ts:178,516`;
   Path 9).
5. **A panel of word boxes filled from the drawn chains**
   (`render.ts:466`); `record-list.ts` strikes given members.
6. **A clue enumerated at load from the dealt ones** and a dictionary
   (`trails.ts:49`); `deal.records` refuses a field at cells.
7. A deal of words laid as paths, the rest dark (`generator.ts:22`;
   Path 3).
8. **Its desc's grammar**, which no segment writes (`state.ts:164`), and
   a size refusal from the words' total.
9. Hint terms for the words the clues spell (`hint.ts:49`).
10. **A reference dictionary** of the words that still fit, spotlit
    (`dictionary.ts:30`).

Keep the Custom dialog's ranges (sizes 2 to 8, words 1 to 16); the
description's 1 to 12 is not the game's.

### Spokes (2,535)

Met: the king edges and `crossedBy` in the compiler and solver,
`uncrossed` and `joined`, the search tier, params.

New:
1. **King edges on the board**: diagonals sharing a midpoint, drawn,
   aimed, walked by the cursor, in the text format.
2. **Targets by angle from a square's middle**, and a rim dot clicked
   (`index.ts:109`).
3. A drag from square to square setting the edge between
   (`index.ts:234`; Pearl 1).
4. **A crossed edge read as ruled out**, as a held reading, so no
   automatic mark is stored (`state.ts:283`, `solver.ts:359`).
5. **A hub drawn with a dot per possible edge** (`render.ts:306`; Path 8).
6. **A satisfied clue lit**, by preference (`index.ts:458`).
7. A live error on a closed-off group (`render.ts:87`; Path 10).
8. **A deal thinned from a full answer** (`generator.ts:57`).
9. **An ID of one character a square** with two holes (`state.ts:381`).
10. **A game's own word for an edge** in the hint ("spoke").

To check: a 2-wide Unreasonable deal's time (15 to 65 s hand-written), and
`joined`'s cost in a deal. The default 6x6 is not on its menu.

### Bridges (3,903)

Met: `cand` as derived marks for the ladder; numbers on discs; the desc as
a `stream` with `codes`; params; done marks (`play.done`).

New:
1. **A link between two clue cells as one value**, one move and one mark
   over every edge between, with the crossing rule (`solver.ts:92`,
   `state.ts:287`).
2. **An edge value that is a count**, its range a setting, drawn as
   parallel lines and cycled by a click (`render.ts:433`, `moves.ts:99`).
3. **A placed value read as a floor**: one of two bridges is not wrong
   (`solver.ts:388`, `index.ts:481`).
4. **A player's upper limit on an edge**, drawn and judged
   (`moves.ts:78`, `render.ts:370`).
5. **A drag from a clue toward the next one** (`index.ts:156`).
6. **A cursor that jumps clue to clue**, and to a number typed
   (`index.ts:263`).
7. A done mark that locks a clue's lines (`state.ts:565`).
8. A lit satisfied clue (Spokes 6), and possible-line bevels on edges
   (`render.ts:298`).
9. A hint step several drags complete (`hint.ts:343`).
10. A deal that grows islands (`generator.ts:23`).

Pref keys `show-hints` and `auto-mark-complete` stay. Its IDs take any `i`
from 1 to 30 and sizes with no maximum; the description's maximum of 100
is not the game's.

### Signpost (2,525)

Met: `to:` and `chain()`, both techniques and the search tier, the menu,
free ends (`c`), params, sides to 31.

New:
1. A path of eight-way steps as the deal (`generator.ts:69`; Path 3).
2. **An ID of an optional number and a letter a cell** (`state.ts:475`).
3. A domain of one value held from the start.
4. **Link play**: a drag along a square's arrow sets the value through
   `to`, one in and one out (`index.ts:205`, `moves.ts:73`;
   Wordtrail 2).
5. **Unlinking**, by a drag off the board or a key (`moves.ts:40`).
6. **Links the board makes** between consecutive numbers
   (`state.ts:452`).
7. **Numbers derived from chains, with letters for loose ones**, a color
   a chain (`state.ts:335`; Wordtrail 4).
8. An eight-way arrow and star painter (Wordtrail 3).
9. A dragged arrow that follows the pointer, candidates dimmed, the drop
   previewed (`render.ts:371`, on `render/carried.ts`).
10. A win flash along the chain (Pearl 6).
11. A hint marking the arrow apart from the square, and a drag gesture.

### Ascent (5,696)

Met: values past 31 in the ladder, neighbors by ruleset, the `number`,
`wall` and `arrow` clues, `variations`.

New:
1. **A wide domain on the board**: `board.ts`'s domains and marks are 32
   bits.
2. A backbite Hamiltonian path (`generator.ts:35`; Path 3).
3. **Numbers moved out to rim arrows** by a matching (`generator.ts:191`),
   and their eight-way painter.
4. **Stores whose size a setting shapes**: a honeycomb, a ring of arrows,
   walled corners (`state.ts:198`); `space.hexagon` is static.
5. **A second run alphabet for walls and numbers on the rim**
   (`state.ts:385`).
6. **A mode letter carrying ruleset, shape and variation**, with its
   refusals (`index.ts:285`).
7. **Real hexagons**, drawn and picked (`render.ts:303`); the board's
   hexagon is sheared squares.
8. A numbered path drawn, crossing diagonals cut (`render.ts:591`).
9. **Entry by selecting a number and placing the next** beside it
   (`ui.ts:171-674`), and numbers typed of several digits.
10. **Lines a player draws through empty cells**, apart from the answer
    (`moves.ts:30`, `state.ts:285`).
11. **A hint planner over runs and routes** (`hint.ts:341-1099`,
    `premises.ts`): formulas over runs, or an engine reading of a gap in a
    sequence.
12. Its preferences and saved positions.

Its descs wall the hexagon's corners, so `space.hexagon` as it stands
would refuse every hexagonal ID.

### Loopy (5,423)

Met below the board: `tilingSpace`, wide marks, the ladder, the compiler's
tiling functions, moves by element; `marks.corner` and `pair`; letters
`enth`.

New:
1. **A fill board on any tiling, drawn**: faces, edges, dots, clues at the
   incenter (`render.ts:157-1147`). `board.ts`, the targets, the renderer,
   the segments and the text format all assume `w * h` squares, so this is
   a board of its own beside them, as Map's parts are
   (`parts-render.ts`).
2. Its input: the nearest edge of a polygon, sweeps by edge length
   (`index.ts:528`).
3. **A cursor walking dots** (`cursor.ts`).
4. **A grid type setting** with per-type minima and transpose
   (`params.ts`), and **a menu with a "More..." group**.
5. **The tiling's grid desc in the ID** (`state.ts:197`), and clue numbers
   past 9 as capitals (`state.ts:124`).
6. A loop grown over faces as the deal (`generator.ts:40`; Pearl 3).
7. **Candidate notes on angles and edge pairs** (`index.ts:400`,
   `notes.ts`), and the hint that places them (`hint.ts:207-794`).
8. Count witnesses no formula states (`solver.ts:151`).
9. **Automatic follow and rule-out** as preferences (`state.ts:257,317`).
10. **Hover lighting a joined run** (`index.ts:233`).
11. A closed loop read, and a win wave along it (Pearl 2 and 6).

Checked at the flip (2026-12-14): Solve's partial answer on a board the
ladder cannot finish was unreachable, since the engine refuses such an ID at
load (`loadDesc`), for the hand-written game as for the born one.

### Net (4,201)

A fill game, not a position game (§ "Decisions" 1). Met elsewhere: the
wire desc, barrier table and tree growth (`position/network.ts`), the lit
drawing (`position/network-draw.ts`), decimal settings.

New:
1. **A tiling that wraps**, drawn and scrolled.
2. **Pieces a player turns**, as state beside the answer, with a dealt
   start (`solver.ts:214`).
3. **A cell lock that commits its edges** (`index.ts:304`; Tracks 1).
4. Side notes on an edge answer (`index.ts:343`; Loopy 7).
5. A fixed wall drawn (Path 7) and its rate as a setting.
6. The wire desc and its params as an ID (`state.ts:75`).
7. A tree deal rewired where the ladder stalls (`generator.ts:112`).
8. A search branching on the tile with the fewest open sides
   (`solver.ts:396`).
9. Wire drawing with turning, locks, notes, errors (`render.ts:216`).
10. Turn, jumble, source and scroll input (`index.ts:203-650`).
11. Hint reasons by orientation (`explain.ts`), and a turn-then-lock step.

## Decisions

### 1. Net is a fill game and stays here, last (1.1)

The route's gap list sent it to moving pieces for its turning. Its
description already states an answer on edges, clues, a ladder and tiers,
and it needs uniqueness, notes, locks, Check and Save and deductive hints,
none of which the position board has. It borrows `position/network*.ts`
and needs the tiling board Loopy builds.

### 2. The order, by shared needs (1.1)

| Game | Expects to find built | Builds for later games |
| --- | --- | --- |
| Pearl | the edge answer | the square-to-square line; finished-loop readings; the loop deal; the clue disc on edges; the win wave; the look preference; carried lines |
| Path | the line, readings, disc, wave | paths as deals; mending a sample; fixed walls drawn; wall-run IDs; chain color |
| Tracks | the line, readings, wave, look, path deal, mending, walls | marks on cells beside edges |
| Wordtrail | the line, path deal, chain color | directed edges and arrows |
| Spokes | the line, disc, closed-group errors | king edges; the crossing reading; the lit clue |
| Bridges | the line, disc, crossing, lit clue | a count on an edge |
| Signpost | path deal, arrows, chain color, wave | link play; numbers from chains |
| Ascent | path deal, chain color, links | the wide domain; hexagons |
| Loopy | loop deal, readings, wave | the tiling board; notes on an edge answer |
| Net | the tiling, notes, cell marks, walls | wrapping; turned pieces |

Pearl first: eight later games take its line. Path second: its needs are
the most shared, and Tracks', Wordtrail's and Ascent's deals start from
its paths. Each flip records how much of its "expects" column it found.

### 3. Where this change may split

After Bridges, if the change outgrows a session's reading: Signpost and
Ascent (numbered paths) and Loopy and Net (tilings) go to a successor with
this gap list, as the candidate-note group split.

### 4. Every ID and desc keeps loading

So nothing here needs the owner. Each flip writes its game's own grammar,
the fork's own games' included, and where the fill codec cannot, it gains
the segment or the setting (Pearl 9). A flip whose game has a search tier
loads a hundred dealt boards of it against the engine's search, as the
region change's Decision 4 did; a board that would be refused is raised as
a compatibility break.

### 5. What a player has is built, not dropped

The keyboard paths, drawn lines, win waves and drags above are built. A
born board brings the engine's own behavior (a "Clues left" line, Solve
and Hint writing crosses, a boxed text copy), which is consistency and is
listed at the flip.

### 6. Ascent's planner is an engine module over the description's readings

Read 2026-12-13 (`ascent/hint.ts`, `hint-edges.ts`, `premises.ts`). Every
step places a number from the numbers on the board alone, and its sentences
are already the description's `steps`. Three parts:

- **Readings**: a few of the ladder's striking techniques run on the board,
  then one placing technique asked of the result. Which techniques make each
  reading, and which place, is all the planner names of the description, so
  `play.sequence` states them.
- **Sequence reasoning no formula states**: runs of missing numbers, their
  routes (the whole-run step), the squares no other run reaches, the premises
  a number must be near. These read only a numbered path, a set of neighbors
  and an arrow's line, so they are the engine's, for any sequence board.
- **Its own order**: the frontier that continues from the latest numbers,
  capped at the tier the board needs, and following a run it began.

So the flip moves some 1,500 lines from the game to `engine/fill/`, a third
of the game's code, without restating them.

## What each flip changed for a player

### 7. Loopy's planner is the same, its roles named by the description (2.9f)

`fill/tiling-walk.ts` and `fill/tiling-hint.ts` plan a board on a tiling:
which corner notes and relations a line firing rests on, placed before it.
No formula states what a count leans on, so the planner reads each technique
in a role the description names (`play.reasoning`), and computes witnesses
from the board and the facts, not from a technique's bindings. On the same
boards it matched Loopy's hand-written planner (2026-12-14: 48 boards of
squares, honeycomb and Penrose rhombs, their replans and Check & Save
verdicts), but for a walk verdict's "starting from …" clause, where the
engine names the rule a chain starts from and Loopy says "from the board".
So the flip copies Loopy's `steps` unchanged.

### Loopy (2026-12-14)

Found built: the loop deal, the readings and the win wave, as the table of
§ "Decisions" expected, and the tiling board with its notes from 2.9a–f. New
at the flip: the "More..." group (`play.more`), a bound on the width alone,
and two changes to the deal on a tiling (below). The keyboard's and the
corners' proofs over every tiling are the engine's now
(`fill/tiling-geometry.test.ts`).

- A "Clues left: N" line.
- A pair note's sign moves off a corner note's band it lay on, and where no
  ring fits round the pair a hint places, the other signs make room for it.
- The size refusals are the engine's: "Squares: width and height must both be
  at least 3.", "Cairo: width or height must be at least 4.", "Penrose
  (kite/dart): width must be at least 4.", and "Width must be at least 1." for
  `0x0`. The menu is as before.
- A seed deals another board. A tiling's clues are hidden at the asked tier,
  and a patch is given up on by the boards its tier can finish, not by every
  draw: the smallest aperiodic boards are few, and the engine's deal found
  none of some without both.
- Deal times are level: on 100 seeds 7x7 Snub-Square Hard 67 ms median
  (hand-written 92) and 3x6 Dodecagonal Hard 85 (98), and on 12 no menu
  board's median is over 310 ms. The slowest of twelve 9x11 Hats deals was
  1.0 s (0.6 s).
- A saved game from before does not load; IDs and links do.

### Pearl (2026-12-13)

Found built: the edge answer, as § "Decisions" 2 expected.

- A "Clues left: N" line, counting the pearls the drawn lines do not yet
  satisfy.
- Solve also crosses every edge off the loop.
- The text copy is the engine's: a boxed grid, pearls still `B` and `W`.
- Hint sentences for a carried line: "as must the next ringed edge straight
  on" and "and so must the next ringed edge through a white pearl". Which
  step comes first differs on a few boards in a hundred.
- A seed deals another board. Black pearls are never removed, as before,
  and the loop now leans to both colors, so mid-size boards hold about two
  more black and two fewer white (8x8 Normal 8.1 and 8.2 a board, before
  6.2 and 9.2).
- Deals are slower: 8x8 Normal 51 ms median (before 36), 10x10 Normal 282
  (166), 10x12 Normal 676 (305); 10x12 Easy, 669 (567). The slowest of fifty
  10x12 deals was 4.0 s (2.5). The cost is the compiled `ways.lock`
  enumeration against hand-written flat arrays; skipping squares with no
  side known took about 40% off.
- A saved game from before does not load; IDs and links do.

### Path (2026-12-13)

Found built: the line drawn square to square with its redraw, what the lines
settle, the discs and colors, and the win wave.

- The default board is the menu's first, 6x6 Normal; it was 7x7, which the
  menu does not offer.
- Numbers on their discs are two fifths of a square (a third for two
  digits), as before; a hint's ring now fits between two of them.
- Solve also crosses every edge off the lines.
- The text copy is the engine's: a boxed grid, walls still `#`, empty squares
  blank where they were `+`.
- A refused ID says "clues contradict" for a gap or an unpaired number, and
  a size with no board at a tier is named "NxM Pairs puzzle".
- A hint step that weighs edges outlines the edges, and its sentence names
  what the ruled-out pairs would do in fewer words ("close a loop, cut a
  square off, leave a dead end or join numbers wrongly").
- A seed deals another board. Deals cost much the same: on 100 seeds the
  Tricky medians are 7x7 83 ms (before 63), 8x12 77 (64) and 10x15 107 (98),
  the last within the two trees' intervals.
- A saved game from before does not load; IDs and links do.

### Tracks (2026-12-13)

Found built: the drag that lays rails, as the edge verbs' sweep (the note at
2.3 in `tasks.md`); the walk that draws the track, which the hand-written
generator now shared.

- A dealt given is a square's two sides, as before, but the deal adds them to
  a bare board where it stripped them from a full one, so a seed deals another
  board and the givens cluster differently.
- The line numbers of a row or column a hint counts are striped with their
  line, where they were recolored.
- A side on the board's rim that a hint reasons from has no mark; a sentence
  whose blocked sides are all the rim's says "The track can't leave the
  board".
- Hint sentences are reworded around "the outlined side", a line's clue is
  "its number", and `sharedFate` no longer quotes the number's value. Which
  line is counted first differs.
- A live error colors rails between squares; the half of a rail that leaves
  the board stays ink.
- The right button takes a rail up, and the left button clears a cross, where
  both made no move.
- A marking drag previews the marks as they will be, without upstream's add
  and remove colors.
- The text copy is the engine's: a boxed grid, the columns' numbers below, no
  exit shown.
- Solve crosses the edges off the track, as before, and leaves the squares
  with no track blank, where it crossed them: the lines say what a square
  holds.
- A refused ID says "clues contradict" or "can't have one" for two exits on
  one edge or a square without two sides.
- A saved game from before does not load; IDs and links do.
- Deals cost much the same (7% more instructions over the menu). On 100 seeds
  the medians are 8x8 Easy 2 ms (before 1), 15x15 Normal 52 (41) and 15x15
  Tricky 88 (64), the slowest of those 275 ms (154). A whole hint walk costs a
  third more instructions.

### Wordtrail (2026-12-13)

Found built: the edge board, its cross sweep, dark squares by domain, live
errors by `onWord`, and chain colors. The line drawn square to square and the
path deal of § "Decisions" 2 were not on the fill board; 2.4a to 2.4e built
them. The flip added what the app showed missing: dark squares drawn dark,
a word's color on its arrows that run left or up, and no start ring from a
cross.

- A picked dictionary word lights its squares, where it outlined the letters.
- The menu's sizes and the header name the word count ("5x5 Normal, 4
  words").
- Solve also crosses every edge off the trails.
- The text copy is the engine's: a boxed grid, with arrows and crosses.
- A size no words fit reads "No 4x4 puzzle has 5 words.", where it said too
  many or too few; other refusals are the engine's "contradict" and "can't
  have one".
- A seed can deal another board.
- A saved game from before does not load; IDs and links do.
- Deals cost much the same: medians 1 to 3 ms on every menu board, none
  over 30 ms. The menu's deals take 29% more instructions and a whole hint
  walk 11% more.

### Spokes (2026-12-13)

Found built: links between hubs as king edges, and a crossed diagonal as the
space's `crossedBy`, both already in the compiler and the solver. The board
of hubs, the thinned deal and the one-character-a-square desc were not on the
fill board; 2.5a to 2.5c built them, the drawing and drag from the
hand-written game's.

- A diagonal's crossing is read as unused while the line stands, and no mark
  is stored on it: erasing the line leaves the crossing as the player had it.
- No line is drawn past a hub's number.
- No hint step rules out a full hub's other spokes, and a step asks for all
  of its spokes at once, so a solve takes less than half as many steps.
- A "Clues left: N" line, counting the hubs still short of their lines.
- A hint's outline round a hub shows past the hub's dots.
- A seed deals another board.
- A saved game from before does not load; IDs and links do.
- Deals: 5x7 Unreasonable is slower, 1.1 s median on 100 seeds (before 0.7),
  the slowest 5.8 s (3.8); the menu's other boards are within the two trees'
  intervals on 12. A two-wide Unreasonable board (2x5, 2x6) deals in under
  a quarter of a second. A whole hint walk takes a third fewer instructions.

### Bridges (2026-12-13)

Found built: the line drawn square to square, the discs and the lit clue. The
board of spans, its hint and the island deal were not on the fill board; 2.6a to
2.6d built them.

- "Allow loops" is the "No loops" checkbox, and the island percentage, the
  expansion and the bridge limit are number fields taking any value in range.
- A board's name says its bridge limit only where it is not two.
- A hint rings a line with the engine's ring and outlines the islands and
  bridges it reasons from; sentences are reworded from the description.
- A hint's bridges are added beside those drawn, which stay where they are,
  and its limit on a bridged line is written clear of the bridge: either side
  of one running down, above one running across.
- A wrong line is drawn in the error red, where it was the pale wash.
- A "Clues left: N" line, counting the islands short of their numbers.
- The text copy is the engine's.
- A refused ID says "clues contradict" for islands side by side; a hand-typed
  ID with no islands is taken, where fewer than two were refused.
- A seed deals another board.
- A saved game from before does not load; IDs and links do.

The sweeps that deal every value of a setting read choices and checkboxes and no
number, so they no longer deal a bridge limit of 1, 3 or 4; the cases deal
limits of 1 and 4.

### Signpost (2026-12-13)

Found built: nothing of the board of linked chains; 2.7a to 2.7d built it as
`play.follow`, with its trail deal and arrow ID. The flip moved the chain
colors beside the other palettes, let `deal.unreached` read a flag, gave the
hint's walk both ends of each link to carry on from, and stopped the search
asking the rules of a chain board's stuck positions (7 of 10 parts of the 6x8
Unreasonable deal; with it gone the deal takes 55 ms against 58 before).

- A hint follows a chain it has begun more often: of 2,230 steps on 80 boards,
  606 touch the step before, where 466 did.
- A keyboard cursor stays shown when the board is solved, where it hid.
- A 1x1 ID is refused, where it opened as a finished board. No generator
  writes one.
- A refused ID is refused in the engine's words.
- A seed deals another board.
- A saved game from before does not load; IDs and links do.

The exhaustive walk over every chain of the small shapes went with the game's
tests; the absent-tier cells of its cases hold the claim by the generator's
tries, as for every game whose deal hides clues.

### Ascent (2026-12-14)

Found built: the wide domain, the path deal, the rim's arrows, the shapes a
setting gives, the mode letter, the drawing, input and hint planner, all by
2.8a to 2.8g. The flip added: a board turns where this board's outline is a
square; a menu board may end in a setting's code; a flag may give a symmetry,
`hide` reads the deal's flags and a kept clue keeps its mirror; a refusal by
measure needs no words of its own; a rules card marks a path's squares (they
marked nothing); and a square's grid line stays on the board at an odd tile
size (the right and bottom lines were drawn off it).

- Labels read "Hex: 6x8 Easy, Honeycomb" and "Hex: 7x7 Normal, Hexagon", and
  an Edges board with its ends shown says nothing of them.
- With the ends shown, 1 and the last number both stand in squares, and a
  symmetrical board keeps the mirror of each.
- An Edges deal tries 100 matchings an answer, where it tried 1,000.
- While an arrow's number is dragged, the squares of its line offer it as a
  number.
- The Custom dialog asks for the size first.
- Refusals are the engine's: the area one reads "The number of squares must
  be at most 999.", an absent tier names the ruleset, and a desc is refused as
  any game's.
- A seed deals another board.
- A saved game from before does not load; IDs and links do.

A hint walk costs 8% more instructions and a deal 16% fewer (one quick round,
16 menu boards); no menu board's slowest deal of 12 passes 30 ms.

### Net (2026-12-14)

Found built: the wire desc, the tree growth, the lit drawing and decimal
settings, as the gap list expected; all its other items are `fill/turning*.ts`,
`deal/turned.ts` and `segments/turned.ts`, built on a fixture by 2.10a–e. The
tiling of item 1 is not used: the board keeps its own square geometry. The
flip added: walls written back at the board's size by the case checks, a rules
card marking a turned board's squares, and a wrapping board walled along its
whole seam no longer scrolling, as before.

- The hint takes two more kinds of step, a note or a lock forced by a cross.
  The hand-written one threw on a cross that lay unlocked.
- Unreasonable is also refused at once on a 3x3 wrapping board, which has
  none: every network and set of walls was tried (2026-12-14).
- The size refusals are the engine's: "Width or height must be at least 2.",
  "No 2x5 Wrapping puzzle is Easy.", "No 2x6 Bordered puzzle is
  Unreasonable.", and a side is at most 1000 squares.
- The Custom dialog's barrier field's help calls a barrier a wall, as the hint does.
- A seed deals another board.
- A saved game from before does not load; IDs and links do (140 dealt by the
  hand-written generator opened at their own tier).

Two tests went with `net-tier.test.ts` and `net.test.ts`: the walk over every
board of a refused shape, and a count of a board's answers with no search in
it. The ladder is unchanged (on the same positions `hint-scan` counted what
the hand-written game did), and the search is the engine's.

Cost, against the commit before (2026-12-14, one quick round): a walk level,
a deal 27% more instructions for 2% fewer technique tries. On 100 seeds,
hand-written then born, median ms: 7x7 Unreasonable 32, 38; 9x11 Unreasonable
74, 80; 11x11 93, 101; 11x13 90, 102; wrapping 7x9 Unreasonable 85, 115; the
Easy boards under 15. Each Unreasonable board passed 100 ms on some seeds
before the flip too (18 to 45 of 100, now 24 to 53). The instructions are
in the compiled techniques: of a profile of 80 born deals, `fit.lock`,
`seal.lock`, `loop.lock`, `loop.note` and `fit.note` are half, where the
hand-written ladder read its own typed arrays.

## The figures (3.1)

Against `de326444b`, read 2026-12-14, by `docs/descriptions.md`
§ "Judging a family moved onto its description".

**1. Lines.** The ten flips remove 35,078 lines of hand-written TypeScript
under `src/games/` (tests, JSON and YAML excluded): Pearl 2,303, Path 3,046,
Tracks 3,479, Wordtrail 1,967, Spokes 2,535, Bridges 3,903, Signpost 2,525,
Ascent 5,696, Loopy 5,423, Net 4,201. Over the same range `src/engine/` (its
`testing/` aside) and `src/describe/` gain 23,849 net, 0.68 of that: the fill
engine 19,940, the compiler 1,734, deals' generators 1,260, the two halves of
`mechanics/` 386. The new lines are each a module of one concern under the
fill board (its drawing, input, hint and deal of spans, of a tiling, of
turned pieces), and the gate holds every file of the fill engine to 800
lines. The ratio is above the region family's (0.41) because these games
share less of a board: spans, hubs, linked chains, a tiling and turned
pieces are each one.

**2. Capabilities, each a concept.**

| Flip | Added |
| --- | --- |
| Pearl | a line drawn square to square; what a closed loop settles, and a step carrying it on; a loop grown as the deal; a clue disc over an edge answer; a win wave along a line; a look preference; a setting an ID may omit |
| Path | paths dealt by joining and by backbite; a sample mended and stripped; walls dealt off the answer; a clue at edges written as wall runs; a color a chain |
| Tracks | marks on cells beside an edge answer; a square's sides dealt as givens; exits off the rim; line clues at the top and right; a path from rim to rim |
| Wordtrail | a directed edge and its arrow; a clue enumerated at load; word boxes filled from chains; a reference dictionary |
| Spokes | diagonal edges drawn and aimed; a target by angle; a crossing read as ruled out; a hub with a dot per edge; a deal thinned from a full answer |
| Bridges | a link between clue cells as one value; a counted edge; a placed value read as a floor; a player's upper limit; a cursor from clue to clue; islands grown as the deal |
| Signpost | a board of linked chains; a trail as the deal; an ID of numbers and arrows |
| Ascent | a wide domain; hexagons; numbers moved out to rim arrows; a store whose size a setting shapes; a mode letter; a hint planner over runs and routes |
| Loopy | a fill board on any tiling; notes on corners and pairs, and the hint that places them; a menu's "More..." group |
| Net | a wrapping grid; pieces a player turns, as state beside the answer; a tree rewired as the deal; hint reasons by the way a piece lies |

**3. Share met.** Counted from § "The gap list (1.1)" at each flip's
re-read, each listed need one item, met or new: Pearl 6 of 15, Path 8 of 16,
Tracks 5 of 16, Wordtrail 5 of 14, Spokes 4 of 14, Bridges 6 of 15, Signpost
7 of 17, Ascent 5 of 16, Loopy 9 of 18, Net 4 of 14. The share does not rise,
though the order was by shared needs and the shared ones were there: the line,
the loop and path deals, the discs, the wave. What each game brought besides
was a board (spans, hubs, chains, a tiling, turned pieces) with its drawing,
input and hint, which no order shares. So the order is not the question here:
a game whose board is its own costs about a board, and the route's last one,
Untangle, is such a game.

**4. Cost.** `compare-cost` against `de326444b`, five rounds, instructions in
G, the hand-written game then the born one (2026-12-14):

| Game | Walk | Deal | Tries, walk | Hint steps |
| --- | --- | --- | --- | --- |
| Pearl | 8.77, 8.65 (-1%) | 40.9, 100.2 (+145%) | 12,867, 14,218 | 2,078, 2,069 |
| Path | 17.9, 24.1 (+35%) | 74.8, 57.9 (-23%) | 3,406, 4,766 | 2,802, 2,781 |
| Tracks | 4.05, 5.21 (+29%) | 6.20, 11.2 (+81%) | 5,051, 7,733 | 1,498, 1,485 |
| Wordtrail | 1.48, 1.75 (+19%) | 1.48, 1.79 (+21%) | 311, 396 | 291, 280 |
| Spokes | 6.11, 4.83 (-21%) | 109.9, 105.7 (-4%) | 2,320, 1,972 | 1,043, 408 |
| Bridges | 1.91, 2.37 (+24%) | 4.50, 4.57 (+1%) | 889, 1,219 | 432, 432 |
| Signpost | 2.34, 2.55 (+9%) | 9.22, 13.3 (+44%) | 1,181, 1,783 | 711, 711 |
| Ascent | 4.27, 5.09 (+19%) | 8.96, 12.2 (+36%) | 5,262, 5,262 | 893, 893 |
| Loopy | 46.9, 47.8 (+2%) | 155.0, 129.4 (-17%) | 255,441, 255,441 | 16,683, 16,683 |
| Net | 35.5, 33.1 (-7%) | 34.9, 51.8 (+48%) | 3,861, 3,861 | 4,205, 4,205 |

**5. Steps.** No game takes more steps on the same boards. Spokes takes less
than half, since a step asks for all of a hub's spokes at once.

**6. The bar, fixed (3.1a, 2026-12-14).** Only Pearl was newly over it:
`10x10dt` at a 517 ms median against 68 on 12 seeds, which 100 seeds put at
77 against 78 once fixed. The other figures taken for Pearl's cost were wrong
about where it was: the compiled `ways.lock` was a fifth of the deal. A
profile put the rest in the sampler and the hide, and each fix is the
engine's:

- A loop's lean scores each candidate face once, by asking and not by setting
  and putting back (`LoopgenBias.score`), and counts a cell's sites once for
  each way the lines round it lie (`fill/loop-sample.ts`). A loop went from
  2.9 ms to 0.9, level with the hand-written one. Same boards.
- Two questions of one filling enumeration are answered by one (`ways.lock`'s
  line and empty side; Pattern's two values of a line). Same boards.
- A deal may hide from the asked tier (`deal.hideFrom: askedTier`), which
  Pearl states: Easy finishes about one full board in a hundred, so waiting
  for it threw the wanted boards away, 110 loops a deal against 70. A seed
  deals another board; the mix of pearls is as it was at the flip (8x8
  Normal 8.0 black and 8.4 white a board, 100 boards).

Every other Pearl menu board's median is now level with the hand-written
deal's or below it (60 seeds; 10x12 Normal 107 ms against 235). Walks had not
been timed, since `--times` dealt only; it now walks five boards of every
menu entry, and no board's walk is newly over the bar. Loopy `3x6t9dh` (87 ms
against 99) and Net `7x9wdu` (98 against 81) are under it on 100 seeds, and
Path `10x15dt` is over it in both trees on 300 (109 against 101).

**7. No new game.** The route recommends one born from its description; this
group moved ten and takes none.

## Risks / Trade-offs

- [The group too large for one change] → § "Decisions" 3.
- [The tiling board is a second renderer and target model] → it is measured
  at Loopy's flip; `parts-render.ts` is the precedent for a board beside
  the square one.
- [Ascent's hint planner does not compile to formulas] → read 2026-12-13,
  § "Decisions" 6: it moves to the engine, not into formulas.
