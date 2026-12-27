## The defect to look for

A sentence says a prohibition and then the move, and the step between them is the player's to
make: "X can't Y, so it must Z". What a player checks is the other way round: suppose the move
is not made, and see what breaks, and where. Fourfold's now reads "Without this square, this
region's piece would be an L touching the outlined L, so it must be shaded."

A count ("needs 4 and has only 4") or an only-one-left needs no supposition, and is not this
defect.

## What the engine refuses

Weighed and not built: a wording stating its reason by kind, from a closed set (a supposition,
a count, an only-one-left, a fact already met). All 984 wordings were sorted on 2026-12-27:

| Reason | Wordings |
| --- | ---: |
| a number needed, had or left | 272 |
| a supposition and what it would bring | 152 |
| an only one left | 90 |
| a prohibition alone | 35 |
| a planner's aim or effect | 120 |
| no look of its own | 86 |
| none of these: a fact on the board | 229 |

The prohibitions are the defect's own shape, and nearly all of them read well ("No way to make
this cage sum to 9 puts 1 in this cell"). A quarter fit no kind. So the kinds would refuse good
sentences, and would pass every fault the readers found but the planted one. Those faults were:

- **Said of each what holds of them together**: "Missing any of these squares" (Fourfold).
- **A thing named and not marked**, or marked like its neighbors: "the white pearl", "the middle
  cell", "other shaded squares".
- **A link left out**: a black pearl's line "can't run straight through it", without saying
  that it would have to.

What the engine does refuse, from these: a name only the legend teaches, beside another mark in
its role, and a reference to nothing, both in `hint-reference.ts`; the scan of `hint-read` runs
that check on every step it meets, some thousands a game. It also says a set of values as a list, which the Latin library's
set needed to name what its cells hold.

## What a check cannot do

Whatever the engine refuses, the compiler cannot tell whether a sentence is followed, and a scan for "can't ... so" finds
good sentences too. So the instrument is a reader, and what is checked is that each wording
was read.

## Why the reader is told so little

A reader given the technique's statement judges whether the sentence is true, which the
soundness check already does. On 2026-12-27 a reader of nine games' reworded hints, who had
the statements, found three sentences a player could not follow and none that was false, and
did not look at Fourfold. A reader with only the picture has to do what the player does.

Tried on 2026-12-27 on eight Fourfold boards by two readers, the old sentence on one board for
each and its present form for the other. Both times the old one's "words that say what the board
would come to" came back "none", and the present form's were quoted. An earlier brief, which asked
only for a verdict, had called 14 of 20 "worked", the planted one no different from the rest.

## Cost

Of 59 games scanned that day, 782 wordings had a board and 159 had none after two minutes; the
other ten games have yet to be scanned. A game's scan is one to four minutes, and its reading one agent, 57,000 to 79,000 tokens and
about a minute, for 14 to 22 wordings (six readings, 2026-12-27).

What the first four found: Pearl 7 of 17 followed at a glance, and 13 after rewording; Fourfold
three sentences untrue of some ringed square, now none, and its Tricky steps still take several
looks, for the technique goes through up to four ways; Keen's own words read well, and the two
that did not are the Latin library's, so every candidate game's; Sokoban one ambiguous word, and
steps that a search chose and can give no reason for.

## What Boats showed

Read on 2026-12-27, reworded, and read again the same day: no reader took the wrong square. On `6x6f3dh,3,2,1:1,2,1,1,3,2,1,3,1,1,3,1,dWwC`, after
`{set: [17, 2, 15, 2]}`, the `lastWater` step puts a boat in one ringed square and water in the
other. The sentence says "this square … must hold a boat segment, with its water", both wear the
one ring, and the reader took the wrong square and proved, rightly, that no boat goes there. The
deduction is sound. The board has one solution, counted by brute force.

- **A ring now holds the piece it asks for**, where one step asks for both of an answer's
  values: the square for a segment, the cross for its water. It is the fill engine's, so Tents'
  tents and the grass between them are told apart by it too.
- **The fleet's list and the hint count finished boats alike.** The hint was right: an open
  square at a corner of a segment is water, so it ends a boat. The list, and the rounded end a
  boat is drawn with, waited for it to be marked, and the hint said "every 1-boat is placed" over
  a list with one left. Both now read it as shut (`shutAt`).
- A ring takes its square out of an outline, so a run with a ring in it is named by both.
- "Free squares" were found that a neighboring boat rules out: they are now "squares that can
  hold them".

## What the next thirty showed

Read on 2026-12-27, thirty games. Most sentences were followed; the faults, by shape:

- **A mark the sentence promises and the board does not draw.** Inertia's "the ringed arrow" had
  no ring. Ascent's "it must be 6" named no square, so none was ringed.
- **Two things in one mark.** Light Up's dark square was outlined as the squares that light it
  are; it is striped now. A bricks step outlined numbers a cell rests on, which brought the
  squares each counts; the cells are striped.
- **"Has only 2 open edges" over a board showing three**, one of them dead by another rule. Loopy,
  Sheepfold, Palisade and Boats count what is "left for" the thing instead.
- **The case that fails, unsaid**: Singles' corner and offset pairs, Seismic's `starve`, Separate's
  `walledApart` and `onlyWay`.
- **A reason that was not so.** Backstop said a puck was getting out of the way of another when
  only its own walk took it there. `purposesOf` says it now only of a puck that stood in the way
  before its walk. Magnets' "nothing rules a value out" stood under a clue of 0.

A second reader followed nearly all of them after rewording.

## What the last forty showed

Read on 2026-12-27, the rest of the games. The faults, by shape:

- **A mark over nearly the whole board.** Net striped the part a turning would seal off, which
  was often every square but one. It stripes the smaller part now, wherever the split is.
- **An outline a ring breaks.** Star Battle outlined regions whose squares it ringed, and three
  readers took the outline for the region. What holds the rings is striped.
- **A place with no mark.** Netslide never showed where a piece belongs, nor Knots the ropes a
  move frees; Subsets' "this square" had no mark in two sentences, and both readings were lost.
- **A limit the board hides.** Range's "needs more than the outlined squares" never said how far
  the number could see without the ringed one; it stripes that now, and counts it.
- **A supposition unsaid.** Rome's `opposite`, Slant's `deadEnd` and Tracks' `looseEnd` said what
  a neighbor would come to and not when.
- **One tile told of another.** On Twiddle's boards of alike tiles, "it is in place" was said when
  another tile of its number stood there. The planner now follows the tile it names.

## Left as they are

- Boats' `total` and `hidden` rest on a sum over the fleet's list, and its `onlyFit` and
  `onlyRuns` on a search of every line, which no mark shows.
- A planner's step that a search chose says what it does and not why it is best: Cube's rolls
  with no square to outline, Beadwork's `only`, Fifteen's `goalReposition`, Black Box's `search`,
  Flip's set of presses, and Backstop's slides, whose later ones no mark shows.
- Ascent's routes (`route`, `wholeRun`, `along`) and Kakurasu's `everyWay` and `noWay` rest on
  going through the ways. Guess's `only` does too.
- The Latin library's fish says "taking both rows' 3" and not why; the readers saw it in a step.
- Skein's `chainOut` outlines no dot for "nothing lies on the ringed rope".
- Fourfold's `ahead` and `beside`: the technique goes through up to four ways, which no sentence
  shows.
- Galaxies' `soleOwner` and `onlyReach`: an only one left, whose rivals are every other dot.
- Dominosa's `parity` does not mark the odd region, nor say a drawn line cuts it off. Its
  `localDuplicate2` does not name the domino both squares would need. Both want a term or a mark.
- Bridges' `everyNeighbor` outlines the island and its neighbors alike.
- Sokoban's runs do not mark the target they end on, which the planner knows.
- Path's `weighed` and Pentominoes' ways, Rubber Bands' two, Pattern's `intersection` and Towers'
  `arrangement` rest on going through the ways left, as Norinori's and Star Battle's rooms do.
- Rectangles' `line` names a crossing clue and the clues whose squares it would take alike.
- Mines' `regions` has four numbers in one outline, told apart by value and place.
- Towers' `lineFull` strikes only the shortest height where the cell must top several, so its
  sentence proves more than the step takes.
- Twiddle's runs, Sixteen's "(setting up)", Ball Sort's, Pegs' and Same Game's plain moves, and
  Untangle's `rearrange` are a search's choice: they say what the move does.
- Pentominoes' `pocketSmall` rings the edge between two like letters with the ones it proves.
- Net's steps of several turnings lay each one's stripes over the others': a reader could not
  tell which squares go with which way. A sentence for one turning was followed.
