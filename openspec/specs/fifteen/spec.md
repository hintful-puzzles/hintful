# fifteen Specification

## Purpose
Fifteen, the sliding-tile puzzle of putting numbered tiles in order from the top
left, with the hole in the bottom-right corner: what counts as solved, where
its params are declared, what the generator promises, what a click and an
arrow do, the move count, how the tiles look and slide, and a hint that plays
out a full greedy solution, saying of each slide whether it puts a tile home
or sets one up.

## Requirements

### Requirement: Rules: Fifteen is solved when its tiles read in order with the gap last

The board SHALL be a `w×h` grid of numbered tiles with one empty gap, solved
when the tiles read `1..n-1` in row-major order with the gap last.

#### Scenario: The board is solved exactly when its tiles are in order

- **WHEN** a `4x4` board's tiles read `1` to `15` in row-major order with the
  gap in the last cell
- **THEN** the game reports it solved
- **AND** a board one slide away from that arrangement is reported as not
  completed

### Requirement: Rules: A Fifteen slide shifts a line of tiles, and Solve plays slides

Fifteen SHALL be played from its description alone (`described-position`). A
slide SHALL name the gap's cell and the cell it goes to, which share a row or
a column. It SHALL shift every tile on the line between them one cell toward
the old gap, and add one to the move count for each tile shifted. Solve SHALL
play the slides of the hint's plan, each adding to the count as the player's
own would.

#### Scenario: A slide shifts a line of tiles into the gap

- **WHEN** a slide takes the gap to a cell of its row three tiles away
- **THEN** all three tiles shift one cell toward the old gap, the gap lands on
  that cell, and the move count increases by three

#### Scenario: Solve plays the hint's slides

- **WHEN** Solve is used on `4x4:1,2,3,4,5,6,7,8,9,10,11,12,0,13,14,15`, whose
  hint plan is three slides
- **THEN** the board is in order and the status bar reads `Moves: 3`

### Requirement: Params: Fifteen's params are its declared codec's

Fifteen's params, a width and a height, and their encoding SHALL be those its
description's `sizes` give (`engine-params`, "A game declares its params
encoding once, and both codec halves are derived"), with no departure from the
codec grammar. Each side SHALL be at least 2 and have no upper bound, and the
game SHALL refuse no other params of its own.

#### Scenario: Params round-trip and lenient decode

- **WHEN** `4x4`, `4` and `5x4` are decoded
- **THEN** they give 4×4, 4×4 and 5×4 boards, and the first encodes as `4x4`

### Requirement: Description: Fifteen descriptions list the tiles in reading order

A Fifteen description SHALL be the board's `w·h` cells in reading order as
decimal numbers separated by commas, `0` standing for the gap and each other
number for the tile it shows. `newState` SHALL refuse a number above
`w·h − 1`, a number given twice, a list shorter or longer than the board, and
any other character. `hasNoSolution` SHALL hold for a board no slides can put
in order, so its description does not load.

#### Scenario: The board the first preset deals

- **WHEN** `2,7,0,8,1,5,3,6,4` is read for `3x3`
- **THEN** the top row is tiles 2 and 7 and then the gap, the middle row 8, 1
  and 5, and the bottom row 3, 6 and 4

#### Scenario: A tile given twice

- **WHEN** `2,7,0,8,1,5,3,6,2`, that board with its last number changed, is
  read for `3x3`
- **THEN** it is refused as giving the same number twice

#### Scenario: Two tiles exchanged

- **WHEN** `7,2,0,8,1,5,3,6,4`, that board with its first two tiles exchanged,
  is opened for `3x3`
- **THEN** it reads as a description and is refused as a puzzle with no
  solution

### Requirement: Generation: A generated Fifteen board is one slides can solve

The deal SHALL be a random arrangement of the tiles and the gap that is not in
order. Where the description's parity claim holds of it, two tiles SHALL be
exchanged, so that slides can finish every board dealt.

#### Scenario: A generated board is solvable

- **WHEN** a new game is created from any valid params
- **THEN** the description's parity claim does not hold of the board, and the
  hint's plan finishes it

### Requirement: Controls: A click slides only along the gap's row or column

Fifteen SHALL take its click and its arrow keys from the one gesture its
description states (`described-position`, "A born planning game's gesture
gives its move's binders"). A click SHALL slide only where its cell shares
exactly one coordinate with the gap, and otherwise do nothing. An arrow SHALL
act at once, moving the tile beside the gap the way it points
(`engine-input`, "A declaring game's arrows may make its move"), and SHALL do
nothing where no tile is on that side.

#### Scenario: Click geometry constrains legal slides

- **WHEN** a click targets a cell diagonal to the gap (sharing neither
  coordinate), or the gap's own cell (sharing both)
- **THEN** no move is produced

#### Scenario: An arrow moves a tile, not the gap

- **WHEN** the gap is in the bottom-right corner and the Down arrow is pressed
- **THEN** the tile above the gap slides down into it

### Requirement: Hint: Fifteen offers a greedy full-solution hint plan

The hint SHALL be the whole line of the engine's `homing` planner, which the
description names, each step one slide of one tile. The planner SHALL fill the
shorter of the top row and the left column tile by tile, moving the next tile
toward its home, and SHALL place a line's last two tiles by a shortest search
of the corner they share. Following the plan from any solvable board SHALL
reach the solved state.

#### Scenario: Hint plan solves a solvable board

- **WHEN** a hint is requested on an unsolved board and every step's move is
  played in order
- **THEN** each step slides one tile into the gap and the board reaches the
  solved arrangement within `5·n³` moves

### Requirement: Hint: A Fifteen hint step says whether its slide places a tile home

Each step's narration SHALL name the goal tile it works toward its home: one
tile, held until it is home, so a restoration reads as part of one goal. A
slide of the goal SHALL say it slides into place, closer, or back a step, as
it lands home, nearer or further. A slide of another tile SHALL say that tile
slides into place only where it lands in its solved cell and no later slide of
the plan moves it, and otherwise that it slides out of the way.

#### Scenario: Narration distinguishes a home move from a setup move

- **WHEN** a step lands a tile in its solved cell, and no later step of the
  plan slides that tile
- **THEN** its narration states that the tile is being placed home
- **WHEN** a step only maneuvers (it does not land a tile in its solved cell)
- **THEN** its narration states it is a setup move and names the goal tile
  being worked toward its home

#### Scenario: The goal slides away from its home

- **WHEN** a step slides the goal tile one cell further from its solved cell
- **THEN** it says the goal slides back a step, leaving the hole between it and
  its home, and a step that slides it nearer says it slides closer

#### Scenario: A tile carried through its own home

- **WHEN** the gap's way round carries a tile into its solved cell and a later
  step of the plan slides it out again
- **THEN** the step says that tile slides out of the way

#### Scenario: The goal stays through a restoration

- **WHEN** placing the last tile of a line displaces a tile already home and
  slides it back
- **THEN** every step of that rotation names the same goal tile, and the slide
  back says the displaced tile slides into place

#### Scenario: A placed goal that the next rotation displaces

- **WHEN** a goal tile is home and the rotation placing the next tile of its
  line slides it away and back
- **THEN** the step that first homed it said it slides into place, and the
  slide back says so again

### Requirement: Hint: Fifteen's hint.keepTrack completes on the hinted slide alone

A player's move SHALL complete the hint's step where it is the step's own
slide, and any other move SHALL drop the plan. No move SHALL keep a step
partly done.

#### Scenario: The hinted slide completes the step and any other is off

- **WHEN** the player makes exactly the move the current step describes
- **THEN** `hint.keepTrack` reports the step completed
- **AND** a different move reports `"off"`

### Requirement: Status bar: Fifteen's status bar shows the move count

The status bar SHALL show the move count, which SHALL never freeze or reset.

#### Scenario: The count follows the completion words

- **WHEN** the player solves a board with their twelfth tile moved
- **THEN** the status bar reads `COMPLETED! Moves: 12`
- **AND** a further slide off the solved arrangement reads `Moves: 13`

### Requirement: Look: Fifteen draws beveled numbered tiles in a recessed border

`redraw` SHALL draw a recessed beveled border, and each tile as a beveled
square with its centered number.

#### Scenario: First draw emits the border and numbered tiles

- **WHEN** a fresh board is first drawn
- **THEN** the frame holds the recessed border and one beveled tile with its
  number for each non-gap cell

### Requirement: Look: A Fifteen slide animates its tiles between cells

A move SHALL animate: each tile whose cell it changes is drawn interpolated
from its old cell to its new one, over the animation duration. A tile at rest
that a moving one passes over, as in Solve and its undo, SHALL be drawn under
it, and whole once the move ends.

#### Scenario: A slide animates between cells

- **WHEN** a slide move has just executed and `redraw` runs mid-animation
- **THEN** the moving tiles are drawn at coordinates interpolated between their
  old and new cells, settling exactly on their destination cells at animation
  end

#### Scenario: Solve takes tiles across one that stays

- **WHEN** Solve is used on a board with a tile already in its place, which
  other tiles pass over on their way
- **THEN** once the animation ends that tile is drawn whole, with nothing of
  another on it

### Requirement: Look: A Fifteen tile stands off the well it slides in

`redraw` SHALL draw a tile's face as the collection's lifted surface inside its
bevel, and the gap, with whatever a sliding tile uncovers, as the collection's
cell surface, so a tile is told from the well by more than its bevel in both
schemes. The tile SHALL keep its bevel: it is an object the player moves.

#### Scenario: A tile is not the board's gray

- **WHEN** a board is drawn at rest in either scheme
- **THEN** every tile's face is the lifted surface
- **AND** the gap is the cell surface, darker than the board around the grid

### Requirement: Look: Fifteen's win flash lights its tiles and never the gap

Fifteen's win flash SHALL light its tiles and SHALL never light the gap.

#### Scenario: The last slide flashes

- **WHEN** the player's slide puts the last tile in order and frames of the
  flash are drawn from start to end
- **THEN** the first tile lit is the bottom-left one, every tile is lit at some
  frame, and the gap in the bottom-right corner stays the well
