## Context

Filed 2026-12-11 at `a5fdd0a08` (this change's baseline), when
`born-candidate-note-family-last` and
`free-form-games-from-their-descriptions` were archived, as the route's
task 1.3 (`describe-the-whole-catalog/design.md` § "The order"). The
route's `gaps.md` § "Regions and partitions" was read at `fd9ed95f9`
(2026-11-28); eight flips have added to the engine since, Map's board of
parts and Subsets' band among them, so task 1.1 reads every game again
against the baseline.

## Goals / Non-Goals

**Goals:**

- Every game of this change played from its description, its directory
  holding no TypeScript but tests.
- The answer on edges, and a partition as walls, settled for the
  lines-and-loops group that follows (route task 1.4).
- The family judged by `docs/descriptions.md` § "Judging a family moved
  onto its description", against a worktree of the baseline.

**Non-Goals:**

- The fill board on a tiling that is not a square grid (Loopy, Net): the
  lines-and-loops group's, by the owner's order of 2026-12-10.

## The rules

The route's design.md § "What every group does", unchanged: a game a
commit, run in the app before it is done; every capability adoptable,
tested on a fixture of its own with a plant for `npm run probe`; a game
may change to fit the engine, never significantly worse, each difference
listed in its flip's task and in § "What each flip changed for a player";
a flip moves the game's tests to its `cases.yaml` and updates the guides
for what it added; a deal timed near the bar is timed on 100 seeds.

## The gap list (1.1)

Read at the baseline, one reader a game or two, each game's TypeScript and
description against `src/engine/fill/`, `src/describe/` and the schema.
*Met* names what does it; *new* names a concept and the games that would
adopt it. Lines are non-test TypeScript at the baseline. Each flip reads
its game's entry again against the tree it starts from.

**What holds for all of them.** Every game's ladder, rules, answer check
and hint words already run from its compiled description (each
`solver.ts` takes `describedLadder`, `describedRules`, `isAnswer`; each
hint is `describedEdgeHint`). What is hand-written is the deal, the params
and ID codec, the drawing and the input glue. No born game has an edge
answer yet: the `fencing` and `lacing` fixtures are its only fill boards,
so Palisade's flip is the first.

The route's `gaps.md` § "Regions and partitions" is wrong where it says:
Palisade needs a stronger ladder (its description already states seven
techniques; mending is what 9x9 needs); the dominoes division is new (met,
`fill/divide.ts`, Magnets', with `seeds`, `sizes` and `pairs`; what is new
is `sample.walls` admitting more than `equal`); Dominosa needs a two-cell
address (a domino is one edge); Wordtrail's letters are a permutation
(they are read off laid words); Separate's rule is "no ring" (its parts
are trees: no ring and no 2x2 block).

### Palisade (1,339)

Met: the edge answer, `wall` and `cross`, the half-grid cursor and drag;
`sample.walls.equal`; the Custom dialog's area check; `hide: number` and
the search tier; upstream's run-letter ID (`digits: number`,
`lastRun: false`); `play.blank: 2`.

New:
1. **A division mended where the ladder stops**: the parts round an open
   edge divided again whole, kept unless the open count worsens, widened
   from 4 to 8 parts as it stalls, an occasional worse step allowed
   (`palisade/generator.ts:71`, on `engine/generate/redivide.ts`;
   `mend-division.ts` moves single cells, which breaks equal sizes).
   Separate, Rect, Galaxies.
2. **A search that branches on a partition**: wall an edge, or join the
   two groups across it and open every edge between them
   (`palisade/solver.ts:296`). Separate, Rect, Galaxies, Slant.
3. **Live errors reading a closed group's open edges as no wall**
   (`regionsHeld`, `solve/described-rules.ts:112`; `fill/answer.ts:366`
   passes raw values). Rect, Galaxies.
4. **A finished region shaded**: right size, no wall inside, no rule
   broken. Separate, Rect, Galaxies, Filling (Filling's through
   `play.highlights`, whose paints lack a "done").
5. **A status line that states a size** ("Region size: k") where the
   engine shows "Clues left". Separate, Filling.
6. **A size read as the width when an ID omits it** (`5` is 5x5, k=5).
   Separate.
7. **Size limits as formulas** (k below the area; k=2 only on a strip;
   Unreasonable refused at k=1 or on a strip). Separate, Rect, Filling.

At the flip: a saved or shared Unreasonable board the hand-written search
proves in 2,000 positions must still load under the engine's search
(design § "Decisions" 4).

### Separate (1,477)

Met: all Palisade's board; a clue on every cell (`complete: true`); what a
firing read (`deal/clues-read.ts`); a hill-climb deal (`deal/climb.ts`).

New:
1. **A division whose parts are trees**: no ring, no 2x2 block, by
   Palisade's mend with that score (`separate/generator.ts:31`). Filling.
2. **A clue dealt one of each value a part, as a permutation**, not
   derived from `means`. Dominosa.
3. **Clues mended by swaps until the ladder finishes**, unread ones
   first, giving up after 100 stalls (`separate/generator.ts:178`).
   Dominosa, Rect (`mendedNumbers` moves a part's clue the same way).
4. **A hardest tier dealt by swapping clues in a part while the search
   still proves one answer**, not by hiding. Dominosa.
5. **A clue drawn as a letter, its ID one letter a cell from `A`**
   (`segments/cells.ts` writes `0-9a-zA-Z`).
6. **The search's choice of group: fewest neighbors it could join**, on
   Palisade's branch.

### Rect (4,048)

Met: ladder, words, plants; the plain ID (`apart: "_"`); the ruleset
`gives: ruleset`; `e` a `decimal` setting (Netslide's `barriers`); `a`
an `unusedLetters`; the menu; one number a part, `deal.oneIn`; stripping
a tier at a time.

New:
1. **A rectangles division** for `sample.walls`: a base tiling, singletons
   merged, stretched by `e` (`rect/generator.ts:141`).
2. **A part claimed by a drag**: rectangles the player draws are the
   edges' "joined" value, provisional until full size, tinted in the
   clue's color; drag, erase inside, resize, Enter/Space/Escape, and the
   hint's gesture (`rect/moves.ts:113`, `index.ts:151`). Dominosa (a
   domino over two squares), Galaxies (squares tied to a dot).
3. **A color a clue, worn by its square and its closed region.** Galaxies.
4. **A ring drawn round the region a step decides**, not edge by edge.
   Palisade, Separate, Galaxies, Dominosa.
5. **Patches**: shape clues, `?`, the letters `A/S/T/W` (`codes` fits;
   "one clue a rectangle" must count a shape clue), hiding a size to `?`.
6. To measure before choosing: how often a random `oneIn` placement
   finishes at Easy without winnowing (`winnow.ts`). To test: Rect writes
   `S_3` where the stream's `apart` is documented only between numbers.
7. Reasons computed in TypeScript (`solver.ts:162`) restated as `says`.

Re-read at the flip (2.3f), 2026-12-11: all met. 1 is `sample.walls:
rectangles` stretched by `e`; 2 `play.claims` and `claim-drag.ts`; 3
`play.colored`; 4 the rectangle ring (`closed`); 5 the `shape` kind dealt
`beside`, `?` the 0 of `number`, codes `A/S/T/W`, hidden by `hide.to`; 6
numbers fall `oneIn` with no winnowing, and `S_3` is read and written; 7
each technique's `says`. Two more the flip found: the text format padded no
column, so a two-digit number misaligned its row, and `a` was read before
`e`, so upstream's `10x10e0.5a` was refused; both are the engine's now.

### Galaxies (4,361)

Met: sizes, tiers, `none: [3x3]` per tier; the edge answer; centers in
expressions (`compile-geometry.ts`); a cell mark naming a clue
(`cellMarkOf`, Tents' `play.links`); the search tier; the dot-run ID
grammar (`game-id/dot-runs.ts`), nearly upstream's.

New:
1. **Clues at centers**: `center` in `universesOf` (`describe/fill/
   locations.ts:23`), a site drawing a disc at a cell, edge or point, a
   `dots` variant over the interior half grid. Slant (points), Loopy,
   Bridges.
2. **A cell mark on an edge answer** (`cell-only.ts` refuses `play.links`
   there): aimed at a far clue, its mirror placed with it, moved or
   dropped off the board, the reverse drag, rings on legal targets,
   keyboard, red when wrong. Dominosa, Slant, Bridges.
3. **A division grown symmetric about seeds**, best of N by a score.
   Rect, Palisade, Separate (best of N).
4. **A search that branches on a cell mark**, fewest candidates first.
5. **An edge's domain narrowed by a clue** (no line through a dot). Slant.
6. **An edge play with no secondary value**: the schema requires one;
   Galaxies' right button is the arrow drag.
7. Black dots: upstream descs may carry them, so `dot` needs two values or
   they stop loading. The status line's difficulty, and the dead `hold`
   move (no producer here or upstream), are decided at the flip.

Re-read at the start of 2.4 against `08df520d8`, 2026-12-11. Met since the
entry: the finished shade, upstream's highlight, by `play.closed` (a group
holding at most one dot); a two-valued kind's letter case in the ID (the
`dots` segment, over cells only); the ring round a region a step decides
(Rect's 4); and 6, as Rect's flip gave the cross a right click sets, which
Galaxies takes so that its right button marks an edge as Palisade's and
Rect's do. `play.claims` is not Galaxies' arrow: a claim is a group the walls
close, and an arrow ties one square to a dot before any wall is drawn. Still
new: 1, 2, 3, 4 and 5, the hint's reasons as `says` (its `steps` and
`hint-marks.ts`), and 7.

### Slant (3,363), joins (§ "Decisions" 1)

Met: a cell answer of two values, `play.click: cycle`; `loop.never`;
`hide`; the run-letter ID.

New: clue sites at every point, rim included (`corner` covers inner points
only), Galaxies' center universe; notes on edges on a cell answer (the
`vee` marks; `describe/fill/notes.ts:228` refuses); a diagonal painter;
loop live errors through points; the "readiest first" hide order, to
check.

Re-read at the start of 2.5 against `0f7daf5dd`, 2026-12-12: the entry
left out the hint, the largest of its needs. **A hint that puts the
player's notes down as steps** (`placeNotes`, which Loopy's hint runs too
and no born game's does): a same-slant mark is placed before the step that
cites it, a step cites the path of marks it rests on, and a mark's own
sentence is composed from the facts it rests on, down a line of 2s
(`slant/hint.ts`). So Slant goes last here (§ "Decisions" 2).

Re-read at the start of 2.7 against `69d05b802`, 2026-12-12:

- Met: the click that goes round two values (`play.click: cycle`); the deal's
  sample (`sample.walls` is not it: `sample: { build: true }` draws a random
  diagonal and takes what loops force, as the hand-written generator does);
  loop live errors, by stating `implied: noLoop` as the description does.
- Built in 2.7a: the clue sites at every point, and the diagonal painter.
  The painter needed `\` and `/` as keys.
- New, not in the entry: the **Mouse button order** and **Fade grounded
  components** preferences (2.7b).
- Built in 2.7c: the hide order, a `by` by tier.
- Still new: notes on edges on a cell answer (2.7d) and the hint (2.7e).

### Filling (1,721)

A cell answer with `play.numbers`, its division the deal's alone. Met:
the ID, `WxH` and bare `W`, the `area.*` ladder, live errors by
`violations`, the menu.

New:
1. **An answer valued from a division**: each square its part's size, two
   touching parts of one size refused, lone squares merged
   (`filling/generator.ts:28`); `deal.divide.sizes` has no such rule.
2. **A free selection** typed into at once (`play.select` has only
   `diagonal`).
3. **Walls wherever neighbors' values differ.** Slant's and lines' boards
   draw on the same edges.
4. **A size derived from the grid** (`min(max(w,h,3),9)`). Dominosa.
5. **A whole region's clues hidden before single ones.**
6. **A tier refused on a list of shapes** (strips of 1, 3, 4). Rect.
7. **A technique that strikes on a board of numbers with no notes** (found
   2026-12-12): `describe/fill/notes.ts` refuses one, and `tooBig`, `noRoom`
   and `tooFar` strike. The hand-written hint shows no strike: its
   `onlyNumber` step names the square's one number.

Re-read at the start of 2.5 against `8f5a680e3`, 2026-12-12:

- 1 is new: no `deal.sample` lays numbers from a division (2.5b).
- 2 is new: `play.select` has only `diagonal` (2.5c).
- 3 is new, and takes the finished shade with it: a board of numbers states
  neither walls read off its values nor a finished square (2.5d).
- 4 is expected met by a `define` over the sides, since a domain may differ
  by board and not by cell; checked at the flip.
- 5 is new: the hide takes orbits, never a group of the answer's (2.5e).
- 6 is met by `play.bounds.tiers.Unreasonable.none`, which holds either way
  round.
- 7 is the compiler's refusal, and the walk's steps (2.5a). The walk drew
  no mark for a striking firing, but still counted it and asked its words as
  a later step's premise, so both changed (`described-firing-hint.ts`,
  `described-hint.ts`). `tooBig`, `noRoom` and `tooFar` read only the numbers
  placed, so a player finds what they rule out by looking.

At the flip (2.5f), 2026-12-12: all met, 4 by `define largest`. The flip
found two more. The engine's search took the first open square where a board
has no group of cells to assume in, and ran out of positions on boards the
hand-written search had proved (§ "Decisions" 19). And a right press on a
board gathering a selection moved the highlight and dropped what was
gathered, where such a board declares that the button has no action.

### Dominosa (2,363)

Met: the edge answer; the dominoes divider (`fill/divide.ts`,
`deal.divide`), though `sample.walls` admits only `equal`
(`describe/fill/sample.ts:74`), which Rect's 1 opens; sides as formulas
of a size; tier letters, `unusedLetters`, `tierAliases`; live errors and the
clash; the search beneath the ladder.

New:
1. **Clue values dealt as a permutation of a set over the answer's
   parts**, oriented at random, steered by refusing swappable 2x2s. Shares
   Separate's 2.
2. **Bracketed multi-digit numbers** in `cells` (`[%d]`, upstream's).
3. **A grid from one size turned by a flag** (`t`); `transposeParams`
   swaps w and h.
4. **An edge edit with consequences**: a domino clears what overlaps it, a
   barrier is refused beside one (`rulesOut` refused on an edge answer).
   Bridges, Signpost, Path.
5. **A domino painter** over both squares.
6. **A spotlight keyed on a clue value**, from the board (the band's is
   met). Wordtrail.
7. **A reference panel of the whole set**: placed, doubled, where it can
   still go (`play.band` is refused off a board of numbers).
8. Barrier marks: Galaxies' cell mark on an edge answer (2), or an edge
   value.

### Wordtrail (1,967), leaves (§ "Decisions" 1)

Its needs are the lines group's: a directed edge of three values with an
arrow painter; the square-to-square drag with direction, two a square, no
loops; fixed edges; a clue kind derived at load through the word list
(`records.ts` refuses a field at cells); a deal laying paths, then words;
its own ID (the fork's game, so a change breaks only its saves and links,
the owner's call); a piece colored by its list slot. Met: `words` as
`deal.records` and `play.list`, the `block` and `letter` clues, the
ladder.

Re-read at the start of 2.6 against `e0e58a38b`, 2026-12-12:

- 1 is new, and is Separate's 2 and 4 turned outward: `deal.onceEach` deals
  a kind's values inside a part and swaps inside it, and Dominosa deals each
  part a set of values no other part holds, swapped between parts (2.6a).
- 2 is new: the `cells` segment writes 10 as `a` (2.6e). 3 is new (2.6e).
- 4 and 5 are new (2.6b).
- 6 is new: `play.highlights` are washes a preference switches, none keyed on
  a value the player picks (2.6c). 7 is new: the engine's one panel is a
  list's (2.6d).
- 8 is met by the `cross` painter every edge board rules out with; the
  hand-written line across the edge goes.

**The deal is a swap mend, and needs neither of upstream's steerings**
(measured 2026-12-12, order 6 unless said, a prototype on the hand-written
ladder). Numbered at random, or with upstream's swappable-block refusal, a
tiling is the tier's board in 0.2% to 1.4% of draws. Mended, two parts
swapping their sets or one turning its own while no more spots are left
undecided, a board took: Easy 3 ms at the median, Normal 11, Tricky 39
(slowest 142); at order 9, 11, 31 and 64 (slowest 499). The hand-written
generator's: 8, 26, 137 (680), and at order 9, 44, 72 and 1,780 (6,654).
Unreasonable, swapped from a mended board while the search proves one answer
until the ladder stops short: 32 ms against 103, and 84 against 434. So the
deal drops `tryHard`, and with it upstream's rule that the Normal ladder
places no domino on a board above Normal: a Tricky board now places a median
of 6 of its 28 before its first set step (9 of 55 at order 9, never none).
The tier still takes the set reading to finish. Recorded for the flip.

Left for the flip, found building 2.6a: the hand-written hint supplies the
domino each leg names (`{lo}–{hi}`, `supplied` terms). The `matching`
fixture states it as a formula of the binding for its four techniques whose
legs share one domino. `squareSingleDomino` and `mustOverlap` are among
them; `set` and `setDoubles` rule out a different domino a leg, so the flip
needs a term read off the leg.

## Decisions

### 1. Wordtrail goes to lines and loops; Slant comes here (1.1)

Everything Wordtrail lacks is the lines group's engine work: the line
drag, two a square, no loops, fixed edges, directed chains. Here it would
build the line drag alone, before Pearl; its catalog already says
`family: "lines"`. Slant's answer is on cells, its no-loop rule is met,
and its two needs, point sites and marks on a sort not the answer's, are
what Galaxies builds. It needs nothing of the lines group's core, so it
goes after the games here (§ 2). Both descriptions' `produces` and catalogs are
set right in their flips.

### 2. The order (1.1)

Palisade, Separate, Rect, Galaxies, Filling, Dominosa, Slant:

- **Palisade** is the base: the first born edge answer, the mend, the
  partition branch, the finished region, closed-group live errors, the
  size line. Every later game takes most of it.
- **Separate** then needs only its tree score and the clue pieces
  (permutation a part, swap mend, letters), which Dominosa reuses.
- **Rect** adds the rectangles division, the claim drag, clue colors and
  the region ring; Galaxies' marks and colors build on it.
- **Galaxies** settles centers and a mark on an edge answer, its largest
  and least-shared gaps; its ladder is ready, which lowers its risk.
- **Filling** shares only the finished region; it stands anywhere after
  Palisade, and goes here to sit beside Dominosa's derived sizes.
- **Dominosa** last: it reuses Separate's permutation and Galaxies' mark,
  and its panel and spotlight are its own.
- **Slant** reuses both of Galaxies' gaps, but its hint needs notes placed
  as steps, which only Loopy shares (re-ordered 2026-12-12, its entry
  above). If § 3 splits it off, it goes beside Loopy.

### 3. Where this change may split

After Galaxies, if the change outgrows a session's reading: Filling,
Dominosa and Slant go to a successor with this gap list, as the
candidate-note group split.

### 4. A board the hand-written search proves must still load

Palisade's and Separate's Unreasonable boards are refused unless a search
proves one answer in 2,000 positions. The engine's search branches
differently (2 under Palisade), so an upstream or shared board could stop
loading. Each flip checks a hundred dealt boards of each tier against the
new search; a board that would break is raised with the owner as a
compatibility break.

### 5. The partition branch is the ladder's `inside` (2.1b)

Palisade's search, on an edge assumed open, opens every edge between the
two groups it joins. The engine's search does not, and need not: a
description that states `inside` (an edge between squares already joined
is open) opens them in the same ladder run, which runs to its fixpoint
before the next branch, and its branch, an undecided edge of the number
with the fewest, is Palisade's. Measured 2026-12-11 at `1acde8cf9`: of
100 Unreasonable boards each at 6x6, 9x9 and 6x9 in threes from
Palisade's generator, the engine's search on the `mending` fixture proved
one answer in every one, within 30 positions as Palisade's did. Separate,
Rect and Galaxies state an `inside` of their own, or need this again.

### 6. One statement serves the live errors and the finished shade (2.1c)

`play.closed` says when a group the walls close off is one region (`|G| <=
k`; Rect and Galaxies, one number or dot in it). The live errors read its
open edges as none; the shade colors it where no rule breaks in it. A
group's own breaks are found by reading the rules with every edge it does
not touch undecided: a group too small reports its error on its walls,
which its neighbor shares, so locating violations by their edges would
take the shade from a finished neighbor, which upstream's Palisade does not.
A wash (`play.wash`) was the near fit and was not used: it is a cell's,
drawn, and silences the hint's consequences.

### 7. A board of walls is finished once its walls are placed (2.1d)

Opening the hand-written game's boards (Decision 4) graded 24–38% of its
Easy boards Unreasonable: the ladder places every wall and leaves edges
inside a region open, which nothing forces, and the engine counted a
finished board as one with every edge decided. The player who drew those
walls has won, so the finish test reads each closed group's open edges as
none (`decidedValues`, the same reading as the live errors', Decision 6).
The search beneath the ladder then ran out of its 2,000 positions on 4 in
100 old 8x10 Unreasonable boards, as a branch went on past a group too
large; it now stops where the rules' violations already show on the held
values. Both are sound: a violation is never shown on a board an answer
completes. With both, all 800 old boards measured (5x5 in fives, 6x8 in
sixes, 8x10 in eights and 6x6 in threes, a hundred at each tier) open at
the tier they were dealt at.

### 8. A kind once each a part is swapped where its own rule forces a step (2.2b)

Separate's letters are `deal.onceEach`: dealt on the division, never derived,
and swapped inside a part until the ladder finishes, the search tier by more
swaps while the search proves one answer. A swap is aimed by the kind's own
statement, that no part holds a value twice: it gives the group at one end
of an undecided edge between two parts a value the other end's group holds,
which sets them apart, at the groups nearest to being forced, and it is
scored by the edges between parts left undecided. Unaimed, a swap inside a
part cost a deal 3 to 12 times the hand-written generator's (measured
2026-12-11, 8x8 in eights 1.9 s against 0.16 s). Aimed, on the menu's boards
(12 to 30 seeds each), Easy and Unreasonable: 4x4 in fours 1.5 and 6.6 ms
against 0.6 and 5.3; 5x5 in fives 1.7 and 27 against 1.0 and 24; 6x7 in
sixes 13 and 147 against 8.6 and 104; 6x8 in fours 5.3 and 74 against 5.2
and 61.

`reads.at` named every binding of a square a clue kind sits at, not the
squares whose clue a firing reads (`walledApart` read none, `sharedLetter`
listed `b` beside `x` and `y`, `onlyWay` read one for its sentence alone),
and was thought to be what was left of the gap at 9x9. It now names only a
binding a `clue(K, b)` reads (task 2.2c), with a kind the marks hold from
the start (givens, a kind the domain reads) still read at every binding of
its element. It is not the gap: on one compiled module with only `reads.at`
swapped back (2026-12-11), 6x7 in sixes dealt 60 boards in 72 divisions
against 73; 8x8 in eights 129 against 95 on 30 seeds, then 232 against 250
on 60 others; 9x9 in nines 530 against 424 on 30, then 438 against 449 on
30 others, a board taking up to 90. The earlier 153 against 289 was the
same noise on 12 boards. Across the catalog the games whose `reads` changed
(abcd, Boats, Magnets, Palisade, Salad, Singles, Star Battle, Sticks, Towers)
walk the same steps, and deal within 0.3% in instructions but Palisade's,
2.5% fewer (`compare-cost --quick`). The deal's remaining cost against
Separate's is its Unreasonable tier, 1.2 to 1.4 times, all under 150 ms.

### 9. Separate's search needs no branch of its own (2.2d)

Separate's hand-written search branched on the group with the fewest
neighbors it could join (gap 6). The engine's does not, and need not:
measured 2026-12-11 at `ef7042987`, of 100 boards each the hand-written
generator dealt at 4x4n4, 5x5n5, 6x7n6 and 6x8n4 at both tiers, the
engine's search on the `parting` fixture proved one answer in every one
within its 2,000 positions, all but one within 100, and each opened at the
tier it was dealt at. Decision 4's check holds with no `inside`, so
Separate states none.

### 10. Rect's numbers fall at random, with no winnowing (2.3a)

Rect's division is the engine's (`walls: rectangles`, stretched by the
decimal setting `e`, upstream's `rectangleDivision` moved whole), and its
numbers are `deal.oneIn`: one at a random square of each rectangle, the
board drawn again where the ladder stops short. The hand-written generator
first narrows each number's squares by upstream's solver (`winnow.ts`).
Measured 2026-12-11 on 200 divisions a size at Easy, a random placement
finishes 72 in 200 at 7x7, 75 at 8x10, 67 at 11x11, 34 at 15x15 and 39 at
19x19; winnowed, 141 to 160. A draw costs so little that a dealt board
does too: at 19x19, 13 ms at random against 8 winnowed, at 15x15 7 against
4. The winnowing is a second solver the description does not state, and it
is not built. Re-derived against `4bf047b12`: `e` was refused in a fill
game as a decimal no deal reads, and is now the stretch's.

### 11. A number one in a group moves off the other answer (2.3b)

At a search tier, a board of `deal.oneIn` clues is mended toward one
answer (`fill/deal/one-in.ts`), Rect's hand-written `mendedNumbers` moved
into the engine: the search, its dealt answer tried last, meets another
first where there is one, and a clue whose group there differs moves to a
square of its own group outside the other's. The compiled module states
each kind's group and value (`oneIn`), which its own derive reads too. The
mend runs where every clue is shown; a deal that hides clues at the search
tier (Rect's Patches, 2.3d) decides there whether it mends before it
strips. Measured 2026-12-11 on `framing`, 10 boards a size: a board took
17 draws at 7x7 against 44 thrown away, 20 against 41 at 10x10, 7 against
25 at 12x12. Of 60 random numberings at 7x7, 19 had several answers and the
mend gave each one.

### 12. A clue is named by its square, as the board draws it (2.3c)

Rect's reasons are its techniques' `says`: why each other rectangle of a
clue fails (`failing`, `blockers`, over `offBoard`, `crossing` and
`leaving`) and the clues a crossing would take from are formulas over the
binding, and the words are each technique's own, so `reasonOf`, the game's
voice and its `steps` are gone. A sentence names a clue as the board draws
it ("the tall 4", "the ? clue"), which a number term cannot: the term is the
clue's square, said `{shown Q}` (new, marking none) or `{each}` inside a
reference, both printed by the hint's `shows`, which may now return words. In
this commit Rect's `hint.ts` gives `shows`; Patches' shape kind and its `?`
(2.3d) move it into the engine. Measured 2026-12-11: every sentence of
`rect-hint.test.ts`'s snapshot, and the hint frame it draws, is unchanged.

### 13. Patches is a ruleset that deals shapes; its `?` is a size of 0 (2.3d)

Only a size's choice switches a clue kind off a board (`deals`), so Patches
is the choice of a size, not a variation: its boards deal `shape`, dealt
`beside` each number on its square and moved with it by the mend. A `?` is
the number 0 in one domain for both rulesets (`v = 0 or …`), so a `?` still
counts as its rectangle's one clue and needs no second kind; the hide turns
a size `to` 0 rather than taking it off, first, then takes shapes off, on
Patches boards alone (`when: Patches`), and the deal never derives a 0. The
ID's `S`, `T` and `W` are a shape whose size may follow, 0 where none does,
and `A` is a 0 with no shape, so `S_3` is a square `?` and a 3; where a
square holds the stream's own number, a code that writes it too goes before
the bare number, and none else does, since Light Up's bare number is its
wall as well. A Rectangles board then reads an `A` as a `?`: no desc either
generator writes is refused, and the board it opens has one answer or none,
as any hand-written desc may. The hint names a square by its clues' `said`
words ("the tall 4", "the tall clue", "the ? clue"), which moves Rect's
`clueName` into the engine at the flip. Measured 2026-12-11 on `framing`:
with every shape shown, 60 draws of 60 at 12x12 had one answer, so a deal
that hides strips its board unmended, which answers Decision 11's question
and leaves Sticks' deal as it was; a kind `beside` moves with its number
where the mend runs, tested on a stand-in kind the board does not read. The
frame and the `?` the board draws are 2.3e's. At Rect's flip its
`variations: Patches` becomes that size's choice, `number` takes the one
domain, and `hint.ts`'s `clueName` goes.

### 14. A claim is read off the edges, so no save holds the drawn boxes (2.3e4)

Rect keeps the rectangles the player drew (`drawn`) beside the edges, so a
box their lines close by chance is not one. On an edge answer the board
already says what a drawn box says: the open value. A claim (`play.claims`)
is a group the walls close off, every edge inside it open, holding one
clue of the kind; a box closed by chance has its inside undecided, so it is
none, and the save is the edges alone, with no format to ask about. Until
its rules hold, read on it alone as the finished shade reads a group, its
walls read as none (`claimedValues`) to the rules, the live errors, the
hint and Check & Save, but where the square across is in another claim or
a finished region; and its squares and sides wear its clue's fill and line
color. Three readings differ from Rect's, none refusing a move: a box a
player walls edge by edge and opens inside is a claim, as if dragged; a
single walled square round a larger number is a claim too; and a box
round a `?` is settled once drawn, as nothing it says can break, so a
wrong one is a mistake, where Rect never judged its sides.

### 15. A ring round a block is as round as a cell's where it must be (2.3f)

A ring's roundness was measured on its box's short side, so a ring round a
3x3 rectangle had corners three times a cell's, and cut through a number in
its corner square: no ring fitted, and the hint threw on Rect's `4x3:9b3h`.
A piece ring now names a cell's side as `corner`, and the ring is measured
on it only where none fits on its own: a ring that fitted before is
unchanged, and the hint-mark guard holds a ring to the side it was measured
on, which the recording carries. Measuring every block ring on a cell's
side would have squared the corners of rings that fit round, three games'
among them, with no text to clear.

### 16. A mark's meaning is what Check & Save judges it by (2.4d1)

A cell mark naming a clue states its `means`, which nothing compiled: Tents'
said `paired(at, at(v))`, a function no description defines. Galaxies' arrow
is red where wrong, so the meaning is compiled (`markHolds`) and Check &
Save marks a mark it says false of the answer, for every game with one. An
answer holds Tents' tents and not their pairing, so its link now says what
one answer can check, a tent beside its tree: a link on a square the answer
holds as grass is found wrong beside its tent, and a link a different
pairing would draw is not. Judging the pairing would need every answer, and
two links to one tree each pass alone, as `marksHold` warns of its own
marks. The arrow is drawn by `play.links` where its clue sits at a center,
on the same statement as a link, so a description says once that the player
draws the mark, and the engine draws it as its clue's site allows.

### 17. The search assumes an arrow before an edge (2.4e)

Measured 2026-12-11 at `2193e7656`, on 100 boards each that the hand-written
generator dealt at 7x7, 10x10 and 13x17 at both tiers, with Galaxies'
ladder: the engine's search, branching on edges alone, ran 6 of the 100
10x10 Unreasonable boards out of its 2,000 positions, so Decision 4's check
fails without a branch of Galaxies' own (gap 4). With `aim-search.ts`, which
assumes the open square with the fewest dots its region can still reach,
each dot a branch with the square's mirror, all 600 proved one answer at the
tier they were dealt at: 7x7 within 10 positions, 10x10 within 100 (95 within
10), 13x17 within 300. The reach is computed by the engine from the clue's
place and the marks, as `aimRules`' is from the clues alone, so no
description states it. The `orbiting` fixture gains an Unreasonable tier to
test the branch on.

The branch first ignored the order `searchAgainst` gives a value, the
answer's last. A deal certifies one answer by meeting no other before it,
so a board of several answers met its own answer first and was dealt as
Unreasonable: two of three 3x4 boards the flip's tier check dealt. The
branch now tries last the dot whose region holds the square in that
answer. No player was dealt one: Galaxies dealt from its hand-written
generator until its flip.

The property is held by `guards/search-count.test.ts` (2.4j), against an
exhaustive count pruned on the rules alone. With the reorder taken out of the
arrow branch it failed on Galaxies (3x4 and 4x4), and out of the value branch
on 20 of its 27 subjects (2026-12-12).

### 18. A hint's mark between squares names its sort (2.4f)

The fill engine's hint drew every outline and stripe through a square, so a
dot's outline landed on the square its center index named, in Galaxies and
in the `orbiting` fixture alike. A step's role now states the sort of each
set it marks, and the engine draws a center as a halo round its clue and an
edge in the outline's color. A role of a sort between squares stated bare is
refused by the compiler, so the defect cannot come back unseen; a role over
squares stays bare, as every game already writes it. The square under a
dot's middle, which the hand-written `dotTile` marked by hand, is the dot's
from the deal (`marksOf`), since it has nothing to aim at.

### 19. With no group, the search assumes in the square with the fewest values (2.5f)

Decision 4's check for Filling, 2026-12-12: of 100 Unreasonable boards the
hand-written generator dealt at each of 5x5, 7x9, 9x13 and 13x17, the
engine's search proved all at 5x5 and failed 3 at 7x9, 3 at 9x13 and 6 at
13x17, taking the first open square in reading order. Taking the open square
with the fewest values left, as the hand-written search did, all 400 proved,
and the 200 Easy boards dealt beside them open as Easy. The order is every
described board's with no open group, so it is the engine's and no
description states it.

### 20. A domino is a value held alone, not a mark a technique strikes round (2.6b)

`play.alone` makes the engine read the open edges beside a domino as none, as
it reads a closed group's inside (§ 6), and empties them when a domino is
laid over. So the board holds no crosses the player did not draw, the rules
and the live errors see what the hand-written `rules` saw (a spot beside a
domino holds none), and `placed` needs no words for a neighbor. A cross
beside a domino is refused, as the hand-written game refused it. One reading
differs, for the flip: a right press on the domino itself takes it up, as
the engine's right button empties any placed value, where the hand-written
game did nothing.

### 21. A point is marked on its disc alone (2.7a)

A step or callout marking a point colors the disc there, as the hand-written
Slant colors the clue. A point with no number has no disc and nothing to
color, so the renderer throws rather than draw a sentence that points at
nothing. A mark drawn at a bare point would need the tiles under it repainted
as it leaves, and no game wants one: Slant's steps that reason from bare
points outline squares.

### 22. A tie is one note a side, not the mark's candidates (2.7d)

The mark `vee` is what may still be true across a side (a v at either end, or
neither), and the player writes only the last of the three. So a tie is stored
as one bit an edge (`play.tie`, naming the mark and the value), not as a note
set: a v ruled out is the ladder's knowledge, which no player marks. Check &
Save compiles the mark's `of` against the answer, so the description states
the meaning once.

The hint does not yet read the player's ties (2.7e): a board's ladder starts
with every `vee` open.

### 23. A tie is concluded whole, by one technique with its own sentence (2.7e)

A v-shape ruled out is nothing a player can mark, and only `two` reads one
alone. So the born Slant states no partial strike: `drawn`, `one`, `three`
and `two` become `line`, which strikes both v-shapes of a pair at once. It
ties a pair on a straight line of 2s (none, for a pair between two numbers)
capped beyond each end by the same kind of limit: a 1 or a diagonal meeting
the last 2, or a 3 or a diagonal missing it (the help's "Lines of 2s").
Carrying a tie across a 2 needs no technique: the 2 takes one line from the
tied pair, so `share` ties the other. With `share` that is every way a pair
comes to slant alike, so each mark has one firing and one sentence, and no
sentence is composed from the facts under another.

The ladder finishes the boards the hand-written Slant's does. Measured
2026-12-13 on the `leaning` fixture: 2,040 boards from 4x4 to 12x10, dealt
and with numbers then taken off, 1,295 of them finished by neither, and
every square decided alike on all of them.

That hint's own wordings agree. On 140 Normal boards from 5x5 to 12x10,
every mark it placed was said as a number needing one line (692 steps), two
1s or two 3s (176) or a line of 2s (135, on 70 boards).

A board born of a mark on the edges starts with every meaning its notation
names (`edgeMarkValues`); no born board had one before, so a strike on it
was nothing.

A line of points is `straight(j, k)`: those from `j` through `k` to the rim. A
step that reads squares alike cites one path of marks between them,
`path(a, b, E)`, outlined; the engine places each cited mark the player lacks
as a step before the one that cites it, its own citations first
(`engine/hint/tie-steps.ts`). It goes beside that step unless a square its
sentence speaks of, drawn or named in `marks.reads`, has been filled since the
ladder found it, where it goes at its own tick: a sentence never quotes a
board that has moved on. So a born fill hint needs no fact graph or
`placeNotes` for ties. A tie is no step of the plan's length, since a plan of
ties that no step cites would be empty.

`line`'s words name what caps each end: the numbers, or a diagonal and whether
it meets or misses the last 2. A diagonal in the tied pair itself would need
sentences of its own, so it is no cap (2026-12-13: on 2,160 `leaning` boards
from 4x4 to 12x10, dealt and with numbers taken off, no verdict or square
changed).

### 24. The answer check is what a search pays for, and is made cheaper (3.1)

Timed on 100 seeds, Galaxies' 13x17 Unreasonable deal took a median 100 ms
to the hand-written game's 24, about half of it in `violations`, which the
search asks at each open position. Without that pruning the deal did not end
in ten minutes, and stopping at the first violation gained nothing, since most
open positions break no rule. What did: its rule counts over the dealt dots
and no longer over every center (a fifth of the instructions); `violations`
asks each element's domain once a call; a walk orders a long piece by marking
it and reading the grid, and `subsetOf` hashes a long set. Together they are
35% of the deal's instructions, with the same boards dealt.

## What each flip changed for a player

**Palisade (2.1).** The status line reads `Region size: 5 · Clues left: 8`
(the hand-written game showed the size alone), the count dropped at zero;
a met number fades, as every born game's does. A hint's outline circles
the clue and stripes the region it names. The params' refusals are the
engine's sentences ("Region size must be less than the number of squares,
25."; "No 4x4 puzzle has regions of size 2."). Boards and their grades are
unchanged (Decision 7); a saved game of the hand-written Palisade does not
load, as approved for every flip.

**Separate (2.2).** The status line, `4 letters per region`, is
unchanged, and still no square is lifted, now by the engine's rule for a
board of walls numbered everywhere. The params' refusals are the engine's
sentences ("No 6x1 puzzle is Unreasonable."). An ID letter past the
board's count is refused as out of range rather than as a stray
character. A seed deals a different board, as the deal is the engine's; a
saved game of the hand-written Separate does not load, as approved for
every flip.

**Rect (2.3).** A mark of no line, the cross, is new: a right click or
Space on an edge sets it, and the inside of a drawn rectangle is marked so,
which is what makes it a claim. Three readings differ from the hand-written
game's (Decision 14), none refusing a move: a box a player walls edge by
edge and marks open inside is a claim, as if dragged; a single walled
square round a larger number is a claim too; and a box round a `?` is
settled once drawn, so a wrong one is a mistake. A claim larger than its
number turns its number red where Rect drew its sides red, and a drag under
way is drawn as the claim it makes, not in the drag colors. The cursor moves
half a square at a time, over edges too. A bare `0` in an ID reads as a `?`
on either ruleset, where Rect refused it, and an `A` on a Rectangles board
too (Decision 13). The hint's words are the description's, and `boxed`, a
box of lines round one clue, is no step, since the board fills it as
finished already and draws its inside as that fill: the hint goes on to the
next step that shows something. A ring round a decided rectangle is one
shape, its corners as round as a square's where
a number sits in its corner (Decision 15). The params' refusals are the
engine's sentences. The menu, its tiers and the help's rules are unchanged.
A seed deals a different board; a saved game of the hand-written Rect does
not load, as approved for every flip. Measured 2026-12-11 on 100 seeds
(`compare-cost`), a deal's median is 1.0 to 1.7 times the hand-written
one's and its slowest about the same: 15x15 Unreasonable 740 ms to 538,
9x12 Patches Normal 114 to 112.

**Galaxies (2.4).** The right button marks the nearest edge as no line, a
cross, as on Rect's and Palisade's boards, where it did nothing on a square;
a right press on a dot still drags an arrow from it, and either button does.
The hint rings a square and its partner alike, where the square it was
about had two rings and its partner one, and its sentence names them
together ("both ringed squares"). It names a dot as the outlined one, drawn
with a halo, where it named it by its color, and the squares, dots and lines
it reasons from are outlined where each lies (Decision 18). A finished
region round a white dot takes the collection's finished-region shade, not
the lifted surface; one round a black dot is filled dark, as before. The
status line no longer reads the tier the board grades at: no other game says
it, and the tier dealt is in the params. A board's text prints its dots,
`o` white and `O` black, and its lines and crosses, but no arrows. The dead
`hold` move, which nothing made, is gone. The menu, its tiers, the drag
and its rings and their preference are unchanged. Decision 4's check is
2.4e's measurement: every one of 600 boards the hand-written generator
dealt, 100 of each tier at 7x7, 10x10 and 13x17, proved at its tier. A seed
deals a different board; a saved game of the hand-written Galaxies does not
load, as approved for every flip. Measured 2026-12-11 (`compare-cost
--quick`, a board a menu entry), a deal counts 1.5 times the hand-written
one's instructions, 2.98 G to 1.95, and the hint's walk 1.5 times, 2.10 G
to 1.42; the same two Unreasonable boards stop short of solved in both.

**Filling (2.5).** The keypad offers the numbers a board can hold, up to its
longer side (three at least, nine at most), where it always offered 1 to 9.
The hint's words and marks were already the description's; which step comes
next is the ladder walk's, as before, over a board the engine deals. A
Custom size is refused in the engine's sentences, and the dialog's note on
large boards is now the help page's. Selection, the keyboard's drag, mistake
checking, the menu and its tiers, and the ID are unchanged, and a right
click still acts as a left one. An Unreasonable ID the hand-written game dealt
still opens (Decision 19). A seed deals a different board; a saved game of
the hand-written Filling does not load, as approved for every flip. Measured
2026-12-12 (`compare-cost --quick --times 12`), a deal counts 1.06 times the
hand-written one's instructions, 4.23 G to 3.98, with medians within 1.2
times; the hint's walk counts 1.4 times, 1.03 G to 0.72. Decision 19 moved
the deals of one other menu walk, Adjacent's Unreasonable (its deals count
1.1 times, medians unchanged); every one of 2,459 Unreasonable boards the
fill games dealt before it, of 21 games, still loads.

**Dominosa (2.6).** The hint reasons from the player's crosses as well as
from the placed dominoes, and words its steps from the description. Check &
Save flags a wrong cross as well as a wrong domino, and a refused ID is
answered in the engine's sentences. A Tricky or Unreasonable board may open
with a domino that has one spot left: the hand-written generator threw such
boards away, and of 40 born 6x7-set deals at each tier 37 Tricky and 36
Unreasonable open with at least one (2.0 to 2.3 dominoes of 28 on average,
measured 2026-12-12). The tier still needs its own techniques to finish. A
hint's ring still goes round both squares of a spot, and the win flash still
lights a domino whole, both now the engine's for any mark over two squares.
The controls, the picked numbers, the domino panel, the menu, its tiers and
the ID are unchanged. Decision 4's check: boards the hand-written generator
dealt for sets to 1, 2, 3, 6 and 9, every tier, tall and wide, all load,
with params encoded the same (13 not sampled). A seed deals a different
board; a saved game of the hand-written Dominosa does not load, as approved
for every flip. Measured 2026-12-12 (`compare-cost --quick --times 12`), a
deal counts 0.37 times the hand-written one's instructions, 4.66 G to 12.69,
and the hint's walk 1.12 times, 1.95 G to 1.74. Unreasonable at order 6
alone deals slower: a median 81 ms to 35 on 100 seeds, the slowest 353 to
300.

**Slant (2.7).** The hint takes fewer steps: a number's firing rings every
square it forces at once (132 steps to 192 on the same four boards). A line of
2s, a 1 and a 3 are one technique with one sentence, so "the pair can't meet in
a v" is no longer said; a step that reads a tied pair says "tied". The dead-end
and loop steps outline squares and lines, not points. A mark between two
squares is a `tie`, and the hint's words are the description's. A description
refuses a number higher than the squares at its point, where the hand-written
game refused only above 4. The rules, the menu, its tiers, the preferences, the
controls, the notes mode and the ID are unchanged. Decision 23 counts the
boards the two ladders finish. A seed deals a different board; a saved game of
the hand-written Slant does not load, as approved for every flip. Measured
2026-12-13 (`compare-cost --quick --times 12`), a deal counts 1.5 times the
hand-written one's instructions, 2.86 G to 1.89, with medians within 1.5
times and the 10x12 Normal deal faster, 69 ms to 138; the hint's walk counts
2.6 times, 1.61 G to 0.63, and a plan asked afresh takes at most 36 ms on
6 boards each of 8x8 and 10x12 Normal. Seeing it in the browser found two
things the fixture's tests had not: the corner brackets a board of buttons
draws as its cursor lie under the discs, all four on a square among numbers,
so a board with clues on corners washes its cursor's square
(`FillPalette.washesCursor`); and a line's spill past its corner was clipped
off, which `layers/joints.ts` draws.

## The figures (3.1)

Against `a5fdd0a08`, read 2026-12-13, by `docs/descriptions.md`
§ "Judging a family moved onto its description".

**1. Lines.** The seven flips remove 18,032 lines of hand-written TypeScript
under `src/games/` (tests, JSON and YAML excluded): Palisade 1,339, Separate
1,420, Rect 3,465, Galaxies 4,361, Filling 1,721, Dominosa 2,363, Slant
3,363. Over the same range `src/engine/` (its `testing/` aside) and
`src/describe/` gain 7,365 net, 0.41 of that: the fill engine 5,556, the
compiler 1,178, deals' generators 835, the hint 383, and 902 fewer in
`mechanics/`, whose border and dot-run halves lost their last users. The new
lines are each a module of one concern (`fill/aim-drag.ts`,
`fill/claim-drag.ts`, `generate/symmetric.ts`, `fill/deal/every-set.ts`), and
the gate holds every file of the fill engine to 800 lines.

**2. Capabilities, each a concept.**

| Flip | Added |
| --- | --- |
| Palisade | a division mended where the ladder stops; a finished group shaded and read as one (`closed`); a status line stating a size; a size an ID may omit; size limits as formulas |
| Separate | a division into trees; a kind dealt once each a part; a clue written as a letter |
| Rect | a division into stretched rectangles; a clue moved off a second answer; a clue beside a number, hidden to `?`; frames; a color a clue; a ring round a decided region; a part claimed by a drag |
| Galaxies | a clue at a center; an edge's domain narrowed by a clue; a division symmetric about its centers; a square's mark aimed at a far clue; a search that assumes that mark first |
| Filling | a strike that says nothing; numbers dealt as their part's size; a gathered selection; walls read off values; a group of clues hidden at once |
| Dominosa | a set of values dealt each part; a size turned by a letter; a value an edge holds alone, painted over both squares; numbers the player picks; a panel of a deal's sets; bracketed numbers |
| Slant | a clue at a point; a line from corner to corner, spilling past its corners; the buttons' order as a preference; a piece drawn quieter; a hide order by tier; two squares tied, and the tie a hint step; a cursor that washes where clues cover corners |

**3. Share met.** Counted from § "The gap list (1.1)" at each flip's
re-read, each listed need one item, met or new, so a different cut moves a
figure a few points: Palisade 9 of 15, Separate 5 of 10, Rect 8 of 16,
Galaxies 10 of 17, Filling 6 of 13, Dominosa 7 of 15, Slant 6 of 15. The
share does not rise. The gap lists say why: after the shared edge answer
(Palisade's items, met in full by every later board), each game brought a
deal and a board gesture of its own, and the order was set by what had to be
built first. So the next family's order is the question, as the bar says:
route task 1.4's filing takes it up, ordering by shared needs and saying
which of them each later game expects to find built.

**4. Cost.** `compare-cost` with five rounds, after Decision 24,
instructions in G, the hand-written game then the born one:

| Game | Walk | Deal | Tries, walk | Hint steps |
| --- | --- | --- | --- | --- |
| Palisade | 2.25, 2.48 (1.1×) | 13.23, 15.61 (1.2×) | 4,267, 6,530 | 1,464, 1,025 |
| Separate | 1.42, 1.80 (1.3×) | 12.76, 17.58 (1.4×) | 2,388, 3,489 | 1,043, 1,047 |
| Rect | 2.44, 3.65 (1.5×) | 19.49, 37.35 (1.9×) | 1,589, 2,613 | 409, 410 |
| Galaxies | 3.84, 5.43 (1.4×) | 4.50, 6.10 (1.4×) | 6,590, 7,877 | 1,357, 1,357 |
| Filling | 1.60, 2.59 (1.6×) | 8.86, 8.73 (1.0×) | 2,912, 3,099 | 153, 154 |
| Dominosa | 4.46, 4.88 (1.1×) | 31.20, 12.38 (0.4×) | 5,294, 4,533 | 1,368, 1,368 |
| Slant | 1.66, 3.95 (2.4×) | 4.65, 4.37 (0.9×) | 2,537, 1,887 | 754, 514 |

Both trees leave the same boards unsolved, all Unreasonable. Where a walk
or a deal tries more (Palisade, Separate, Rect, Galaxies), that is the compiled ladder
run by its tiers where the hand-written solver chose; where it tries no more
(Filling, Slant), each try is dearer, which was not profiled. Neither
reaches a player: bundled as the app is, a hint plan asked afresh on each
menu board over 100 squares, four boards an entry, takes at most 41 ms.

The bar, more than 100 ms of CPU time where the hand-written game took less:
`--times 12` over every menu board, then the six that might cross it on 100
seeds or 300. After Decision 24 none does. Medians in ms, hand-written then
born: Palisade 8x10n8du 73, 81; Separate 6x7n6du 63, 86; Rect 8x10du 52, 75;
Rect 7x7du 34, 43; Galaxies 13x17du 27, 66; Dominosa 6tde 33, 77. The slowest
deals of 300 are Galaxies' 1.6 s (0.3 s hand-written) and Rect 8x10's 0.57 s
(0.48 s).

**5. Steps.** The same or within four of the hand-written game's, but for
two. Palisade takes 1,025 to 1,464: every step of the hand-written hint set
one edge, and a firing now sets all it settles (read on three 5x5 boards, 36,
37 and 35 one-edge steps against 24 to 28 steps of up to three). Slant takes
514 to 754, the same grouping of a number's squares.

**6.** No game of the family's kind was written new, so there is no figure.

## Risks / Trade-offs

- [The group too large for one change] → it splits by the gap list's
  order, as the candidate-note group did, recorded in § "Decisions".
- [A deal the ladder cannot finish: the `fencing` fixture's three
  techniques deal nothing at 9x9] → measured per game at its flip; a
  stronger ladder, or a deal mended until the ladder finishes, is built
  before the flip that needs it.
