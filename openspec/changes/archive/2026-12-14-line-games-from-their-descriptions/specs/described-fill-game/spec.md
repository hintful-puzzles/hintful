## ADDED Requirements

### Requirement: A born game's line is drawn square to square

Where a fill game's answer is a line on the edges between squares' centers,
a drag from a square through its neighbors SHALL draw the line along the
way and SHALL take back what it retraces, the keyboard SHALL draw the same
path, and a press near an edge SHALL still set that edge alone. Each flip
of `line-games-from-their-descriptions` refines this with what its game
adds.

#### Scenario: A drag draws a line through three squares

- **WHEN** a drag starts in a square and passes through two more, each a
  neighbor of the last
- **THEN** the two edges between them hold the line, in one move that one
  undo takes back

### Requirement: A born game reads what its lines settle

Where a born game's answer is lines on edges and a square can have at most so
many, an open edge at a square holding them, or at one the player marked to
hold none, SHALL read as no line to the live errors, the deal, the search and
the hint, and no hint step SHALL ask the player to cross it out. A line
leaving the board SHALL count as one of its square's.

#### Scenario: A loop closed short of a number

- **WHEN** the player's lines close a loop that leaves a numbered square off
  it
- **THEN** the number shows as broken, with no cross drawn by the player

#### Scenario: A step over a full square

- **WHEN** a hint step's lines give a square all the lines it takes
- **THEN** the step asks for no cross on that square's other edges

#### Scenario: A square marked to hold no line

- **WHEN** the player marks a square to hold none
- **THEN** its open edges read as no line

### Requirement: A born game reads a complete piece of line as the answer

Where the answer is one piece of line, a loop or a path, every open edge SHALL
read as no line once a piece is complete, every square in it holding all it
takes. Where lines leave the board, only a piece that does so SHALL be
complete, a loop being no answer there.

#### Scenario: A loop on a board whose path leaves it

- **WHEN** the player's lines close a loop on a board whose path leaves the
  board
- **THEN** the open edges are still read as open, and the path's two ways in
  are not shown broken for it

#### Scenario: A path finished short of a clue

- **WHEN** the player's lines join a path's two ways off the board and leave a
  clue unmet
- **THEN** the clue shows as broken, with no cross drawn by the player

### Requirement: A born game refuses what its lines rule out

Where a born game states what a square's lines are, no press SHALL lay a line
at a square that can have no more, and none SHALL mark as holding none a
square a line runs to or leaves the board by. A cross on an edge SHALL still
be the player's to lay or take off.

#### Scenario: A third line

- **WHEN** a square holds its two lines and a third edge of it is pressed for
  a line
- **THEN** no move is made

### Requirement: A born board of marked squares has two drags

Where a born game's squares are marked beside its lines, a left drag from a
square holding a line SHALL draw a line across each edge it crosses, and any
other drag SHALL mark the squares along the row or column it keeps to that
held what the first held. A click SHALL act on its release.

#### Scenario: Squares marked along a row

- **WHEN** a drag starts on a square with no line and runs along its row
- **THEN** every square it spans that held what the first held takes the mark
  the first takes, in one move

### Requirement: A born drawn hint step draws what the rules carry on

A born game whose lines are drawn SHALL be able to name rules that carry a
line on. A hint step SHALL then also draw every line such a rule opens because
of what the step sets, to the end of the run, in one step, and SHALL say so. A
line a rule offered before the step SHALL stay a step of its own.

#### Scenario: A line carried on

- **WHEN** a step's edges leave a named rule a line to draw, and that line
  leaves it another
- **THEN** the step draws them all, and its sentence says the line goes on

#### Scenario: A line already on the board

- **WHEN** a named rule already offers a line before the step
- **THEN** an unrelated step does not draw it

### Requirement: A born drawn square's lines may come from its clues

A born game of lines on edges SHALL be able to state how many lines each
square takes as a formula of the clues, and how many of them leave the board
there. No drag, click or key SHALL give a
square more, and an open edge at a square holding its own number of lines
SHALL read as no line.

#### Scenario: A square that takes none

- **WHEN** a square's clues leave it no line to take
- **THEN** a drag stops short of it, and its edges read as no line

### Requirement: A born drawn board may draw walls

A born game whose lines are drawn SHALL be able to draw a wall as a bar along
an edge, read off the clues or the lines, in a color that reads as structure
and not as a line, and SHALL draw no wall round the board's rim. A text copy
of the board SHALL write a wall as `#`, apart from a cross.

#### Scenario: A wall between two squares

- **WHEN** the description says a wall lies across an edge
- **THEN** a bar is drawn there, and the board's rim has none

### Requirement: A born game's answer may be one loop sampled at random

A born game whose answer is one loop on a grid's edges SHALL be able to
sample it at random, and SHALL be able to lean the growth toward the squares
where a named clue would hold, at any one or several of its values.

#### Scenario: A sampled loop

- **WHEN** a board is dealt from a loop sample
- **THEN** its answer is one closed loop through the squares, and every other
  edge holds no line

### Requirement: A born game's answer may number one path

A fill game SHALL be able to deal as its answer one path through every square,
each square holding its number along it from 1, the path's steps the neighbors
its description states, and SHALL hide the numbers as far as the board stays
at its tier.

#### Scenario: A board of more than 35 squares

- **WHEN** such a board is dealt and then solved by its Solve
- **THEN** every square holds its number, past one digit

### Requirement: A born game's clue may be a stone

A born game SHALL be able to draw a clue on a square as a disc, dark or light
by what the description says each of its values is, and SHALL ring it in the
mistake's color where the player's lines break it. A text copy of the board
SHALL write it as `B` or `W`.

#### Scenario: A line through a stone that wants none

- **WHEN** the player's lines break what a stone says
- **THEN** the stone is ringed in the mistake's color

### Requirement: A born drawn loop is lit round when won

Where a born game's answer is one drawn loop, the win flash SHALL run round
the loop, lighting each square's lines in turn and no square's ground.

#### Scenario: A finished loop

- **WHEN** the move that closes the answer's loop is made
- **THEN** a highlight runs round the loop's lines

### Requirement: A born drawn board may offer a lattice look

A born game whose lines are drawn SHALL be able to offer the player a
preference between squares inside a grid and their middles as dots joined by
grid lines, under the preference key and words its description gives.

#### Scenario: The preference set to dots

- **WHEN** the player chooses the dots
- **THEN** each square is drawn as a dot, with no line round it

### Requirement: A born drawn board counts a number done where its lines meet it

Where a born game's lines are drawn and it counts its numbers as done or
left, a number SHALL be done once the drawn lines satisfy it, an unmarked
edge read as no line, as the answer check reads it.

#### Scenario: A board solved without a cross

- **WHEN** the answer's lines are drawn and no edge is crossed
- **THEN** no number is counted as left

### Requirement: A described hint's plan is measured in steps

A described game's hint SHALL count toward its plan's length only a firing
that gives a step. A firing that asks for nothing, whose every mark the board
already shows, SHALL NOT shorten the plan.

#### Scenario: A board that settles only what it shows

- **WHEN** many firings in a row would cross edges a drawn board already reads
  as no line
- **THEN** the hint still reaches the next step it can ask for

### Requirement: A born game's ID naming no tier may read as a stated one

A born game SHALL be able to state the tier a params string naming none is
read as, where that is not its default board's tier.

#### Scenario: An old ID with a size alone

- **WHEN** a params string naming no tier is read
- **THEN** its tier is the stated one, and the default board keeps its own

### Requirement: A born hint outlines an edge with no line thinly

Where a born game's hint step reasons from an edge that holds no line, and its
outline names the edge, the board SHALL draw a thin line along it in the
outline's color.

#### Scenario: Two edges tried

- **WHEN** a step says lines on both outlined edges would break the board
- **THEN** each of those edges shows a thin line in the outline's color

### Requirement: A born hint follows a line through numbers

Where a born game's lines run through numbers, a hint's plan SHALL prefer a
next step on the line of a number its last step read or drew.

#### Scenario: A plan stays with one line

- **WHEN** a step draws a line reaching the 3, and another step on the 3's
  line and one elsewhere are both open
- **THEN** the step on the 3's line comes first

### Requirement: A born choice may offer a size at no tier

A born game's choice setting SHALL be able to name sizes at which no board of
a tier is dealt for that choice, and a deal asked for one SHALL be refused,
naming the size, the choice and the tier. A board arriving with its desc SHALL
still open.

#### Scenario: A size too small for a tier

- **WHEN** a board is dealt at a size the choice names for the tier
- **THEN** it is refused

### Requirement: A born square may be dealt its sides

Where a born game's answer is lines on edges and a clue at a square fixes its
sides, each of those sides SHALL hold its value from the start, no press SHALL
change one, and the square SHALL be drawn lifted.

#### Scenario: A press on a given side

- **WHEN** a player presses a side of a square dealt its sides
- **THEN** no move is made

### Requirement: A born line's number may mark where the line leaves

A born game's ID SHALL be able to sign a row's or column's number to say that
the line leaves the board at one end of it, and the square there SHALL count
that way out as one of its lines.

#### Scenario: A signed column

- **WHEN** a column's number is signed
- **THEN** the column's end square takes one line fewer along its edges

### Requirement: A born board of lines draws its exits and its track

Where a born game's ID marks where lines leave the board, the board SHALL
letter each way out beside the grid, the rows' before the columns', and SHALL
draw each row's and column's number across the grid from its axis's ways out.
A game SHALL be able to draw its lines as railway track, a square's two sides
making one straight or curved piece and a single side two short ends.

#### Scenario: A way out at the left and one at the bottom

- **WHEN** a board has a way out on a row's left and on a column's bottom
- **THEN** they are lettered A and B, the columns' numbers are above the grid
  and the rows' to its right

### Requirement: A born line's win runs along it

Where a born game's lines make one piece, the win highlight SHALL travel along
them, from the first way out where the board has one.

#### Scenario: A track between two ways out

- **WHEN** the track from A to B is completed
- **THEN** the highlight starts at A's square

### Requirement: A born game's lines may run one way

A born game whose lines are drawn SHALL be able to say that each line runs one
way. A drag SHALL lay each line the way it passes, a square SHALL take one
line in and one out, no run of lines SHALL close on itself, and a click SHALL
turn a line round and then take it off. Each line SHALL be drawn as an arrow
pointing the way it runs, a run's first square ringed, and a line the answer
runs the other way SHALL be a mistake.

#### Scenario: A line drawn backwards

- **WHEN** the answer runs from one square to the next and the player drags
  from the second to the first
- **THEN** the arrow points back and Check & Save flags the edge

### Requirement: A born board may spell a clue from its letters

A born game SHALL be able to declare a clue no game ID writes: every trail of
squares side by side whose letters spell a common word of a listed length,
read off a board's letters as it loads.

#### Scenario: A word readable both ways

- **WHEN** a row of letters spells a word forwards and another backwards
- **THEN** the board holds both trails, one each way

### Requirement: A born board may be dealt as words laid as trails

A born game SHALL be able to deal its board as common words laid as trails
on the grid, the squares no word covers dark, each line of the answer running
the way its word reads, and to write such a board's game ID as the words'
lengths and the squares' letters.

#### Scenario: A board of three words

- **WHEN** a board of three words is dealt
- **THEN** its game ID lists three lengths that add up to the letters it holds

### Requirement: A born board may offer a dictionary of the words it spells

A born game whose lines are drawn SHALL be able to offer a reference aid
listing every common word of each length its answer has, each marked drawn
where a piece of line runs it whole and the way it reads, still fitting where
the player's lines and crosses allow a trail spelling it, and ruled out
otherwise. Picking a word SHALL light the squares of the trails that spell it
and still fit, until a press on the board.

#### Scenario: A word no trail spells

- **WHEN** a listed length has a word that no trail of the letters spells
- **THEN** the dictionary lists it as ruled out

#### Scenario: A trail cut by a cross

- **WHEN** the player crosses out an edge on a word's only trail
- **THEN** the dictionary marks the word ruled out

### Requirement: A born board's drawn lines may fill boxes beneath it

A born game whose lines are drawn SHALL be able to show, beneath the board, a
box for each letter of the words its clue lists, as many of each length as the
answer has, ascending. A piece of line that runs one of the board's words,
whole and the way it reads, SHALL take the first free boxes of its length,
pieces taken in reading order, and SHALL wear their color on its lines and its
letters.

#### Scenario: A word drawn backwards

- **WHEN** the player draws a word's lines from its last letter to its first
- **THEN** no box is filled by it

#### Scenario: A word inside a longer line

- **WHEN** a drawn line runs a word and goes on past its last letter
- **THEN** no box is filled by it

### Requirement: A born hint may name the words a set spells

A born game whose board spells a clue from its letters SHALL be able to state
a hint's term as a set of those records. The step's sentence SHALL be able to
say their words, each once and in order, or count them, and the step SHALL
name every one as a reference item, counted or said.

#### Scenario: More words than a sentence holds

- **WHEN** five words still fit through a letter and naming them would run the
  sentence past its length
- **THEN** the sentence counts them and the dictionary marks all five

### Requirement: A born board of spelled letters draws its letterless squares dark

A born game whose board spells a clue from its letters SHALL draw each square
with no letter dark.

#### Scenario: A square no word covers

- **WHEN** a board is dealt whose words leave squares uncovered
- **THEN** those squares are drawn dark and every other square is not

### Requirement: A born board may join hubs

A born game may declare its board as hubs: each square with a number a disc
with a dot toward each of the eight squares it may join, and no dot toward a
square without one. A press on a dot, or a drag from a hub toward the next,
SHALL draw or mark that edge. No line SHALL be drawn across a line or past a
hub's number, and an edge a line crosses SHALL read as unused without a mark
being stored on it. A hint step SHALL name an edge a spoke.

#### Scenario: A line across a line

- **WHEN** a diagonal line is drawn and the player presses the dot of the
  diagonal that crosses it
- **THEN** nothing changes, the crossed diagonal's dots already showing as
  unused

#### Scenario: The crossing line is taken off

- **WHEN** the player takes the drawn diagonal off again
- **THEN** the other diagonal is open, with no mark left on it

### Requirement: A born answer may be thinned from a full one

Where a born game on a king's space deals by thinning, the deal SHALL take
lines off a full answer in a random order, keeping a line at every square and
keeping each removal only while the board has that one answer at the tier.

#### Scenario: A thinned deal

- **WHEN** a board is dealt at a tier
- **THEN** every square has a number above 0, the tier finishes the board and
  the tier below does not

### Requirement: A born game's ID may mark a square

Where a born game's ID writes a number for every square and a character in
place of one, the character SHALL give that square the clue it stands for, and
writing the board's ID SHALL write it back.

#### Scenario: A blocked square in an ID

- **WHEN** a game ID holds the mark at a square
- **THEN** the board has that clue there, and writing the board's ID back
  gives the same text

### Requirement: A born board may join islands with counted lines

A born game may declare its board as spans: each square with a number an
island, and between two islands in a row or column, a square at least between
them, one line whose edges hold one count. The count drawn SHALL be read as the
fewest lines the span may hold, and a limit the player sets as the most: the
ladder goes on from both, and a count short of the answer is no mistake. A line
drawn across a span, and an island marked done, SHALL hold that span's lines at
what they are.

#### Scenario: A count short of the answer

- **WHEN** a span holds one line where the answer draws two, and the board is
  checked
- **THEN** nothing is marked wrong, and the ladder may still draw the second

#### Scenario: A limit under the answer

- **WHEN** a span is limited to fewer lines than the answer draws there
- **THEN** the check marks it wrong

#### Scenario: An island marked done too soon

- **WHEN** an island is marked done with fewer lines than its number
- **THEN** the check marks the island wrong, and clearing mistakes takes the
  mark off

### Requirement: A born board of spans is played by its lines

A board of spans SHALL draw a line when the player drags from an island toward
the next one, one more each drag and none past the limit, and SHALL lower the
limit with the right button, down to none and then lifted. A click on an
island SHALL mark it done. The keyboard SHALL walk the islands, jump to one by
its number, and draw, limit and mark without a pointer.

#### Scenario: A drag past the limit

- **WHEN** a player drags along a line that holds its limit
- **THEN** the line is taken off

#### Scenario: A drag the board changes under

- **WHEN** an undo lands while a line is being dragged
- **THEN** letting go draws nothing

### Requirement: A born answer may be grown with its islands

Where a born board of spans is dealt, the deal SHALL grow the islands and the
lines joining them together, with no two islands side by side and one along
every edge of the grid, and SHALL keep only a board that the tier finishes and
the tier below does not.

#### Scenario: A deal without loops

- **WHEN** the variation that forbids loops is on
- **THEN** the lines of the board dealt close no loop

### Requirement: A born board of spans hints by its lines

A step of the hint of a board of spans SHALL ask for the lines a firing forces
to be drawn and the limits it forces to be set, ring those lines, outline the
islands and bridges it reasons from, and stay shown while the player makes it a
drag at a time. A line SHALL be drawn and marked whole: an edge written for a
line writes the line, and a wrong line is one mistake.

#### Scenario: One drag of two

- **WHEN** a step asks for two lines between two islands and the player drags
  one
- **THEN** the step stays, asking for the rest

### Requirement: A description may say which boards are never dealt at a tier

A fill game's `deal.unreached` SHALL name boards, by the sizes, the deal's
number settings and flags and a variation on or off, that no deal finds at the tiers it
lists, and a full ID asking one SHALL be refused at once as having no such
tier. An ID that carries its own board SHALL NOT be refused for it.

#### Scenario: Three islands above Easy

- **WHEN** a board of three islands is asked at a tier above Easy
- **THEN** the params are refused, saying no puzzle of 3 islands is that tier


### Requirement: A born board may link its squares into numbered chains

Where a fill game's answer is each square's link along its arrow, the board
SHALL number each chain from a given number on it and letter one with none,
link a number to the next itself, take its links by drag and keyboard, and
hint a link at a time, carrying on from either end of its latest links.

#### Scenario: A hint follows a chain

- **WHEN** a hint step has linked two squares and a link from either of them is
  forced
- **THEN** the next step takes such a link before one elsewhere on the board

### Requirement: A born square may draw its own arrow

A fill game SHALL be able to deal a direction to every square and write it in
its ID beside the square's number, or alone where the square shows none.

#### Scenario: An arrow with no number

- **WHEN** a board is written as a game ID
- **THEN** each square without a given number is one letter, its direction

### Requirement: A born board's outline may be shaped by a setting

`space.grid.outline` SHALL name the one-valued clue kind that every square of
the stored grid off the board holds, and the board's shape: `square`,
`sheared`, `hexagonal` (stored as wide as its middle row, two corners
trimmed), or the one a setting's choice gives. A variation it names as its
`rim` SHALL ring the store with a square more on every side, off the board. A
board SHALL turn on its side where its outline is a `square`, and have no
turned form where it is not.

#### Scenario: A framed board

- **WHEN** the `winding` fixture deals a Framed board
- **THEN** its store is two wider and two taller, and the ring is off the board

### Requirement: A born board deals and writes the squares off it

A deal SHALL deal the off kind on the squares off the board alone, with no
other clue on them, and lay a sampled path through the rest. The desc SHALL
write the off kind only where `id` names it, as runs of 1 to 26 squares,
`A` to `Z`.

#### Scenario: A hexagonal board's walls in its ID

- **WHEN** the `winding` fixture deals a hexagonal 5x5 board
- **THEN** its ID writes the trimmed corners as capital letters, and reads
  back to the same board

### Requirement: A born game may read a size off its clues

A size with an `of` formula SHALL be read from the board's clues as the board
is built and before it is dealt, and SHALL be no setting's to give.

#### Scenario: The last number of a shaped board

- **WHEN** a board has squares off it
- **THEN** its path's last number is the count of the squares left

### Requirement: A born game may write several settings as one code

A description SHALL be able to state a setting written as a letter and a code,
each code naming a value of each of the same settings, which then take no
letter of their own, and the code an ID without the letter is read as. Each
setting it names SHALL give a size or a variation, so a brief ID writes it,
and SHALL keep its own Custom field. A menu board MAY end in the code.

#### Scenario: A shape, a ruleset and a variation in one letter

- **WHEN** the `winding` fixture's `5x5mF` is read
- **THEN** it is a rectangle with corners for neighbors and a rim

### Requirement: A born game's settings may leave only some of each other

A choice, and a variation's flag, SHALL be able to state the tiers it takes
and what it leaves of other settings, which the Custom dialog, the refusal of
a full ID and the help read. Params naming no tier SHALL be read as the usual
tier, or where their settings do not take it, the next they do.

#### Scenario: A variation with no Easy

- **WHEN** params put on a variation that takes no Easy, and name no tier
- **THEN** they are read as Normal

### Requirement: A born game refuses a size its outline has not

A board of a `hexagonal` outline SHALL be refused where its height is even, or
its width not more than half of it.

#### Scenario: An even height

- **WHEN** params name a large hexagon four squares high
- **THEN** they are refused: "Height must be an odd number."

### Requirement: A born game's clues may be moved onto other squares

Under `deal.move`'s variation or ruleset, the deal SHALL move each clue of
kind `from` that the hide does not keep onto a square `onto` names, as a clue
of kind `to`, no two to one square and as many as can go, matched at random,
and SHALL hide none. A board no matching tried finishes at its tier SHALL be
dealt again from another answer. A stream's `rim` kind SHALL be written as a
number on its square of the outline's rim, and a number read there SHALL be
that kind's.

#### Scenario: A framed board of the `winding` fixture

- **WHEN** a framed 4x4 board is dealt
- **THEN** every number is on its square or on an arrow of the rim along a
  line through its square, and the ID writes an arrow's number where the
  rim's wall was

### Requirement: A born game numbered along one path is drawn from its description

A board that states `play.sequence` SHALL draw an arrow from each number to the
next where the deal's tour may step there, strike both where it may not, and
write a number held on two squares in red. A square off the outline SHALL be
left undrawn, a sheared or hexagonal outline's squares SHALL be drawn as
hexagons, and a number `deal.move` put on the rim SHALL be an arrow pointing
along its line, red where its number is placed off it.

#### Scenario: Two consecutive numbers placed apart

- **WHEN** the 4x4 `winding` board `1o` has a 2 placed two squares from its 1
- **THEN** both are struck and no arrow joins them

### Requirement: A born path's grid lines lie on the board

Every square's grid line SHALL lie on the board at any tile size.

#### Scenario: An odd tile

- **WHEN** a numbered board is drawn at an odd tile size
- **THEN** its squares' outlines reach the board's edges and no farther

### Requirement: A born game numbered along one path is played from its description

On a board that states `play.sequence`, a press on a placed number SHALL
select it, and a press on an empty square beside it SHALL then place the next
number, the one before where only that side is open. A number SHALL also be
typed into the cursor's square, a digit at a time, and a rim arrow's number
SHALL be dragged onto a square of its line.

#### Scenario: A number placed beside the one selected

- **WHEN** on the 4x4 `winding` board `1o` the 1 is pressed and then a square
  beside it
- **THEN** that square holds 2, and 3 is offered

#### Scenario: A rim arrow dragged

- **WHEN** an arrow is pressed and the pointer let go level with a square
  along its line, on or off the line
- **THEN** that square holds the arrow's number

### Requirement: A born game numbered along one path has the secondary button and two preferences

The secondary button SHALL go round the two numbers a square can take where it
has two, and clear it otherwise. The preferences `numpad` and
`auto-advance-runs` SHALL move the cursor by the number pad and carry the
selection past a run already placed.

#### Scenario: A square with two numbers

- **WHEN** the secondary button is pressed three times on an empty square
  beside a number that has neither neighbor placed
- **THEN** it holds the lower, then the higher, then nothing

### Requirement: A born game numbered along one path keeps the player's lines

A drag between empty squares the path may step between SHALL draw a line, and
the same drag again SHALL take it away. No line SHALL join two numbered
squares or give a square a third side of the path, a line out of a numbered
square SHALL number the squares it forces, and the open end of a line that
leads to a number SHALL show the two numbers it can take.

#### Scenario: A line out of a number

- **WHEN** lines run through three empty squares and one of them is joined to
  the 1
- **THEN** they are numbered 2, 3 and 4, and the lines are gone

### Requirement: A born game numbered along one path has a hint planner

A board that states `play.sequence` SHALL hint it with a planner over the
techniques `readings` and `places` name, each step placing one number, or a
whole run along its only route, from the numbers, walls and arrows on the
board alone. A technique of the planner's SHALL be of no lower tier than its
reading's or its placer's, and a plan SHALL take no technique above the first
its order offers. The description SHALL word every step the planner speaks,
and SHALL be refused where one is unworded.

#### Scenario: A whole run placed by hand

- **WHEN** a step shows a run's one route and the player places one of its
  numbers
- **THEN** the step stays, asking for the rest

### Requirement: A born game's flags may set what a deal keeps and mirrors

A hide's formulas SHALL read the deal's flags by id, on as 1. A flag MAY give a
symmetry, which its deals hold while it is on, a kept clue's mirror squares
then keeping theirs too.

#### Scenario: The ends kept under a symmetry

- **WHEN** the `winding` fixture deals a board with its ends kept and its clues
  symmetrical
- **THEN** 1 and the last number are given, and the givens turned half round are
  the givens

### Requirement: A born game's board may be a tiling its params choose

Where `space.tiling` names a size choice, a board SHALL be the grid of the
tiling its choice names, at the params' width and height in that tiling's
repeating units, with its clues read at faces or dots and its answer on the
grid's own edges. Its game ID SHALL write the grid's description before the
clues, `<grid>_<clues>`, and the clues alone for a tiling with none; a
description the tiling does not take, or one whose patch has no face, SHALL be
refused.

#### Scenario: A patch of an aperiodic tiling

- **WHEN** an ID of the `tessellating` fixture's Penrose boards is opened
- **THEN** the same patch is built from its description, and the clues are read
  on its faces

### Requirement: A born game's deal on a tiling draws its patch

A deal on a tiling SHALL draw the patch of the tiling and deal its board on
that patch's grid, a sampled loop grown round the grid's faces. An aperiodic
patch far under its size SHALL be drawn again, the largest drawn being taken
where none reaches it, and one whose boards run out SHALL be replaced by
another patch before the deal gives up.

#### Scenario: A patch that cannot carry the board

- **WHEN** an aperiodic patch yields no board in its bound
- **THEN** another patch is drawn and dealt on

### Requirement: A born game draws a board on a tiling from its grid

A board on a tiling SHALL be drawn from its grid's geometry alone: each edge
as a line, a faint one ruled out or one still open, each dot, and each face's
number at its middle, red where broken there and faded once it is met. A won
board SHALL run the highlight round its loop. The status line SHALL count the
numbers not yet met.

#### Scenario: A number met

- **WHEN** every edge of a face is settled and its number holds
- **THEN** the number is faded and no longer counted

### Requirement: A born game on a tiling lets ruled-out edges be hidden

Where `play.ruledOut` names a preference, on by default, turning it off SHALL
leave the ruled-out edges of a board on a tiling undrawn. A cross over one the
mistake check flags SHALL still be drawn.

#### Scenario: Ruled-out edges hidden

- **WHEN** the preference is off and an edge the loop needs is ruled out and
  checked
- **THEN** no ruled-out edge is drawn, and that edge has a red cross

### Requirement: A born game prints a tiling only where it is the square one

A board on a square tiling SHALL print as a boxed grid, and a board on any
other tiling SHALL offer no text copy.

#### Scenario: A Penrose patch

- **WHEN** a Penrose board is asked for its text
- **THEN** it offers none

### Requirement: A board on a tiling is pointed at and walked by its edges

A press SHALL take the nearest edge, the left drawing and the right ruling
out, and a drag SHALL paint along edges near their middle. Arrows SHALL walk
the dots, marking the edge walked, and Shift+arrow aim without walking.
Resting on a drawn line SHALL light every line joined to it.

#### Scenario: A line under the pointer

- **WHEN** the pointer rests on one of two drawn edges sharing a dot
- **THEN** both are haloed

### Requirement: A tiling's declared aids act with the press

Where `play.autoFollow` is declared and turned on, a pressed edge's new value
SHALL carry along every edge it forces the way of. Where `play.autoRuleOut`
is declared and on, a drawn line SHALL rule out the open edges it settles by
counting. Both SHALL be in the press's move, and a hint step SHALL NOT judge
the player on them.

#### Scenario: A corner

- **WHEN** one edge at a corner of two is drawn with the follow on
- **THEN** one move draws both

### Requirement: A born board on a tiling takes notes of corners and pairs

Where `play.noted` names the mark on a tiling's angles or the relation over
its edges, notes mode SHALL write a corner note by a tap or Enter and a pair
note by a drag between two edges or by Space on one and then another, and
draw each. The ladder SHALL read a board's notes, Check & Save SHALL mark a
note the answer does not bear out, and Solve SHALL remove them all.

#### Scenario: A corner note settles the other edge

- **WHEN** a corner is noted as holding at least one line and one of its
  edges is ruled out
- **THEN** the ladder draws the other

### Requirement: A born board on a tiling hints by placing the notes a line rests on

Where `play.reasoning` names the technique that reasons in each way, a hint on
a tiling SHALL place each corner or pair note a line's deduction rests on
before the step that draws the line, and SHALL outline what a step cites. Each
step SHALL be playable by the pointer and the keypad's notes mode, and the
compiler SHALL refuse a role whose technique says none of its terms, or a
planner step the description leaves unworded.

#### Scenario: A note leads to the line that cites it

- **WHEN** a line follows from a corner's count the player has not noted
- **THEN** a step places the corner's note, and the line's step, continuing
  it, outlines that note

#### Scenario: A role with no words

- **WHEN** a description names a chain role and words no step for a chain
- **THEN** it does not compile

### Requirement: A born game's menu may end in a More... group

`play.more` SHALL list boards, each stated as a `variants` board is, that the
preset menu offers in a "More..." submenu after the rest.

#### Scenario: A rarer tiling

- **WHEN** the `tessellating` fixture's preset menu is read
- **THEN** its last entry is "More...", holding the board `play.more` names

### Requirement: A born size choice may bound its width alone

A size choice's `bounds` naming `width` SHALL hold the width apart from the
height, for a tiling whose two sides are not alike.

#### Scenario: A narrow board

- **WHEN** params narrower than their choice's `width` bound are validated
- **THEN** they are refused by name of the choice, and the same sides swapped
  are accepted

### Requirement: A born deal on a tiling hides clues at the tier asked for

A deal on a tiling SHALL hide clues from a board at the asked tier alone. On a
patch with a bound of boards, a draw the tier does not finish with every clue
SHALL NOT count against that bound, its own run of such draws being bounded.

#### Scenario: A small aperiodic patch

- **WHEN** the `tessellating` fixture deals a small Penrose board at Hard or
  at Normal
- **THEN** a board of that tier is dealt, where one is dealt at all

### Requirement: A born board may be one of pieces the player turns

A born board with `play.turns` SHALL hold wires on each square that the
player turns a quarter at a time and locks, on a grid that may wrap, with
walls and the way each piece is dealt turned written in its game ID. The
board SHALL count as solved by the way its squares are turned.

#### Scenario: A board turned into its answer with nothing recorded

- **WHEN** the last piece is turned so that the wires join every square
- **THEN** the board is solved, though no side is noted and no square locked

### Requirement: A born board of turned pieces judges what the player records

On a born board with `play.turns` the player's side notes SHALL be the
answer's values, and the rules SHALL read a locked square's sides before a
note, and a note before a wall. Solve and Reveal SHALL turn and lock squares,
and the mistake check SHALL flag a locked square turned against the answer
and a note it does not bear out.

#### Scenario: A lock that disagrees with a note

- **WHEN** a square is locked with no wire toward a side noted as wired
- **THEN** the rules read that side as holding no wire

### Requirement: A born board of turned pieces is dealt from a rewired tree

A born board whose `deal.sample` is `turned` SHALL grow a tree of wire
through every square and rewire it where the ladder stalls, until the ladder
settles every side with no walls to go by; then turn each piece at random,
leaving no loop, and wall a share of the sides left unwired.

#### Scenario: An Easy board finished from its walls

- **WHEN** an Easy board is dealt, with any share of walls
- **THEN** the ladder finishes it from its walls and pieces alone, and the
  board as dealt is not yet solved

### Requirement: A born board of turned pieces has a searched tier

At a search tier the deal of `turned` SHALL stop rewiring at a network the
sample's `quick` techniques do not settle and a search over them proves has
one answer, and SHALL keep only a board the whole ladder stops short of.

#### Scenario: An Unreasonable board

- **WHEN** an Unreasonable board is dealt
- **THEN** the ladder does not finish it and a search finds one answer

### Requirement: A born board of turned pieces draws its wires as turned

A born board with `play.turns` SHALL draw each square's wires as it is turned,
lit where they are joined to the source, with the dead ends, the source, the
locked squares, the side notes and the walls, and SHALL spin a square as it is
turned.

#### Scenario: A solved board

- **WHEN** the last turn solves the board
- **THEN** every wire is lit and a flash spreads from the source along them

### Requirement: A born board of turned pieces shows what breaks a rule

A wire of a born board with `play.turns` SHALL show in the error color where a
broken rule is at its side, and where it is part of a loop `play.turns.loops`
names, the player able to switch off a loop through squares not yet locked.

#### Scenario: A loop through squares not locked

- **WHEN** squares turned but not locked close a loop round a wrapping grid
- **THEN** its wires show in the error color, and switching the preference
  off leaves them as they were

### Requirement: A born board of turned pieces is turned, noted and locked

On a born board with `play.turns` a primary press SHALL turn a square
anticlockwise and a secondary one clockwise, and in notes mode a press by a
side SHALL note it and one in a square's middle SHALL lock the square. The
keyboard SHALL reach each of these.

#### Scenario: A press in notes mode

- **WHEN** a primary press lands by a square's side in notes mode
- **THEN** a wire is noted across that side and the square does not turn

### Requirement: A born board of turned pieces has a view of its own

A born board with `play.turns` SHALL let the player move where its wires are
lit from and turn every unlocked square at random, and SHALL scroll a board
that wraps with some side open where its edges meet. The view SHALL be kept in a
  save.

#### Scenario: A drag in the margin

- **WHEN** a drag begins in the margin of a wrapping grid
- **THEN** the grid scrolls by whole squares, following the pointer

### Requirement: A born board of turned pieces hints why a square turns

The hint of a born board with `play.turns` SHALL walk the description's ladder
from the player's locks, notes and walls, a step placing a side note or
turning a square and locking it, its words saying why every other way is ruled
out by the idea `play.turns.reasons` gives the technique.

#### Scenario: A square that has to turn

- **WHEN** the one way a square can lie is not the way it is turned
- **THEN** one step turns it and the next, of the same journey, locks it

### Requirement: A born game's deal may hide from the asked tier

A deal that hides clues SHALL be able to state that it hides from any draw
the asked tier finishes with every clue, where by default it waits for one the
lowest tier finishes.

#### Scenario: A puzzle whose full boards the lowest tier does not finish

- **WHEN** such a deal asks a tier above the lowest and the lowest finishes no
  full board drawn
- **THEN** no draw the asked tier finishes is thrown away

## MODIFIED Requirements

### Requirement: The search beneath the ladder stops where a rule already breaks

The search that proves a board of the search tier one answer SHALL count a
position where the ladder stops as a dead end where a rule its description
states is already broken on it, as the live errors read it, so a group past
its size or a wall inside one ends the branch at once. A board of linked chains
is not asked, the check costing more than the positions it saves.

#### Scenario: An Unreasonable board of the hand-written Palisade

- **WHEN** the Palisade board `8x10n8du:c1a23b2a11d2232b1b1f1b1h2d12d2e0b0h3`
  is opened
- **THEN** it opens as Unreasonable, its one answer proved within the
  search's 2,000 positions

### Requirement: A born game's grid may be a hexagon

A `sheared` `space.grid.outline` SHALL hold a w by h hexagon in a store
⌈h/2⌉ − 1 wider, each row drawn half a tile right of the one above. Where the
shape is every board's, its corners SHALL be neither drawn nor targeted, an
outline SHALL join cells along a row alone, and the board SHALL have no turned
form. Where `id` names the off kind nowhere, the ID SHALL write no corner,
and a run of letters SHALL end at one.

#### Scenario: Bricks' 4×4

- **WHEN** `4x4:2b1c0c2_2b1` is opened
- **THEN** its store is five cells wide, its four corners are holes, and a
  press a tile left of a row's first cell takes no cell
