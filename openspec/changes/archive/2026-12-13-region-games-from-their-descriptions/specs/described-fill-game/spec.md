## ADDED Requirements

### Requirement: A division sampled as walls is mended until the ladder finishes

Where a fill game's answer is a partition sampled as walls, the deal SHALL
mend a division its ladder leaves unfinished by dividing again, whole, the
parts round where the ladder stopped, keeping each step unless it leaves
the board further from finished, so that a board whose random divisions
the ladder almost never finishes is still dealt. A mended part SHALL keep
the size the division gives it. Each flip of
`region-games-from-their-descriptions` refines this with what its game
adds.

#### Scenario: A 9x9 Palisade board is dealt

- **WHEN** a 9x9 board in parts of three is dealt at the lowest tier
- **THEN** a division is returned whose walls the ladder places every one
  of, every part three squares, within the deal's bar

### Requirement: A division may be into parts that hold no ring

A fill game's division into equal parts SHALL be able to ask that no part
hold a ring, its squares joined edge to edge a tree, for a ladder that joins
squares only through a last way to grow: a drawn division's ringed parts are
divided again with their neighbors until none is left, and the draw is
refused where that fails.

#### Scenario: An 8x8 board in eights is divided into trees

- **WHEN** an 8x8 board is divided into parts of eight that are trees
- **THEN** every part holds eight squares in one piece and none holds four
  in a square or goes round a square outside it

### Requirement: A division may be into rectangles, stretched by a setting

A fill game's division SHALL be able to cut the board into rectangles of
two squares or more, as upstream Rectangles draws them: a base grid tiled
at random, its lone squares merged into a neighbor, then stretched to the
board's size by a decimal setting the description names, which an ID
writes in its full form alone and only where it is not 0.

#### Scenario: A stretched board has fewer, larger rectangles

- **WHEN** 12x12 boards are divided into rectangles, unstretched and
  stretched by 1
- **THEN** every part is a rectangle of two squares or more, and the
  stretched boards have fewer than half as many

#### Scenario: The stretch is written in the full ID alone

- **WHEN** an 8x10 board stretched by 0.5 is written
- **THEN** its full ID reads `8x10e0.5` before its tier, and its short ID
  `8x10`

### Requirement: A kind dealt one in a group is moved at the search tier while another answer stands

Where a fill game deals a clue kind one in each group of its answer
(`deal.oneIn`) and its last tier is the search's, its deal SHALL, where
the search finds an answer other than the one dealt, move a clue whose
group differs in that answer to a square of its own group outside the
other's, until the search finds no other, rather than draw the board
again.

#### Scenario: A board of several answers is mended to one

- **WHEN** a 7x7 board of rectangles is numbered at a random square of each
  and the search finds a second answer
- **THEN** the mend leaves a board whose one answer is the one dealt, each
  rectangle still holding one number, its size

#### Scenario: A 7x7 board is dealt at the search tier

- **WHEN** a 7x7 board of rectangles is dealt at the search tier
- **THEN** the lowest tier stops short of it, and the search proves one
  answer, the one the deal drew

### Requirement: A clue may be dealt beside another, and hidden to a value

A clue kind dealt `beside` a kind dealt one in a group SHALL be dealt on
each of that kind's squares, valued as its meaning holds there, and SHALL
move with that kind's clue when the search tier's mend moves it. A kind
hidden `to` a value SHALL keep each clue the hide takes, turned to that
value, which the deal SHALL never derive. A hidden kind's `when` MAY name
a ruleset or a variation, on whose boards alone it is hidden.

#### Scenario: A Framed board is dealt

- **WHEN** a 7x7 board of the `framing` fixture's Framed ruleset is dealt
- **THEN** each rectangle holds one clue, its size or `?`, and a shape
  stands only beside a number, the rectangle's own

#### Scenario: A Plain board is dealt

- **WHEN** a 7x7 board of its Plain ruleset is dealt
- **THEN** it holds no shape and no `?`

### Requirement: A code may write the value its follower holds unwritten

A run-letter stream's code that names a kind and one of its values, and a
kind that follows it with a value, SHALL read that value where no number
follows the code, and SHALL NOT write it; where a square holds the
stream's own number, a code that writes it too SHALL be written, and else
the number alone.

#### Scenario: Framed's ID

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is read
- **THEN** its sizes are `?`, 3, 2, `?`, 4 and none, its shapes square,
  none, wide, none, tall and none, and it is written back the same

### Requirement: A hint names a square by what its clues say

A fill hint SHALL name a square by its clues, each kind's `said` word or
sign for its value where it states one, else its numeral: the words, then
the numerals, a sign beside a word left out, and a name with no numeral
followed by `clue`.

#### Scenario: A Framed step names its clue

- **WHEN** a hint step on a Framed board takes the one fit of a clue
- **THEN** it names the clue as drawn: "the tall 4", "the tall clue" or
  "the ? clue"

### Requirement: A clue kind may be dealt once each value a part

Where a fill game's answer is a partition as walls, its description SHALL
be able to deal a clue kind at every square that each part holds once of
each value, never derived from the answer, its clues swapped inside a part
until the lowest tier finishes the board. Its search tier SHALL swap clues
inside a part while the search proves one answer, so the answer dealt
stays the board's.

#### Scenario: A 6x7 board in sixes is dealt Easy

- **WHEN** a 6x7 board of letters in sixes is dealt at the lowest tier
- **THEN** each region holds each of the six letters once, and the ladder
  finishes the board with the answer the deal drew

#### Scenario: A 5x5 board in fives is dealt at the search tier

- **WHEN** a 5x5 board in fives is dealt at the search tier
- **THEN** the lowest tier stops short of it, and the search proves one
  answer, the one the deal drew

### Requirement: A clue kind may be dealt a set of values a part

Where a fill game's answer is a partition into parts of one size, its
description SHALL be able to deal a clue kind at every square, never derived
from the answer, so that each part holds a set of values no other part holds
and every set a part can hold is held. The deal SHALL exchange the sets
between parts until the ladder finishes the board at the tier, and at its
search tier while the search proves one answer.

#### Scenario: An 8x7 board of numbers to 6 is dealt

- **WHEN** an 8x7 board tiled by dominoes is dealt with numbers from 0 to 6
- **THEN** each of the 28 pairs of numbers is on exactly one domino of the
  answer, and the ladder of the tier finishes the board with that answer

### Requirement: A value on an edge may be held alone at its two squares

Where a fill game's answer is on the edges, its description SHALL be able to
name a value that an edge holds alone among the edges at its two squares.
Placing it SHALL empty every other edge at both squares, no other value SHALL
be placed on an edge at a square holding it, and each open edge there SHALL
read as the blank value to the rules, the live errors, the hint and the deal,
which asks for no mark there.

#### Scenario: A domino laid over another

- **WHEN** a domino is placed on a spot sharing a square with a domino and
  with a crossed spot
- **THEN** the old domino and the cross are gone, and the spots round both
  squares are read as holding none

#### Scenario: A cross beside a domino

- **WHEN** the right button is pressed on a spot sharing a square with a
  domino, and holding none
- **THEN** nothing changes

### Requirement: A born board may be sized by one number

A fill game's description SHALL be able to measure its grid as one number
and a constant each way. Its ID SHALL write the number in place of the
width and height, followed by the setting's letter on a board turned on its
side, and its Custom dialog SHALL ask for the number alone.

#### Scenario: A board turned on its side

- **WHEN** the params `6t` of a grid `n+2` by `n+1` are read
- **THEN** the board is 7 squares wide and 8 high, and turning it gives `6`

### Requirement: A group the walls close off is read as one region where the description says

Where a fill game's answer is a partition as walls, its description SHALL
be able to state when a group the walls close off is a single region. The
live errors SHALL read every open edge inside such a group as no wall, so a
number it cannot meet, or a wall inside it, shows at once; and the board
SHALL shade such a group finished where no rule breaks in it, judged on its
own, so an error in a neighbor does not take the shade from it.

#### Scenario: A row of three is walled off with a wrong number inside

- **WHEN** walls alone close off three squares in a row, regions holding
  three, and the middle square's number says 3 while it has two walls
- **THEN** the number shows broken, though the two edges inside the row
  are unmarked
- **AND** the row is not shaded finished, while a closed row beside it
  whose rules hold is

### Requirement: A described status line states a size

A fill game's description SHALL be able to state its status line as text
naming the board's sizes, each replaced by the board's own (Palisade's
`Region size: {k}`), shown before the count of clues left where the board
has one, a middle dot between the two.

#### Scenario: A board's status line names its region size

- **WHEN** a board of regions of five is played, eight of its numbers not
  yet met
- **THEN** its status line says `Region size: 5 · Clues left: 8`

### Requirement: A board of walls is finished once its walls are placed

Where a fill game's closed groups are regions (`play.closed`), a position
SHALL count as finished, for its grade, its deal and the search beneath its
ladder, where its values, each open edge inside a group the walls close
off read as none, decide every edge and pass the answer check: a ladder
that has placed every wall has finished, as the player who drew them has
won.

#### Scenario: An Easy board the hand-written Palisade dealt

- **WHEN** the Palisade board `5x5n5de:d2b3d2c3a1b1`, on which the ladder
  places every wall and leaves four edges inside regions open, is opened
- **THEN** it opens as Easy, and Solve's answer has no open edge

### Requirement: The search beneath the ladder stops where a rule already breaks

The search that proves a board of the search tier one answer SHALL count a
position where the ladder stops as a dead end where a rule its description
states is already broken on it, as the live errors read it, so a group past
its size or a wall inside one ends the branch at once.

#### Scenario: An Unreasonable board of the hand-written Palisade

- **WHEN** the Palisade board `8x10n8du:c1a23b2a11d2232b1b1f1b1h2d12d2e0b0h3`
  is opened
- **THEN** it opens as Unreasonable, its one answer proved within the
  search's 2,000 positions

### Requirement: A number on a board of walls stands on the given's surface

On an answer on the edges whose values paint a wall, a square holding a
number SHALL be drawn on the surface of a given, with no disc: the disc
marks an island that lines run in to (Bridges', Pearl's), and a square's
own lift SHALL never be read from an edge's. Where every square holds a
number there is nothing to tell the clues from, and no square SHALL be
lifted.

#### Scenario: A Palisade board

- **WHEN** a Palisade board is opened
- **THEN** each numbered square is lifted, its number plain, and no other
  square is

#### Scenario: A Separate board

- **WHEN** a Separate board, a letter on every square, is opened
- **THEN** no square is lifted

### Requirement: A clue's values may be letters

A clue kind that states `letters` SHALL have its values, from 0, drawn on
its cell, printed, said by a hint and written by the ID's `cells` as the
capital at their place from `A`, and an ID SHALL be refused a character
that is no capital or a letter past the kind's largest value. The compiler
SHALL refuse `letters` on a kind that is not a number on its cell of
`range(0, n)` up to Z, beside another number, on a board of numbers, or
written by any segment but `cells`.

#### Scenario: The parting fixture

- **WHEN** `4x4n4:ABAADBBDCADCCDCB` is opened
- **THEN** its squares hold the values 0, 1, 0, 0 and on, are drawn as the
  letters, and the ID is written back the same
- **AND** a hint says a letter, "These two As", never a numeral
- **AND** `EBAA…` is refused as out of range at four letters

### Requirement: A clue may sit at a center

A clue kind at a center (`at: center`), the middle of a square, an edge or a
corner, SHALL be dealt where its meaning holds of the sampled answer, but at
a value `deal.never` withholds; drawn as a disc at its center, white at its
kind's least value and black at any other, its rim red where a rule breaks
it; and written by the ID's `dots` over the centers in reading order.

#### Scenario: The orbiting fixture

- **WHEN** the 4x4 desc `idxD` is opened
- **THEN** its four dots sit at the corners where each 2x2 block's squares
  meet, the last black, each drawn as a disc there, and the ID is written
  back the same
- **AND** a 5x5 board dealt holds one white dot at the middle of each
  region

### Requirement: A clue may sit at a point

A clue kind at a point (`at: point`), the rim's points included, SHALL be
drawn as a disc where its grid lines cross, wholly on the canvas, its rim and
number red where it breaks and in the hint's color where a step reads it, a
lone digit at half a tile, and printed in its point's place in the board's text. A run-letter stream's
`digits` SHALL write it over the points in reading order, refusing a number
above the squares at its point.

#### Scenario: The leaning fixture

- **WHEN** the 2x2 desc `1c2d` is opened
- **THEN** its numbers are the top left point's 1 and the middle point's 2,
  each drawn on a disc there, and the ID is written back the same
- **AND** `2c2d` is refused as out of range

### Requirement: A board with clues on its cells' corners washes its cursor

Where clues are drawn at points, which cover the cells' corners, the cursor
SHALL be a wash of its whole square, in notes mode too.

#### Scenario: A cursor among four numbers

- **WHEN** the cursor is on a square with a disc at each corner
- **THEN** the square is washed

### Requirement: A value may be a line from corner to corner

A value's `paint` SHALL be `falling` (`\`) or `rising` (`/`), a line from
corner to corner of its square, red where a rule breaks there, and its `key`
SHALL allow `\` and `/`. A line spills past its corners, and the squares
beside each corner SHALL draw that spill, so lines meeting at a point join.

#### Scenario: A loop on the leaning fixture

- **WHEN** four lines on the board close a loop
- **THEN** those four are drawn red, and no other

#### Scenario: Two lines meeting across a corner

- **WHEN** two squares corner to corner hold lines ending at their shared
  point
- **THEN** the other two squares there each draw a spill into their corner

### Requirement: Dot runs may be written in upstream Galaxies' open form

With `closed: false` the ID's `dots` SHALL write nothing after the last clue
and each run of 25 as `z` whatever case ends it, and SHALL refuse a `Z`, a
run past the last element and a closing letter.

#### Scenario: A closing letter on the orbiting fixture

- **WHEN** the 4x4 desc `idxDi` is opened
- **THEN** it is refused as too long, and `iZ` as holding a bad character

### Requirement: An edge's domain may read its clues

An answer on the edges SHALL take a domain that reads the edge `c` and the
board's clues. An edge whose domain holds one value SHALL be dealt fixed at
it, take no move, and be drawn as none where that value is `play.blank`.

#### Scenario: No wall under a dot on the orbiting fixture

- **WHEN** the 4x4 desc `idxD` is opened, its four dots at corners
- **THEN** the sixteen edges among each dot's four squares are fixed open,
  a click on one makes no move, and each draws as an edge left empty

### Requirement: A division may be grown symmetric about its centers

A division `symmetric` SHALL cut the board into parts each joined and the
same turned half a turn about its center, keeping the wiggliest of ten
draws, and a draw that leaves a square in no part SHALL be drawn again.

#### Scenario: The orbiting fixture dealt

- **WHEN** four 5x5 boards are dealt
- **THEN** each region holds one white dot at its center, and some region
  is no rectangle

### Requirement: A square's mark may be an arrow aimed at a clue at a center

On an answer on the edges, `play.links` naming a mark whose clue sits at a
center SHALL draw each square's mark as an arrow aimed at the clue, none
where the clue is the square's middle. A mark SHALL be a square's, a move
setting one past the squares refused. A step setting marks SHALL ring each
arrow with the arrow inside. A link to a clue at a square SHALL be refused
on an answer on the edges, and an arrow on one on the cells.

#### Scenario: The orbiting fixture's arrows

- **WHEN** square 0 of the 4x4 desc `idxD` names the dot at its bottom
  right corner
- **THEN** it draws an arrow from its middle toward that corner
- **AND** the first hint on the board asks for the four arrows round the
  top left dot, each ringed
- **AND** two squares side by side naming different dots are walled apart
  by the ladder

### Requirement: An arrow is dragged from its clue

On a board whose marks are arrows aimed at clues at centers, a drag from a
clue to a square SHALL point the square at it, a drag from a square's arrow
SHALL move the arrow, and one released off the board SHALL take it away; a
press that never leaves its point SHALL be the click of the edge it names,
and a press on a line SHALL sweep the edges. The drag SHALL be drawn under
way as its release would leave the board, and the hint SHALL play arrows as
such drags.

#### Scenario: Dragging on the orbiting fixture

- **WHEN** the 3x3 desc `m`'s dot is dragged to square 0
- **THEN** squares 0 and 8 point at it
- **AND** dragging square 0's arrow off the board takes both away
- **AND** the first hint on the 4x4 desc `idxD` is played as two drags
  from the top left dot

### Requirement: A square with no arrow is dragged toward its clue

A drag from a square with no arrow SHALL point it at the clue nearest the
pointer within a square that it may point at, and at none further. While
it is under way, every clue it may point at SHALL be ringed in the drag's
color, the picked one thicker, unless the player turns the rings off
(`play.rings`). An arrow SHALL stand only where its clue's region could
reach by the clues alone, and never in a finished region.

#### Scenario: Seeking a dot on the orbiting fixture

- **WHEN** square 6 of the 4x4 desc `qp` is dragged toward the dot in
  square 5's middle
- **THEN** squares 4 and 6 point at it
- **AND** both dots are ringed while the drag is under way

### Requirement: An arrow is dragged from the keyboard

Enter or Space on a clue or a square's middle SHALL begin the drag from
it, the arrows SHALL move its free end, the key again SHALL make it, and
Escape SHALL drop it.

#### Scenario: The keyboard on the orbiting fixture

- **WHEN** Enter is pressed on the 4x4 desc `qp`'s first dot, the cursor
  moved up twice and Enter pressed again
- **THEN** squares 1 and 9 point at it

### Requirement: A mirrored arrow is drawn with its mirror

Where `play.mirrored`, an arrow SHALL be pointed, moved and taken away with
the arrow in the square opposite about its clue, a square's old partner
SHALL lose its arrow, and no arrow SHALL be drawn where either square is off
the board or round another clue.

#### Scenario: A mirror off the board

- **WHEN** a square of the 4x3 desc `p` whose mirror about the dot is off
  the board is dragged to from the dot
- **THEN** no arrow is drawn

### Requirement: A search assumes an arrow before a value

Where the mark is an arrow at a clue at a center and the ladder stops, the
search SHALL assume the open square, under no clue, with the fewest clues
whose region can still reach it, each such clue a branch with the square's
mirror marked too where mirrored, and SHALL assume a value only where every
such square has an arrow. A search held against an answer SHALL try last the
clue whose region holds the square in that answer.

#### Scenario: A board the ladder stops short of

- **WHEN** the orbiting fixture's 5x5 desc `denrnddp` is searched with 100
  positions
- **THEN** the search proves it has one answer

#### Scenario: A board with two answers, held against either

- **WHEN** the orbiting fixture's 3x4 desc `occ`, which two divisions
  satisfy, is searched against either of them
- **THEN** the search finds the other first, and reports several answers

### Requirement: A hint's mark between squares is keyed by its sort and drawn where it lies

A technique's `says.marks` role whose elements lie between squares (an
edge, a corner or a center) SHALL be keyed by their sort, and the compiler
SHALL refuse it unkeyed. On a board of lines, an outlined center SHALL be
drawn as a halo round its clue and an outlined edge in the outline's color,
where each lies, never through a square.

#### Scenario: An outlined dot and an outlined line

- **WHEN** a Galaxies step outlines a dot and a line
- **THEN** the dot wears a halo and the line is drawn in the outline's
  color, and the squares beside them are not outlined

### Requirement: A square under a clue's middle is the clue's from the start

Where a square's mark is an arrow aimed at a clue at a center, a square the
clue sits in the middle of SHALL be read as the clue's by the ladder, the
search and the hint from the deal on: it has nothing to aim at, and draws
no arrow.

#### Scenario: A dot in a square's middle

- **WHEN** a board is dealt with a dot in the middle of a square
- **THEN** no hint step gives that square to the dot

### Requirement: A finished region round a dark clue at a center is filled dark

On a board whose groups the walls close off are read as regions, a
finished region holding a clue at a center at a value past its kind's
least (Galaxies' black dot) SHALL be filled dark, at three tenths of the
board's color, in place of the finished-region shade.

#### Scenario: A finished region round a black dot

- **WHEN** the orbiting fixture's 4x4 desc `idxD` is drawn solved
- **THEN** the four squares round its black dot are filled dark, and no
  other square is

### Requirement: A clue at a center is printed where it sits

A board's text SHALL print each clue at a center at its place: a square's
middle, an edge or a corner. It SHALL be `o` at its kind's least value and
`O` past it.

#### Scenario: Three dots on a 3x3 board

- **WHEN** the orbiting fixture's 3x3 desc `acC` is printed
- **THEN** an `o` stands in the first square, an `o` on the edge after the
  second square, and an `O` on the first square's bottom right corner

### Requirement: Check & Save judges a mark naming a clue by its meaning

A cell mark naming a clue SHALL be found a mistake where its `means`, read
of the answer with `at` the square and `v` the clue, is false; it SHALL be
drawn red, and cleared by the mistakes' clearing. A `means` SHALL read only
what one answer holds.

#### Scenario: A wrong arrow on the orbiting fixture

- **WHEN** square 5 of the 4x4 desc `idxD` names the top right dot, whose
  region it is not in
- **THEN** Check & Save finds that mark alone wrong, draws its arrow red,
  and clears it

#### Scenario: A Tents link from grass

- **WHEN** a Tents link stands on a square the answer holds as grass
- **THEN** Check & Save finds the link wrong as well as the tent

### Requirement: A value said as a sign is drawn as the sign

A value a clue kind says is a sign (`said`, no letter in it) SHALL be drawn
on its cell and printed in place of its numeral. The compiler SHALL refuse
a word said of a kind that play does not name as `frames`.

#### Scenario: A ? on the framing fixture

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is drawn
- **THEN** its two sizes of 0 are drawn and printed `?`

### Requirement: A kind may be drawn as a frame round its square's number

A clue kind that play names as `frames` SHALL be drawn as no number, but
as a frame round its square's number whose shape is the word its value is
said as, `square`, `tall` or `wide`, the number set smaller to fit; the
text format SHALL print the word's capital before the number. The compiler
SHALL refuse a `frames` kind some value of whose range is not said as a
frame.

#### Scenario: A Framed board of the framing fixture

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is drawn
- **THEN** its square `?` has a square frame, its 2 a wide one and its 4 a
  tall one, its other clues none, and the drawn texts are `?`, `3`, `2`,
  `?` and `4`
- **AND** the text format prints `S?`, `3`, `W2`, `?` and `T4`

### Requirement: A clue kind may give each clue a color

Where play names a clue kind at a cell as `colored`, each clue of it SHALL
wear one of four region fills, clues nearer each other than any third
taking different ones, on its square, and on every square of the finished
region holding it where the board shades one (`closed`). The fills SHALL
follow the clues alone, never the answer's division.

#### Scenario: A board of the framing fixture

- **WHEN** a 7x7 board is drawn, and drawn again after its first hint step
- **THEN** each number's square wears a fill, two side by side different
  ones, and every other square the plain surface
- **AND** the rectangle the step closed wears its number's fill whole

### Requirement: A group open inside round one clue is the clue's claim

Where play names a clue kind at a cell as `claims` on a board that states
`closed`, a group the walls close off, every edge inside it open, holding
one clue of the kind SHALL be that clue's claim, and a group closed off with
an edge inside it undecided SHALL be none. Nothing beside the edges SHALL be
saved. No open mark SHALL be drawn inside a claim, and where the kind is
`colored`, a claim whose rules do not hold SHALL wear its clue's fill on its
squares and its clue's line color on its walls.

#### Scenario: Two squares of a number's rectangle walled round

- **WHEN** a 7x7 board of the framing fixture has two squares of a
  number's rectangle walled round and open between them
- **THEN** they are the number's claim, wear its fill, and their walls a
  line color, with no cross drawn between them
- **AND** walled round with the edge between undecided, they are no claim

### Requirement: A claim's walls are none until its rules hold

Until a claim's rules hold, read on it alone, its walls SHALL be read as
none by the rules, the live errors, the hint and Check & Save, but where the
square across is in another claim or in a region whose rules hold.

#### Scenario: A claim short of its number's size

- **WHEN** two squares of a number's rectangle are its claim
- **THEN** their walls are read as none, no rule breaks, Check & Save finds
  no mistake and the hint plans on

#### Scenario: A claim that takes a square its rectangle does not

- **WHEN** the claim takes the number's square and one beside it outside
  its rectangle
- **THEN** Check & Save finds the open edge between them wrong

#### Scenario: A claim at its size, and a box walled round by chance

- **WHEN** the number's whole rectangle is walled round and open inside, or
  two of its squares are walled round with the edge between undecided
- **THEN** the walls are read as walls

#### Scenario: Walls a claim shares

- **WHEN** a 4's claim short of its size meets another claim, or a region
  walled round whose rules hold
- **THEN** the wall between them is read as a wall

### Requirement: A claim is drawn by a drag

On a board that states `claims`, a left drag across squares SHALL draw the
rectangle they span, its sides walls and its inside open where it holds one
clue of the kind, else undecided; a right drag SHALL clear the edges inside
it; and a left drag begun in a claim SHALL move the claim's sides, keeping a
wall it shares with another claim, and stopping short of one. A press
released where it began SHALL be the click at the edge it names.

#### Scenario: Drawn, cleared and moved by the pointer

- **WHEN** a drag on the framing fixture spans two squares of a number's
  rectangle, then a right drag spans them, and then a drag from the number's
  claim runs to the far corner of its rectangle
- **THEN** the first makes them its claim, the second clears the edge between
  them, and the third makes the whole rectangle its claim

#### Scenario: A hint step played

- **WHEN** a hint step decides a rectangle
- **THEN** its gesture is one drag across it, which makes the step's board,
  from a board with a claim the player drew short of its size too

### Requirement: A claim is drawn from the keyboard

On a board that states `claims`, Enter or Space on a square's middle SHALL
begin the drag a left or a right press there begins, the arrows SHALL move
its far end a square at a time, the same key again SHALL end it, and Escape
SHALL drop it.

#### Scenario: Drawn from the keyboard

- **WHEN** Enter is pressed on a square's middle, the arrows stretch the drag
  over the same squares, and Enter is pressed again
- **THEN** the board is as the pointer's drag left it, and Escape in place of
  the second Enter leaves it as it was

### Requirement: A step that decides a rectangle whole rings the rectangle

On an answer on the edges whose walls divide the board into regions
(`closed`), a hint step that, placed, leaves a rectangle of squares with
every edge inside it open and every side a wall, and asks two or more of
those edges and no other edge touching it, SHALL ring the rectangle's
squares as one shape in place of its edges. A board whose edges are a line
SHALL ring each edge.

#### Scenario: The framing fixture's first step

- **WHEN** a 7x7 board's first hint step decides a rectangle whole
- **THEN** one ring is drawn, round the rectangle's squares

### Requirement: A claim drag under way is drawn as its release leaves the board

While a claim drag is under way, the board SHALL be drawn as its release
would leave it.

#### Scenario: A drag under way

- **WHEN** a drag spans two squares of a number's rectangle and is not yet
  released
- **THEN** the frame drawn is the frame of the board its release makes

### Requirement: A ring round a rectangle is as round as a square's where it must be

Where no ring round a decided rectangle as round as its short side asks
clears the text inside, the ring SHALL be as round at its corners as one
round a single square.

#### Scenario: A number in the corner of a 3x3

- **WHEN** the hint is asked on `4x3:9b3h`, whose 9 is in the top-left
  square of its 3x3
- **THEN** one ring is drawn round the 3x3, its corners rounded as a
  square's, clear of the 9

### Requirement: A born size may name the sizes at which no board is dealt

Where a number that gives a size states `noBoard`, a truth of the sizes, a
full ID's board of sizes it holds of SHALL be refused as having no puzzle,
in the size's words; a brief ID's SHALL load.

#### Scenario: Palisade in twos

- **WHEN** a full ID's params `4x4n2` and `1x4n2` are checked
- **THEN** the first is refused as "No 4x4 puzzle has regions of size 2.",
  and the second is accepted

### Requirement: A hint asks for no step the board would draw no differently

On a board that states `claims`, a firing whose every fact opens an edge
inside a region its walls already close, which the board draws as its clue's
fill either way, SHALL make no step; its facts SHALL still be the ladder's.
A board that draws such an edge's mark SHALL keep the step.

#### Scenario: A rectangle walled whole round its number

- **WHEN** the framing fixture's number has its whole rectangle walled with
  its inside undecided, and the hint is asked
- **THEN** no step of the plan only opens edges inside it

#### Scenario: Palisade keeps its step

- **WHEN** a Palisade region is walled whole with its inside undecided
- **THEN** the step that opens it is still asked for, since its marks are
  drawn

### Requirement: A board of walls is printed with its columns lined up

The text format of a board on the edges SHALL print every square as wide as
its widest number, the walls above stretched to match, so that a row of
two-digit numbers lines up with one of single digits.

#### Scenario: A 10 on a 5x2 board

- **WHEN** the framing fixture's `5x2:10i` is printed
- **THEN** its row reads `| 10` then spaces to the rim, every line the same
  length

### Requirement: Numbers may be dealt as their region's size

A deal that samples areas SHALL give each square the size of its region of a
random division in which no two regions of one size touch, none larger than
the domain's top; and a hide naming a set of squares SHALL try that whole set
before any square of it by itself.

#### Scenario: A region left with no number

- **WHEN** the `heaping` fixture deals twenty boards
- **THEN** each answer's groups hold their number of squares, and at least
  twice as many regions are left with no number as a hide square by square
  leaves

### Requirement: A strike on a board of numbers with no notes is no step

A technique SHALL be free to rule a number out of a square on a board that
keeps no notes where it states no words, and a hint SHALL show no step for
such a firing.

#### Scenario: A board hinted to its end

- **WHEN** a `heaping` board is hinted to its end
- **THEN** every step fills squares and says why

### Requirement: A selection may be whichever squares the player gathers

Where `play.select` is `any`, a drag SHALL add each open square it passes
over, Enter SHALL start and end a keyboard drag, Space SHALL add or take away
the cursor's square, and a value typed SHALL go into every selected square as
one move. On such a board with no notes the right button SHALL have no action
of its own.

#### Scenario: Three squares filled at once

- **WHEN** a drag passes over three open squares and `3` is typed
- **THEN** one move writes 3 in all three

### Requirement: Walls and a finished shade may be read off the numbers

Where `play.walls` states a wall between two squares, or `play.finished` a
finished square, the board SHALL draw them from the values as they stand.

#### Scenario: A region with all its squares

- **WHEN** a region of 2 has both its squares
- **THEN** it is walled from every neighbor and shaded

### Requirement: A search with no group assumes in the square with the fewest values

Where the search's board has no open group of cells, it SHALL assume in the
open cell with the fewest values left, the first such in reading order.

#### Scenario: A board reading order runs out on

- **WHEN** the `heaping` fixture's 7x9 board that the hand-written search
  proved, and assuming in reading order does not, is searched
- **THEN** the search proves one answer within its budget

### Requirement: A board may list every set the deal deals

Where `play.sets` names the kind `deal.everySet` deals, on an answer on the
edges with `alone`, the reference aid SHALL list each set once, by its higher
value and then its lower: outstanding, placed where one edge holding `alone`
has it at its squares, in conflict where two do. A set picked SHALL light
every square of every pair side by side holding it, until a button is pressed
on the board or the board is solved.

#### Scenario: A domino laid twice

- **WHEN** two dominoes of the `matching` fixture each cover a 0 and a 1
- **THEN** the panel shows 0–1 in conflict

#### Scenario: A press puts the light out

- **WHEN** 0–1 is picked in the panel and the board is then pressed
- **THEN** no square stays lit, and the press does what it would have done

### Requirement: A cell kind's numbers may be written bracketed

An `id:` `cells` segment with `bracketed` SHALL write each number in decimal,
10 and above between `[` and `]`, and SHALL refuse a bracketed number under 10
or past the kind's most.

#### Scenario: A two-digit number

- **WHEN** a board of the `matching` fixture holds an 11
- **THEN** its desc writes `[11]`, and `[9]` in its place is refused

### Requirement: A mark that is one piece over its two squares is ringed and lit whole

Where an edge painter `covers` both its squares (a domino), a hint's ring for
a value on an edge SHALL go round the two squares, and the win flash SHALL
light the piece's two halves together.

#### Scenario: A hint names a spot

- **WHEN** a hint step on the `matching` fixture decides a domino's spot
- **THEN** one ring goes round both its squares

### Requirement: The player may swap the two buttons of a board of buttons

`play.buttonOrder` SHALL offer a preference by its key and name, with its
two choices, under which each button does the other's click, and Enter and
Space with it. Neither button of such a board SHALL be one that rules out.
The compiler SHALL refuse it on a board of numbers.

#### Scenario: The buttons swapped

- **WHEN** the left button clicks an empty `leaning` square with the buttons
  swapped
- **THEN** it takes the rising line the right button places otherwise

### Requirement: The player may tie two squares side by side

`play.tie` SHALL name a mark on the edges and one value of it, on a board of
buttons with its answer on the squares. In notes mode a press SHALL tie or
let go the side of its square nearest it, a drag every side it passes that
held what the first held, and Enter a pinned square and then its neighbor.
A tie SHALL be drawn across its side, and Check & Save SHALL mark one the
answer's mark does not give the value.

#### Scenario: A tie the answer does not bear out

- **WHEN** a `leaning` board's player ties two squares whose diagonals the
  answer slants differently, and checks
- **THEN** that tie alone is marked, and clearing the mistakes lets it go

### Requirement: A hint places the ties its steps cite

A born game's hint SHALL start its ladder from the sides the player has tied.
A firing that ties a side SHALL be a step of its own, shown only where a later
step cites the tie and the player lacks it, just before the first that does,
or, once a square its sentence speaks of has since been filled, where the
walk found it.

#### Scenario: A tie asked for and then cited

- **WHEN** a hint is asked on the `leaning` board `4x4` `e11a1b13b13a3f`
- **THEN** its first step ties two squares, and its second cites that tie

#### Scenario: A tie the player has made

- **WHEN** the player ties those squares and asks again
- **THEN** no step asks for that tie

### Requirement: A hint's tie is drawn and pressed like the player's

A step that asks for a tie SHALL ring its side with the tie drawn inside, a
step SHALL draw each tie it cites in the outline's color, and the step's
gesture SHALL be a press on the side in notes mode.

#### Scenario: A cited tie

- **WHEN** a step's sentence cites a tie the player holds
- **THEN** that tie's bars are drawn in the outline's color

### Requirement: A mark on the edges starts with every meaning it names

A born board's mark on the edges that says what it is `of` SHALL hold, on
each edge, every value its notation names until a technique strikes one, so
that what the ladder rules out of a side is kept and read.

#### Scenario: A pair the ladder ties

- **WHEN** the `leaning` board `4x4` `f4a1c2211a221a111a` is solved at Normal
- **THEN** it is solved, by way of pairs known to slant alike

## MODIFIED Requirements

### Requirement: A born game may order a kind's hide by a formula

With a hidden kind's `by`, its clues SHALL take the places the shuffle gave
that kind in the order of the stated formula of `at`, the higher first,
those alike in a random order; the kinds stay mixed as the shuffle put them.
A `by` MAY state one formula a tier, each tier named, and the deal SHALL
then order by the formula of the tier of the board asked for.

#### Scenario: Larger givens go first

- **WHEN** `ordering` boards are dealt at Normal, its givens ranked by
  their numbers (`hide: { given: { by: "clue(given, at)" }, greater }`)
- **THEN** the givens they keep are smaller than the same deals hiding at
  random keep

#### Scenario: An order that is a tier's own

- **WHEN** `leaning` boards are dealt, its numbers ranked at Normal by
  whether they say where every line round their point goes, and all alike
  at Easy
- **THEN** a Normal board keeps fewer such numbers than the same deals
  hiding at random keep, and an Easy board is the one that hides at random

### Requirement: A born game's board may show highlights the player switches

`play.highlights` MAY list highlights, each a formula on the values of a
cell, placed or given, and each a boolean preference by its key and name,
on unless it says off. The first listed that
holds SHALL take the cell: the goal's wash or the mistake's on its surface,
or, `faded`, its piece drawn quieter, one in error keeping the error's
color. Neither the rules, the live errors nor the hint SHALL read one.

#### Scenario: Arrows leading off the board

- **WHEN** a `pointing` board has two arrows leading off its top edge, one
  of them through the other, and two side by side pointing at each other
- **THEN** the three leading off are washed in the goal's wash, and the two
  pointing at each other are washed in the mistake's wash only once the
  loop preference, off by default, is switched on

#### Scenario: Lines joined to the edge

- **WHEN** a `leaning` board has a line meeting the edge and one inside that
  joins nothing to it, and the fade preference is switched on
- **THEN** the first is drawn quieter and the second in the board's ink

### Requirement: A born game reads a letter older IDs write and writes none

A born game's description MAY name bare letters older game IDs write after
the size or after the tier; such a letter SHALL be read, change nothing, and
never be written. A letter after the size SHALL be read after the settings
written with the size.

#### Scenario: Upstream's Adjacent letter

- **WHEN** Adjacent's params `5adk` are read
- **THEN** they are those of `5dk`, written without the `a`

#### Scenario: Upstream's Rectangles letter after its expansion

- **WHEN** Rectangles' params `10x10e0.5adu` and `8x10e0.5a` are read
- **THEN** they are `10x10e0.5du` and `8x10e0.5de`, written without the `a`

### Requirement: A born count may follow the board's squares and bound its tiers

A number setting SHALL be refused past the board's squares where it says
`atMost: area`, and at them too where it says `under: area`; read,
where an ID leaves it out, as the squares divided by its `onePer`, rounded
down, or as the board's width where it says `absent: w`; and, in a full ID
naming a tier its `tiers` bound, refused below that tier's least, with the
sentence that the tier has no such puzzle. Where it says `fraction`, a `.`
and the digits after the number SHALL be read and dropped.

#### Scenario: A count written as a decimal

- **WHEN** Map's params `10x10n5.5de` are read
- **THEN** the board has 5 regions, and the params are written `10x10n5de`

#### Scenario: A map of more regions than squares is refused

- **WHEN** the `mapping` params `2x2n5` are checked
- **THEN** they are refused: regions must be at most the number of squares

#### Scenario: A count left out is one in eight squares

- **WHEN** the `mapping` params `8x8` are read
- **THEN** the board has 8 regions

#### Scenario: A Normal map of too few regions is refused

- **WHEN** a full ID asks for a `mapping` board `5x5n8dn`, or `3x3n9dn`
- **THEN** it is refused as no such Normal puzzle, while `5x5n9dn`, and
  `5x5n8` in a brief ID, are accepted

#### Scenario: Palisade's region size

- **WHEN** Palisade's params `7x9` and `4x4n16` are read
- **THEN** the first has regions of 7, and the second is refused as the
  board's own squares


### Requirement: A born game's ID may close and hide numbers and name values by letters

`numbers` SHALL write `hidden`'s character for a clue not shown and, where
`closed`, a comma after each. A run-letter stream SHALL write a cell kind's
values by codes, runs of empty cells `a` to `z` between them, and with
`lastRun: false` the last run dropped but for its whole runs of 26; such a
stream comes last and ends with the desc, so a character no code begins
SHALL be refused as itself wherever it stands.

#### Scenario: An upstream Boats ID

- **WHEN** `6x6f3deS,3,2,1:2,2,1,1,0,4,1,-,3,1,-,1,WaWWgTLqWaW` is opened
- **THEN** its desc is written back the same

#### Scenario: A stray character in a Palisade ID

- **WHEN** `5x5n5:a1b?` is opened
- **THEN** it is refused as having `?` where it can't have one, not as too
  long
