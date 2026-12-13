## ADDED Requirements

### Requirement: Params: Rectangles refuses no board of up to 10,000 squares

The params SHALL refuse no board of up to 10,000 squares, at any difficulty,
for the time its deal takes: a player can stop a deal.

#### Scenario: A large board is asked for at both difficulties

- **WHEN** a 21×21, an 8×50 and a 100×100 board are checked for dealing at
  Unreasonable, and a 100×100 board at Easy
- **THEN** none is refused

### Requirement: Generation: Rectangles deals a stretched tiling, its numbers at random

The deal SHALL tile the base grid at random, leave no rectangle of one
square, and stretch it to full size by the expansion factor (`sample.walls:
rectangles`). It SHALL put each number on a square of its rectangle at
random (`deal.oneIn`), and at Easy and Normal keep only a board the ladder of
that tier finishes from an empty board (design.md § "Decisions" 10).

#### Scenario: A board the ladder does not finish is dealt again

- **WHEN** the numbers placed for an Easy board leave one the ladder does not
  finish
- **THEN** the deal draws another board

### Requirement: Generation: An Unreasonable Rectangles board is mended to one answer the ladder does not reach

At Unreasonable the deal SHALL put each number on a square of its rectangle
at random and, while the search finds an answer other than the division as
dealt, move a number whose rectangle differs in it to a square of its dealt
rectangle that the other leaves out (`deal/one-in.ts`). It SHALL keep the
board only where the dealt division is then the only answer and the ladder
does not finish it.

#### Scenario: A dealt Unreasonable board needs search and has one answer

- **WHEN** Unreasonable boards are dealt at 4×5, 5×5, 3×10 and 7×7 Patches
- **THEN** the ladder finishes none of them, and each opens as Unreasonable

### Requirement: Controls: Rectangles' cursor moves by half squares, and Enter draws from a square

The cursor SHALL move half a square at a time, over squares and edges. On a
square's middle Enter SHALL begin the drag a left press there begins and
Space the drag a right press begins; the arrows SHALL then stretch it a
square at a time, the same key again SHALL end it, and Escape SHALL drop it
(`described-fill-game`, "A claim is drawn from the keyboard"). On an edge
Enter SHALL be a left click there and Space a right click.

#### Scenario: Enter draws a rectangle

- **WHEN** Enter is pressed on a square's middle, the cursor is moved one
  square down three times, and Enter is pressed again
- **THEN** one move draws the 1×4 those squares span

#### Scenario: Escape drops it

- **WHEN** Escape is pressed in place of the second Enter
- **THEN** no move is made

### Requirement: Controls: A drag from a claim moves its sides

A left drag that starts in a claim SHALL move its sides to take in the
pointer's square, keeping a wall it shares with another claim and stopping
short of one.

#### Scenario: A rectangle grows to its number's

- **WHEN** a claim of two squares round a number of a larger rectangle is
  dragged from inside to the rectangle's far corner
- **THEN** the whole rectangle is the number's claim

### Requirement: Hint: A Rectangles hint names a clue as the board draws it

A step's words SHALL name a clue as the board draws it: a number by its
shape and its number ("the tall 4"), one with no number by its shape and
"clue" ("the tall clue"), or a plain one as "the ? clue". Where two clues a
sentence names read alike, the second SHALL be "the other" one.

#### Scenario: A plain clue in a sentence

- **WHEN** the hint's plans on dealt Patches boards name a clue that shows a
  question mark
- **THEN** each names it "the ? clue"

### Requirement: Description: A Rectangles description's number is from 0 to the grid's area

Parsing a desc SHALL refuse a number above `w * h`; a 0 SHALL be a `?`. A `_`
SHALL be required between two numbers with no empty square between them.

#### Scenario: A dealt 7×7 board

- **WHEN** `2e6b2_4c5d2b2a4b6a2e2c4_2_2c4c` is read as a 7×7 board
- **THEN** its first row is a 2, five empty squares and a 6, and its second
  row opens with two empty squares, a 2 and a 4 side by side

#### Scenario: A number larger than the grid

- **WHEN** the first `2` of that description is changed to `50`
- **THEN** the board is refused as having a number out of range for its board
- **AND** with `49` there instead, the description is read

#### Scenario: Two numbers with no separator

- **WHEN** the `_` of that description's `2_4` is taken out
- **THEN** the two read as one square holding 24, and the description is
  refused as too short for its board

## MODIFIED Requirements

### Requirement: Rules: Rectangles reports completion and mistakes

A cell SHALL be correct if and only if it belongs to a valid rectangle: all of
its boundary edges walls, none inside it, and exactly one contained number,
which allows the rectangle. A number SHALL allow the rectangles of its area,
and a `?` any area; under Patches a clue's shape SHALL allow only rectangles
of that shape: a square with equal sides, a tall one higher than wide, a
wide one wider than high. The board SHALL be completed when every cell is
correct, every open edge read as no wall.

#### Scenario: The last rectangle completes the board

- **WHEN** the player's edges divide the whole grid into rectangles that each
  hold exactly one number, equal to its area
- **THEN** every cell is correct and the game is reported solved

#### Scenario: A rectangle holding two numbers is not correct

- **WHEN** the player's edges enclose a rectangle that holds two numbers
- **THEN** none of its cells is correct

#### Scenario: A Patches rectangle of the wrong shape is not correct

- **WHEN** on the Patches board `3x2p:SaTc` the player draws the left 2×2 and
  the right column, and then instead the left column and the right 2×2
- **THEN** the first is solved, and in the second the tall clue's square
  rectangle is not correct

### Requirement: Rules: Rectangles flags a drawn edge the solution lacks

The mistake check SHALL return every edge the player has decided against the
board's one answer: a line the answer lacks, or a mark of no line where the
answer has one. The sides of a claim (`described-fill-game`, "A group open
inside round one clue is the clue's claim") still short of its rules SHALL
be returned only where the claim takes a square its clue's rectangle in the
answer does not. A missing edge SHALL NOT be a mistake.

#### Scenario: A wall the solution does not contain is flagged

- **WHEN** the player has drawn an edge that the unique solution does not
  contain, and the mistakes are asked for
- **THEN** that edge is returned as a mistake

#### Scenario: A rectangle smaller than its clue's is no mistake

- **WHEN** on `3x2p:SaTc` the player draws a 1×1 or a 1×2 round the square
  clue, inside its 2×2
- **THEN** no mistake is returned

#### Scenario: A rectangle taking another clue's square is a mistake

- **WHEN** on `3x2p:SaTc` the player draws the 2×1 at (1,0) round the tall
  clue, whose rectangle is the right column
- **THEN** its left side is returned as a mistake

### Requirement: Params: Rectangles' parameters and their encoding

Params SHALL be `w`, `h`, the ruleset, the expansion factor `e`, a decimal
from 0 to 100 that defaults to 0, and the difficulty. They SHALL encode as
`{w}x{h}`, a `p` for Patches and nothing for Rectangles, then in the full
form only an `e{n}` for a non-zero expansion factor and the difficulty, `de`,
`dn` or `du`. A bare `{n}` SHALL decode as a square of that side, and an ID
with no difficulty letter as Easy. A grid of fewer than 2 squares SHALL be
refused.

#### Scenario: Params round-trip

- **WHEN** a 10×10 board with an expansion factor of 0.5 at Unreasonable is
  encoded in full
- **THEN** the result is `10x10e0.5du` and decoding it round-trips the params

#### Scenario: A string from before the tiers

- **WHEN** `9x7`, written before the game had tiers, is decoded
- **THEN** the params are Easy, and their full encoding is `9x7de`

#### Scenario: Normal has a letter of its own

- **WHEN** params of a 7×7 board at Normal are encoded in full
- **THEN** the result is `7x7dn`

#### Scenario: The short form drops the expansion factor

- **WHEN** a 7×7 board with an expansion factor of 0.5 is encoded in the
  short form
- **THEN** the result is `7x7`

#### Scenario: A grid of one square is refused

- **WHEN** params of a 1×1 grid are validated
- **THEN** they are refused with "The number of squares must be at least 2."

#### Scenario: The Patches ruleset round-trips

- **WHEN** `6x6pdu` is decoded and encoded in full
- **THEN** the result is `6x6pdu`, and `6x6du` decodes to Rectangles

### Requirement: Params: Rectangles reads past upstream's unchecked-board letter

Decoding SHALL read past upstream's `a`, which asks for a board with no
promised single answer and follows the expansion factor, and SHALL read the
difficulty after it (`described-fill-game`, "A born game reads a letter
older IDs write and writes none"). Encoding SHALL never write the `a`.

#### Scenario: Upstream's unchecked-board letter

- **WHEN** `9x7a` is decoded
- **THEN** the params are those of `9x7`, and a board dealt from them has one
  solution
- **AND** `10x10e0.5adu` decodes as an Unreasonable 10×10 board with an
  expansion factor of 0.5

### Requirement: Params: Rectangles refuses Unreasonable only where no board needs it

The params SHALL refuse, when a board is to be dealt, an Unreasonable board
one square wide (`play.tiers`' `shorter`), one two wide and up to eight
long, a 3×3 one and a 3×4 one (its `none`). The ladder finishes every board
of those shapes that has one answer. A board two wide and nine long or more
SHALL be dealt.

#### Scenario: The small boards are not dealt at Unreasonable

- **WHEN** a 1×9, a 2×8, a 3×3 and a 4×3 board are asked for at Unreasonable
- **THEN** each is refused with the sentence that no puzzle of that kind is
  Unreasonable
- **AND** a 2×12, a 3×5 and a 4×4 board are admitted at Unreasonable

#### Scenario: Every board of a refused shape is tried

- **WHEN** every division into rectangles of a 1×2, 1×5 and 1×8 board, of a
  2×2 to a 2×8 board, and of a 3×3 and a 3×4 board, with each rectangle's
  number on each of its squares, was given to the solver, and those it left
  unfinished that had one answer were given to the hint's steps (the
  hand-written game's test, 2026-10)
- **THEN** the steps finished every one
- **AND** the same walk over a 3×5 board found 48 they did not

#### Scenario: The short two-wide boards are dealt

- **WHEN** a 2×9 and an 11×2 board are asked for at Unreasonable
- **THEN** neither is refused

### Requirement: Description: Rectangles descriptions use the upstream encoding

The desc SHALL encode the grid row-major as a run-length string: a letter
`a`–`z` for a run of 1–26 squares with no clue, and a clue for each other
square, with a `_` between two numbers side by side. A clue SHALL be a
decimal number, or `A` for a `?`; under Patches it MAY be `S`, `T` or `W` for
a shape, then a number or nothing, which is a `?`. A desc with an unknown
character, or that does not exactly fill the grid, SHALL be refused.

#### Scenario: A description round-trips

- **WHEN** a dealt desc of either ruleset is opened and written back
- **THEN** the desc written equals the original

#### Scenario: A malformed description is rejected

- **WHEN** a desc with too much or too little data to fill the grid is
  validated
- **THEN** it is refused

#### Scenario: A shape letter is Patches' alone

- **WHEN** `SaTc` is read as a 3×2 board under each ruleset
- **THEN** under Patches it is a square clue and a tall clue, neither with a
  number, and under Rectangles it is refused

### Requirement: Generation: Rectangles deals a strip with an expansion factor

The deal SHALL make the base grid of a board one square wide one square
wide, whatever the expansion factor.

#### Scenario: A strip is stretched along its length alone

- **WHEN** a 1×7 and a 9×1 board are dealt with an expansion factor of 0.5 and
  of 2
- **THEN** each is dealt, and opens as Easy

### Requirement: Generation: A Patches board hides what its clues need not say

Under Patches each clue SHALL first name its rectangle's shape and size. The
deal SHALL then hide sizes to `?`, and then take shapes off, keeping each
change only where the board's tier still holds (`deal.hide`).

#### Scenario: A dealt Patches board hides some sizes

- **WHEN** Patches boards are dealt at 7×7 at every tier
- **THEN** each has exactly one answer, its tier is the one asked for, and
  some clue on it shows no number

### Requirement: Generation: An Easy or Normal Rectangles board is one the hint's rungs of its tier finish

The game SHALL run its description's compiled ladder, each technique
checked sound, for its hint and its grading alike. Easy SHALL solve a board
exactly where Easy's techniques finish it from empty; Normal SHALL add the
techniques Rectangles' description states at Normal. A board the ladder
finishes has one answer, each technique being sound.

#### Scenario: A board only the hint finishes is Normal

- **WHEN** `7x7:b4c2b3a2_2a2b3c4a4b3_6b6h4e2a2a` is entered, a board the
  ladder finishes and Easy's techniques do not
- **THEN** it opens as Normal

#### Scenario: A board the solver finishes and the hint does not is Unreasonable

- **WHEN** `9x9:c4c5b9c12b2h2k12e2f2_3c12a8l3d5d` is entered
- **THEN** it opens as Unreasonable

#### Scenario: A board that needs search opens as Unreasonable

- **WHEN** a 5×5 ID whose board has one answer the hint does not reach is
  entered with no difficulty letter, with `de`, and with `du`
- **THEN** each opens, and the board's params read `5x5du`

### Requirement: Controls: Rectangles input

The input SHALL be the fill engine's for a board of claims
(`described-fill-game`, "A claim is drawn by a drag"): a left drag across
squares draws the rectangle they span, a right drag clears the edges inside
it, and a drag begun in a claim moves its sides. A left click on an empty
edge SHALL draw a line and a right click mark it no line; a click on an
edge already set, with either button, SHALL clear it but where it sets the
same mark again. A pointer press SHALL resolve to the edge nearest it.

#### Scenario: A drag draws a rectangle outline

- **WHEN** the player left-drags across the squares of a rectangle round one
  number
- **THEN** its four sides are lines and the edges inside it are marked no
  line

#### Scenario: A line, a cross, and back

- **WHEN** an empty edge is left-clicked twice, then right-clicked, then
  left-clicked
- **THEN** it is a line, then empty, then crossed, then empty

#### Scenario: A no-op click yields no move

- **WHEN** the player presses and releases at the middle of a square
- **THEN** no move is made

### Requirement: Hint: A rectangle the player drew round one clue is a lower bound

A claim the player drew, by a drag or edge by edge, SHALL be read as saying
its squares are its clue's. Short of its rules its sides SHALL NOT be lines
to the hint, but for one with another claim across it.

#### Scenario: The hint carries on from a rectangle too small

- **WHEN** on `3x2p:SaTc` the player draws a 1×1 round the square clue and
  asks for a hint
- **THEN** the hint finishes the board

#### Scenario: A rectangle drawn whole is no step

- **WHEN** a dealt 7×7 Patches board has one clue without a number drawn
  as its rectangle in the answer, and the hint is followed
- **THEN** no step draws that rectangle, and the board is finished

#### Scenario: A box the lines close by chance is not drawn

- **WHEN** on `3x2p:SaTc` the player draws a 1×2 down the left column, which
  leaves the tall clue a 2×2 box with its inside undecided
- **THEN** that box is no claim of the tall clue's, and no mistake

### Requirement: Look: Rectangles rendering

An edge SHALL be drawn as a line in ink, or as a cross for a mark of no
line, but inside a claim, whose open edges are not drawn. While a drag is
under way the board SHALL be drawn as its release would leave it. An edge
flagged as a mistake SHALL be drawn in the error color.

#### Scenario: A drag previews the rectangle it would draw

- **WHEN** a left drag spans a rectangle round one number and has not been
  released
- **THEN** the rectangle is drawn as the claim the release makes

#### Scenario: A flagged edge is redrawn

- **WHEN** the board is drawn with a mistake on an edge
- **THEN** that edge is drawn in the error color

### Requirement: Look: The Rectangles cursor is brackets at its square's corners

The keyboard cursor SHALL be brackets in the cursor color at the corners of
its place, a square or an edge, and SHALL take no fill.

#### Scenario: The cursor leaves the square's surface alone

- **WHEN** the keyboard cursor rests on a square
- **THEN** the square keeps the surface it had
- **AND** the cursor is drawn at its corners in the cursor color

### Requirement: Look: A clue's fill marks its square, and its rectangle once the clue allows it

Each clue SHALL take one of the region fills, so that the nearest clues
differ; the fills SHALL NOT be chosen from the answer. A clue's square SHALL
be drawn in its fill, a claim round it SHALL fill whole with it from the
start, and a finished region holding it SHALL fill with it too.

#### Scenario: A drawn rectangle shows whether it is settled

- **WHEN** the player draws a rectangle round one clue
- **THEN** it is filled with its clue's fill at once, and its sides are in
  the clue's line color while it may still grow, in ink once it has the
  clue's number of squares, and its number is red where it holds more
  squares than its number

#### Scenario: A finished rectangle takes its clue's fill

- **WHEN** a board is solved
- **THEN** every square is drawn in the fill of its rectangle's clue

## REMOVED Requirements

### Requirement: Description: A Rectangles description's number is from 1 to the grid's area

**Reason**: Replaced by "Description: A Rectangles description's number is
from 0 to the grid's area": a 0 is a `?`, as Patches' `A` is, on both
rulesets (design.md § "Decisions" 13).

**Migration**: None.

### Requirement: Params: Rectangles refuses no board for the time its deal takes

**Reason**: Replaced by "Params: Rectangles refuses no board of up to 10,000 squares", which states what the fill engine does.

**Migration**: None.

### Requirement: Generation: Rectangles generates by tiling, stretching and solving

**Reason**: Replaced by "Generation: Rectangles deals a stretched tiling, its numbers at random", which states what the fill engine does.

**Migration**: None.

### Requirement: Generation: An Unreasonable Rectangles board has one answer that the hint does not reach

**Reason**: Replaced by "Generation: An Unreasonable Rectangles board is mended to one answer the ladder does not reach", which states what the fill engine does.

**Migration**: None.

### Requirement: Controls: Rectangles' Enter draws from the cursor's square and Space clears

**Reason**: Replaced by "Controls: Rectangles' cursor moves by half squares, and Enter draws from a square", which states what the fill engine does.

**Migration**: None.

### Requirement: Controls: A drag from a drawn rectangle resizes it

**Reason**: Replaced by "Controls: A drag from a claim moves its sides", which states what the fill engine does.

**Migration**: None.

### Requirement: Hint: A Rectangles hint names a clue with no number by what it shows

**Reason**: Replaced by "Hint: A Rectangles hint names a clue as the board draws it", which states what the fill engine does.

**Migration**: None.

### Requirement: Params: Rectangles' menu offers its two largest sizes at Easy alone

**Reason**: The menu is the description's `play.boards` and `boardTiers`,
pinned for every game by the params-stability guard; its lines are
unchanged.

**Migration**: None.

### Requirement: Generation: Rectangles deals only boards its ladder finishes

**Reason**: Stated by "Generation: Rectangles generates by tiling,
stretching and solving", and by every born game's deal
(`described-fill-game`).

**Migration**: None.

### Requirement: Solver: Rectangles' Solve returns the generator's answer, or the search's, as edges

**Reason**: Solve is the fill engine's, as every born game's is.

**Migration**: None.

### Requirement: Solver: Rectangles' search tries the number with the fewest placements left

**Reason**: The search is the engine's, which branches on an undecided edge.
Measured 2026-12-11: of 100 boards the hand-written generator dealt at each
of 7×7 Easy and Unreasonable, 11×11 and 8×10 Unreasonable, and 7×7 Patches
at each tier and 6×8 Patches Normal, every one opened at the tier it was
dealt at (design.md § "Decisions" 4).

**Migration**: None.

### Requirement: Hint: A Rectangles hint step draws one rectangle or one line, and reads only the board

**Reason**: Every born game's hint walks its compiled ladder and reads only
the board and the player's marks; Rectangles' steps are its description's
techniques.

**Migration**: None.

### Requirement: Hint: A Rectangles hint step is one of five deductions

**Reason**: The techniques are the description's, checked sound by the
technique check, their words stated with them.

**Migration**: None.

### Requirement: Hint: A line step names the clues that cannot cross the edge

**Reason**: A step's words are its technique's, stated in the description.

**Migration**: None.

### Requirement: Hint: A hint's rectangle is ringed as the contour of its squares

**Reason**: A step that decides a rectangle whole is ringed round it as one
shape (`described-fill-game`, "A step that decides a rectangle whole rings
the rectangle").

**Migration**: None.

### Requirement: Hint: A Rectangles hint plan is the firings its boards give

**Reason**: Every born game's hint plan is its ladder's firings, read a
board at a time.

**Migration**: None.

### Requirement: Hint: Rectangles' hint tries its five deductions plainest first

**Reason**: The ladder's order is the description's, as every born game's
is.

**Migration**: None.
