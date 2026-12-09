## MODIFIED Requirements

### Requirement: Rules: Same Game removes connected groups, scores, and compacts

A move SHALL remove one group, two or more squares of one color joined to
the square it names (the group's first, in reading order), adding
`max(0, n − sub)²` to the score for `n` squares and `sub` of 1 or 2. The
squares above SHALL fall, and the columns left empty close up to the left. A
move naming an empty or lone square SHALL be refused.

#### Scenario: Removing a group scores and compacts

- **WHEN** the group of 3 squares in the middle row of `3x3c3s1:1,1,2,3,3,3,1,2,2`
  is removed
- **THEN** the score is `(3 − 1)² = 4`, and the squares above have fallen to
  the bottom row

#### Scenario: A column that is emptied closes up

- **WHEN** the 2s of `3x3c3s2:2,3,1,2,2,3,2,1,3` are removed, which empties
  the first column
- **THEN** the other columns have moved left, and the 3 above the removed
  square in the second column has fallen onto the 1 below it

#### Scenario: An index off the grid is refused

- **WHEN** a removal names a square off the grid, an empty one, or one with no
  square of its color beside it
- **THEN** the move is refused

### Requirement: Params: Same Game refuses params it cannot deal

The colors field SHALL refuse fewer than three colors and more than nine, the
scoring system SHALL be one of its two, and a grid of fewer than two squares
SHALL be refused. A game ID's desc SHALL still load with any count of colors
it holds.

#### Scenario: Two colors, and one square

- **WHEN** the engine's params check is given two colors, or a `1×1` grid
- **THEN** it answers "No. of colors must be at least 3." for the first, and
  "The number of squares must be at least 2." for the second

#### Scenario: Ten colors, and a third scoring system

- **WHEN** the engine's params check is given ten colors, or `3x3c3s3`
- **THEN** it answers "No. of colors must be at most 9." for the first, and
  "Scoring system must be one of (n-1)², (n-2)²." for the second

### Requirement: Description: Same Game refuses a board that can never be cleared

Loading SHALL refuse a board with squares left and no two of one color side by
side, and a board on which a square is the only one of its color, as having no
solution. A dealt board with a move SHALL load whether or not it can be
cleared, and a game played until no move is left SHALL open from its save.

#### Scenario: A board with no move

- **WHEN** the game ID `3x3c3s2:1,2,1,2,3,2,3,1,3` is opened, which has three
  squares of every color and no two alike touching
- **THEN** it is refused with `DESC_NO_SOLUTION`
- **AND** it is refused alike under the other scoring, as `3x3c3s1`

#### Scenario: A lone tile of a color

- **WHEN** a board holds exactly one square of some color
- **THEN** it is refused, since a removal takes two or more of one color

#### Scenario: A board with one move

- **WHEN** the game ID `3x3c3s2:1,1,2,2,3,2,3,1,3` is opened, on which one
  pair touches
- **THEN** it loads

#### Scenario: A game played until it is stuck

- **WHEN** a player removes the 1s of `4x2c3s2:1,1,2,2,3,1,1,3`, leaving no move, and the game is saved and opened again
- **THEN** it opens on the stuck position, and Undo brings the group back

### Requirement: Solver: Same Game's Solve empties the board

Same Game SHALL have a Solve: the removals of a line that clears the board,
played from where a search finds one for the player's position, or else from the
board as dealt. It SHALL refuse a board no search clears.

#### Scenario: Solve from a dealt board

- **WHEN** a player asks for the solution of a dealt board
- **THEN** the removals of the line are made, and the board is cleared

#### Scenario: Solve from a lost position

- **WHEN** the player's position cannot be cleared and the dealt board can
- **THEN** Solve starts again from the dealt board and clears it

### Requirement: Controls: A first click in Same Game selects the group

A press on a square that has a group SHALL select the group, the squares of its
color joined to it, as no move: selecting adds no step to Undo. A press on an
empty square, or on a square with no square of its color beside it, SHALL select
nothing and let go of what was selected. The selection SHALL be let go by every
change of the board.

#### Scenario: A lone tile cannot be selected

- **WHEN** a square with no square of its color beside it is pressed
- **THEN** nothing is selected and no move is made

#### Scenario: The selection clears across a move

- **WHEN** a removal is made
- **THEN** no group is selected

### Requirement: Controls: A second click on the selection removes it

Pressing again on the selection with the left button, or the cursor's select key
on it, SHALL remove the group. Pressing it with the right button, or the cursor's
second select key, SHALL let go of it. The cursor SHALL wrap round the edges of
the board.

#### Scenario: First click selects, second click removes

- **WHEN** a square with a group is pressed, and then pressed again
- **THEN** the first press selects the group and the status bar says how many
  squares it holds and what removing it scores
- **AND** the second removes it

#### Scenario: A right-click on the selection drops it

- **WHEN** a selected square is pressed with the right button
- **THEN** nothing is selected

#### Scenario: The cursor wraps

- **WHEN** the cursor is on the first column and moves left
- **THEN** it stands on the last column

### Requirement: Status bar: Same Game's status bar shows the score

The status bar SHALL read `Moves: N   Score: S` and, while a group of `K`
squares is selected, `Moves: N   Score: S   Selected: K (P)` where `P` is what
removing it would score. On a board with squares left and no move it SHALL add
`Stuck: M`, the count of boards the player has got stuck, once there is one.

#### Scenario: A selection shows what it is worth

- **WHEN** a group of 3 squares is selected on a board scored `(n-1)²`, the
  score being 0 and no move made
- **THEN** the status bar reads `Moves: 0   Score: 0   Selected: 3 (4)`

#### Scenario: A stuck board says so

- **WHEN** a removal leaves squares and no two of one color side by side
- **THEN** the status bar says `Stuck: 1`, and Undo and Redo leave the count

## REMOVED Requirements

### Requirement: Rules: A Same Game board with no move left is impossible, not lost

**Reason**: a board with squares left and no move is lost, like every board
whose game counts the boards the player got stuck on. The player undoes out of
it, as out of any lost board, and the timer is held as on all of them.

**Migration**: `status` is `"lost"` where it was `"ongoing"` with `impossible`
set; the status bar counts it (`Stuck: M`) where it said `Cannot move!`.

### Requirement: Look: Same Game's flash lifts the field and leaves the tiles

**Reason**: the board with squares left and no move is a lost board, and
blinks as every lost board does; the flash of a cleared board is the engine's.

**Migration**: the lift of the whole field on two lit beats is gone; the
blink is three beats of 0.3 s in the error color (`ADDED`, below).

## ADDED Requirements

### Requirement: Rules: A Same Game board with no move left is lost

`status` SHALL return `"lost"` for a board with squares left and no two of one
color side by side, `"solved"` for an empty board, and `"ongoing"` otherwise. A
lost board SHALL take no move, its hint SHALL refuse as a dead end, and Undo
SHALL bring the board back.

#### Scenario: Clearing the last squares wins

- **WHEN** a removal empties the final squares
- **THEN** `status()` returns `"solved"`

#### Scenario: A stuck board is lost

- **WHEN** a removal leaves squares and no two of one color side by side
- **THEN** `status()` returns `"lost"`, and a press does nothing

### Requirement: Look: A cleared Same Game board sweeps, a stuck one blinks

The completion flash, on a cleared board, SHALL sweep the field's cells, fill a
lit cell with a flash color and leave the margin inside the frame at rest. A
board with squares left and no move is a lost board, and SHALL blink as every
lost board does, on the removal that leaves it and on its Redo: three beats of
0.3 s in the error color over the field.

#### Scenario: A cleared board

- **WHEN** the last tiles are removed and frames of the flash are drawn
- **THEN** the first lit cell is the bottom-left one, every cell is lit on some
  frame, and the margin is never lit

#### Scenario: A removal that leaves no move

- **WHEN** a removal leaves squares and no move
- **THEN** the field blinks in the error color for three beats, and the squares
  keep their colors
