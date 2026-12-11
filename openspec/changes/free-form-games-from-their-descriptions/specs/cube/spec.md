## ADDED Requirements

### Requirement: Description: A Cube description with too little paint does not load

`hasNoSolution` SHALL hold for a board whose painted squares and painted faces
together number fewer than the solid's faces, so such a description does not
load: a roll moves paint between a square and a face and never makes or loses
any. A board with paint to spare SHALL load, since it can be finished.

#### Scenario: Five painted squares for six faces

- **WHEN** `3904,6`, the first preset's board with its fourth digit changed to
  leave five squares painted, is opened for `c4x4`
- **THEN** it reads as a description and is refused as a puzzle with no
  solution

#### Scenario: A seventh painted square

- **WHEN** `3915,6`, the first preset's board with its third digit changed to
  paint a seventh square, is opened for `c4x4`
- **THEN** it loads

## MODIFIED Requirements

### Requirement: Controls: A click rolls the solid toward the pointer

A left click SHALL roll the solid across the side of its square that faces the
pointer, judged from the square's center: one of four sides on a square, split
along its diagonals, and one of three on a triangle. A click exactly on that
center, and a roll across a side with no square beyond it, SHALL do nothing.
The right button SHALL click as the left does, as in every game with no
second action.

#### Scenario: A click far from the solid

- **WHEN** the solid stands on a square grid and the square two rows above it
  and one column to its right is clicked
- **THEN** the solid rolls one square up

#### Scenario: A click past the edge

- **WHEN** the solid stands in the leftmost column and the board's margin to
  its left is clicked
- **THEN** nothing moves and no move is made

### Requirement: Controls: The arrows and the numeric keypad roll the solid

The arrow keys, and `8`, `2`, `4` and `6` on the numeric keypad, SHALL roll
the solid up, down, left and right. A triangle has no roll toward its point,
and that key SHALL do nothing there. On a triangle the keypad's `7`, `9`, `1`
and `3` SHALL roll too: the two that lean toward the triangle's flat side roll
across it, and the other two roll left and right. On a square those four
SHALL do nothing. The main row's digits SHALL roll as the keypad's.

#### Scenario: A triangle pointing down

- **WHEN** the solid stands on a triangle whose flat side is its top
- **THEN** `7` and `9` each roll it up across that side, `1` rolls it left and
  `3` right, and the Down arrow does nothing

#### Scenario: A diagonal on the cube's grid

- **WHEN** the keypad's `7` is pressed on a grid of squares
- **THEN** nothing moves

#### Scenario: A digit of the main row

- **WHEN** the main row's `8` is pressed on a grid of squares
- **THEN** the solid rolls up, as the keypad's `8` rolls it

## REMOVED Requirements

### Requirement: Description: A Cube description loads only with exactly a solid's worth of paint

**Reason**: a board with paint to spare can be finished, so it loads; only a
board with too little paint is refused, which the requirement "Description: A
Cube description with too little paint does not load" states.
