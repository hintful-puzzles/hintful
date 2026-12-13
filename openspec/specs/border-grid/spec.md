# border-grid Specification

## Purpose

The half-grid edge geometry of a square grid: which edge a press or the
keyboard cursor addresses on a board whose answer is on the edges between
squares. The fill engine's edge answer aims with it; what a born game does
with an edge is `described-fill-game`'s.

## Requirements

### Requirement: A press addresses the nearest interior edge

On a board whose answer is on the edges between squares, a press inside a
square SHALL address the one of that square's four edges nearest the
pointer, and every point inside a square SHALL resolve to exactly one edge:
a point equally near two SHALL take the upper or lower edge before a side
one, and the lower or right edge before its opposite. A press outside the
grid, or one whose nearest edge is on the grid's rim, SHALL address no
edge.

#### Scenario: A press beside the rim makes no move

- **WHEN** the player presses inside a corner square, nearer one of its
  outer edges than either of its inner ones
- **THEN** no edge is addressed, so the press makes no move

#### Scenario: A press at a square's exact middle

- **WHEN** the player presses at the exact middle of a square
- **THEN** the edge below it is addressed

### Requirement: The keyboard cursor moves by half a cell

The cursor on such a board SHALL stand on half-cell coordinates: `(2x+1,
2y+1)` is the center of square `(x, y)`, a position with one even
coordinate is the edge between two squares, and one with both even is a
corner. An arrow key SHALL show the cursor and move it half a cell, held
within `[1, 2w-1]` by `[1, 2h-1]`, so it never rests on the rim. The cursor
SHALL address the edge it rests on, and nothing on a center or a corner.

#### Scenario: Select on a center does nothing, and one step on reaches an edge

- **WHEN** the shown cursor rests on the center of a square that is not in
  the last column, and Enter is pressed
- **THEN** no move is made
- **AND WHEN** the right arrow and then Enter are pressed
- **THEN** the edge on that square's right is addressed

#### Scenario: The cursor names an edge on a half-cell only

- **WHEN** the cursor rests on an edge between two squares, on a square's
  center, and on a corner
- **THEN** it addresses that edge, then nothing, then nothing

#### Scenario: An arrow at the limit stays inside the rim

- **WHEN** the cursor is walked ten steps in each direction from the middle
  of a 3×3 board
- **THEN** it stops at the limit on that axis, and the other axis does not
  drift
