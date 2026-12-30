# bypass Specification

## Purpose
Bypass, the puzzle of shading squares by arrowed numbers and drawing one loop through the
rest. This spec holds the rules, the params and description, what a deal promises, the
controls, what each tier's hint reasons from, and how a square on the loop looks.

## Requirements

### Requirement: Rules: One loop passes every square but the shaded ones and the arrows

The player SHALL draw one closed loop through the middles of the squares, two lines at
each it visits. Each square it leaves out holds an arrow or is shaded, and no two shaded
squares share a side. An arrow's number SHALL be how many of the squares it points at,
as far as the board's edge, are shaded; a square with an arrow is none.

#### Scenario: Two squares left out side by side

- **WHEN** a closed loop leaves out two squares side by side, neither with an arrow
- **THEN** the board is not solved

#### Scenario: A shaded square the answer leaves on the loop

- **WHEN** the player shades a square the answer's loop visits and asks for Check & save
- **THEN** that square is marked as a mistake

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid and the tier, with no departure from the codec grammar: a
lone size is both sides, and an absent tier Easy. They SHALL refuse a side under four
squares, a board over 225, whose deal would keep the player waiting, and Tricky where no
deal finds it, up to 5x5.

#### Scenario: A size alone

- **WHEN** `7` is read
- **THEN** it is a 7x7 board at Easy

### Requirement: Description: An ID is the arrows and the runs between

The desc SHALL be the engine's run-letter stream of an arrowed clue (`digits: arrow`):
a lowercase letter for a run of squares without one, and each arrow as `U`, `D`, `L` or
`R` and its number.

#### Scenario: An arrow off the board

- **WHEN** a desc holds an arrow that points off the board
- **THEN** it is refused

### Requirement: Generation: The loop is the only one round its gaps

The deal SHALL draw a loop that leaves out about a quarter of the squares, and which the
tier's techniques draw once told those squares, before it chooses which of them hold an
arrow. It SHALL then keep few arrows, and few whose number is 0. No board SHALL need a
search or a guess.

#### Scenario: A Tricky board

- **WHEN** a board is dealt at Tricky
- **THEN** Normal's techniques leave it unfinished, and Tricky's finish it

### Requirement: Controls: A click shades and a drag draws, with no mode

A left click SHALL shade an empty square, mark a shaded one as on the loop and clear
that mark; a drag SHALL draw the loop, taking lines up where it passes only lines. The
engine's marks beside drawn lines say the rest.

#### Scenario: A tap on a phone

- **WHEN** the player taps an empty square anywhere in it
- **THEN** it is shaded, and no line is drawn

### Requirement: Hint: An Easy step reads one square, one arrow or one line

Each step of an Easy board SHALL follow from the ways into one square, from one shaded
square, from one arrow's number and the room left along its line with no two shaded
squares touching, or from a line that would close with a square on the loop left out.

#### Scenario: Three empty squares and a 2

- **WHEN** an arrow of 2 points at three empty squares in a row and no others
- **THEN** a step shades the two at the ends

### Requirement: Hint: A Normal step looks one square ahead

A Normal board's own step SHALL say that shading a square would put the one beside it on
the loop with only one way out, and so that the square itself must be on the loop.

#### Scenario: An empty corner

- **WHEN** a corner square and the two beside it are empty
- **THEN** a step puts one of the two on the loop, outlining the corner

### Requirement: Hint: A Tricky step finds an area with two ways in

A Tricky board's own step SHALL stripe an area that holds a square of the loop, with
another outside it, which the loop can enter only by an outlined square and by one other
square or side, ringed, and conclude that the loop passes both. The striped area SHALL
be no more than half of the board.

#### Scenario: A third way in

- **WHEN** the loop could enter the area by a third square
- **THEN** no such step is offered

### Requirement: Status bar: Bypass counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the arrows not yet met.
An arrow is met while it points at that many squares the loop leaves out,
every open edge read as no line. It SHALL say nothing once none is left or the
board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6dt:D1R1nD1dU0mU2` is opened
- **THEN** the status bar reads "Clues left: 5", then "Clues left: 4" once
  the first is met, and nothing of its own once the board is solved

### Requirement: Look: A square on the loop is filled apart from a shaded one

The board SHALL draw a shaded square as the shading games do, a square on the loop,
marked or with a line, as their clear one, and a square with an arrow as a given.

#### Scenario: A square a line is drawn to

- **WHEN** a line is drawn to an unmarked square
- **THEN** the square is filled as one on the loop is
