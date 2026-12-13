## MODIFIED Requirements

### Requirement: Rules: Tracks computes live errors on every move

The game SHALL draw in the error color, without the solution (`Game.rules`),
the rails at a square that can no longer hold two rails or none, and the rails
of every piece of track that can no longer reach an end, a loop included. Once
the rails join A to B, every open side crosses nothing, so a rail apart from
them is such a piece, and the track joining A to B SHALL NOT be red for it. A
square marked no track crosses nothing on its open sides.

#### Scenario: A loop is flagged

- **WHEN** track edges are placed forming a closed loop
- **THEN** every rail of the loop is red, and no rail running from A or B is
  red for it

#### Scenario: A rail apart from a finished track is flagged

- **WHEN** the rails join A to B, and one more rail joins two squares off the
  track
- **THEN** that rail is red, and no rail of the track is

### Requirement: Description: newState parses a Tracks description and refuses a malformed one

`newState` SHALL parse the desc into a board whose player grid is blank. It
SHALL refuse a desc with an unknown character, a clue square that does not name
exactly two sides, a number list that is too short, or anything but one exit on
the left edge and one on the bottom edge.

#### Scenario: A malformed description is rejected

- **WHEN** a desc with a clue square of one side, or with two exits marked on
  its columns, is validated
- **THEN** the result is a non-null error

### Requirement: Generation: A Tracks deal lays its track by construction and strips the clues its tier can spare

`newDesc` SHALL lay the track by a walk that does not leave the board while a
row or column holds no track, nor step where the free squares no longer reach
every such line and the bottom edge, so every clue is at least 1 at any size.
It SHALL give the squares where the track leaves the board, add squares of
track while the ladder gets further, and remove added ones while the board
still solves at its tier.

#### Scenario: A long thin board deals

- **WHEN** `newDesc` runs at 60x8, 8x60 or 40x12 at Easy
- **THEN** it returns a board that solves at Easy, with every clue at least 1,
  and does not throw `RetryLimitExceeded`

### Requirement: Solver: Tracks' solver is a certified deduction ladder

Tracks' solver SHALL deduce only, as the ladder `tracks.description.yaml`
states. Each technique SHALL be checked sound, and a planted defect of each
found unsound.

#### Scenario: A board needing Tricky is graded Tricky

- **WHEN** a board that needs a Tricky technique is solved
- **THEN** the solver capped at Tricky solves it and grades it Tricky
- **AND** the solver capped at Normal leaves it unsolved

#### Scenario: A silenced technique fails

- **WHEN** a technique no longer fires, and `tracks.cases.yaml` does not list
  it as unreached
- **THEN** the game's cases fail

### Requirement: Controls: Tracks input maps drag, click and cursor

The game SHALL support two drags, told apart by what the pressed square holds
and never by where in it the press lands. A left-drag from a square that
carries no track SHALL paint track along a single straight row or column, and
a right-drag from any square SHALL paint no-track the same way, each toggling
based on the drag-start cell's current state. A right-drag SHALL NOT mark an
edge, since a run of crosses on edges is no use to a player.

#### Scenario: A drag lays a straight run of track

- **WHEN** the player left-drags across three cells of one row from a blank
  start, the press landing anywhere in the first cell
- **THEN** those three cells are marked as track, and no edge carries a
  segment

#### Scenario: A right-drag from an edge's strip crosses squares

- **WHEN** the player presses the right button on the strip along an edge and
  drags along the row
- **THEN** the squares of the run are marked no-track, and no edge is

#### Scenario: A drag that drifts out of bounds keeps its last valid extent

- **WHEN** an in-progress straight drag is continued to a position on neither
  the start row nor the start column (e.g. the pointer wanders off the grid)
- **THEN** the drag stays active with its last valid extent frozen, and
  resumes when the pointer returns to the start row or column

### Requirement: Hint: The Tracks hint settles a square from its blocked sides

A square with three or four sides blocked SHALL be marked empty. A square that
holds track and has two sides blocked SHALL have track laid across its other
two. The grid's rim counts as blocked except where the track leaves the board.
The step SHALL outline the blocked sides between squares, and one whose blocked
sides are all the rim's says so.

#### Scenario: A track square in a corner

- **WHEN** a corner square of the grid, away from the entrance and the exit,
  is marked as holding track
- **THEN** a step lays track across its two inner sides, in the words "The
  track can't leave the board"

### Requirement: Hint: The Tracks hint counts a row or column against its clue

A row or column that holds as many track squares as its clue SHALL have every
other square in it marked empty. One that has as many squares marked empty as
its length less its clue SHALL have every other square in it marked as track.
The step SHALL stripe the line through its number, and outline the track
squares it counted.

#### Scenario: A clue as long as its line

- **WHEN** a hint is asked for on the 8×8 Normal board
  `zn5CbApAb,5,8,8,7,4,S4,3,3,2,3,4,4,5,S8,8,8` with nothing marked
- **THEN** the first step is about the sixth row, whose clue is 8: "This row
  needs 5 more track squares by its number and has only 5 open, so each ringed
  square must carry track."

### Requirement: Hint: The Tracks hint tries a square's sides, then the clues, then the loop

`hint` SHALL take the first firing of the ladder `tracks.description.yaml`
states, and begin again after each: a square's sides first, which hold back
every technique after them; then a line's count; then a loop or an early
finish; then the techniques above Easy, a loose end only once nothing else
fires.

#### Scenario: A loose end waits for every other technique

- **WHEN** a loose end could run on and another technique also fires
- **THEN** the hint takes the other technique first

#### Scenario: A dealt board's first steps

- **WHEN** a hint is asked for on the 8×8 Normal board
  `zn5CbApAb,5,8,8,7,4,S4,3,3,2,3,4,4,5,S8,8,8` with nothing marked
- **THEN** its first steps count the lines whose numbers are 8
- **AND** only then does a step lay track through a square with two sides
  blocked, since no square had two until those lines were filled

### Requirement: Look: Tracks renders rails, clues, drag previews and the completion flash

The game SHALL render, with no gutter and a one-tile margin holding the line
numbers and the A and B labels: straight rails drawn with sleepers, curved
rails, no-track crosses on squares and edges, the in-progress drag as the marks
it would make, row and column numbers (red on a clue error), the cursor
highlight, and the completion flash.

#### Scenario: A completed row clue turns red when over-filled

- **WHEN** a row holds more track cells than its clue
- **THEN** that row's clue number renders in the error color

#### Scenario: A drag preview shows provisional pieces

- **WHEN** a left-drag is in progress over blank cells
- **THEN** the covered cells show the track bed

## ADDED Requirements

### Requirement: Controls: A Tracks mark clears under either button

A click on a square or an edge that holds a mark of the other button's SHALL
clear it: the right button takes a rail up, and the left button takes a cross
away. No rail SHALL be laid beside a square marked no track, and no square that
holds a rail SHALL be marked no track.

#### Scenario: The right button on a rail

- **WHEN** the player right-clicks a rail they laid
- **THEN** the rail is taken up

## REMOVED Requirements

### Requirement: Generation: A stalled bare Tracks board goes on to clue-laying

**Reason**: The engine's deal adds givens to a bare board until the tier's gate
passes, for every game; "A Tracks deal lays its track by construction" states
what Tracks' deal does.

**Migration**: None; no player-visible behavior depends on it.
