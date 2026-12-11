# cube Specification

## Purpose
Cube, the puzzle of rolling a solid across a grid to gather every painted square
onto its faces in as few moves as possible. This capability specifies the
params encoding, how a roll turns the solid and exchanges paint with the grid,
when the board is solved, and how the arena, the solid and its roll are drawn.

## Requirements

### Requirement: Rules: A Cube board is a solid on an arena of painted squares

A Cube board SHALL be a polyhedron on a tiled arena, rolled around it to
collect paint from painted grid squares onto the solid's faces. A generated
board SHALL paint a non-empty set of squares and start the solid on a square
with no face painted.

#### Scenario: A generated board is winnable and starts unsolved

- **WHEN** a new game is created from any preset
- **THEN** the solid is placed on a start square, a non-empty set of blue
  squares is painted, and the initial state reports a not-completed status

### Requirement: Rules: Cube roll moves transform orientation and swap paint

A roll SHALL move the solid to the destination square, tipped onto a new
resting face, and SHALL exchange paint between the destination square and the
face that lands on it, except that a solid with every face painted SHALL roll
without exchanging paint.

#### Scenario: Rolling tips the solid onto a new face

- **WHEN** a cube on an inner square of a 4×4 arena is rolled right and then
  left
- **THEN** the first roll takes it to another square and the second brings it
  back to the square it left
- **AND** every face's paint is as it was, the two exchanges having been with
  one square

### Requirement: Rules: Cube is solved exactly while every face is painted

The game SHALL be reported solved exactly while every face of the solid is
painted, and the move count SHALL keep counting every roll.

#### Scenario: A finished solid keeps rolling

- **WHEN** a solid with every face painted is rolled again
- **THEN** no paint is exchanged, the game is still reported solved, and the
  move count rises by one

### Requirement: Params: Cube params are a solid and two dimensions

Params SHALL be `solid` (one of tetrahedron, cube, octahedron, icosahedron),
`d1` and `d2`, encoded `<t|c|o|i><d1>x<d2>`. Decoding SHALL accept a string
with no leading solid letter, which keeps the default solid, and one with no
`x<d2>`, where `d2` SHALL default to `d1`.

#### Scenario: Params round-trip and lenient decode

- **WHEN** params `{ solid: cube, d1: 4, d2: 4 }` are encoded
- **THEN** the result is `c4x4`
- **AND** decoding `c4x4`, `4x4`, and `4` all yield well-formed params with
  `d2` defaulting to `d1` when the `x<d2>` segment is absent

### Requirement: Params: Cube refuses a grid too small for its solid

`validateParams` SHALL refuse a grid of squares with a dimension below 2 and a
grid of triangles with both dimensions 0. It SHALL refuse a grid with fewer
squares of a kind than the solid has faces to land on them, a tetrahedron's
faces landing on four kinds of triangle and an octahedron's on the two that
point up and down, and a grid that leaves no unpainted square to start on.

#### Scenario: A grid one square wide

- **WHEN** `c1x4`, the cube's preset with its width changed, is checked
- **THEN** it is refused with "Both grid dimensions must be greater than one."

#### Scenario: Too few triangles for the octahedron

- **WHEN** `o2x0`, the octahedron's preset with its second dimension changed,
  is checked
- **THEN** it is refused with "The grid is too small to place all the painted
  squares.", a triangle of four having one that points up for four faces

### Requirement: Params: Cube's square grid turns and its triangle grids do not

`transposeParams` SHALL exchange `d1` and `d2` for the cube, whose grid is
`d1` squares wide and `d2` high, and SHALL return `null` for the
tetrahedron, octahedron and icosahedron, because a triangle grid with its
numbers exchanged is the same patch upside down, drawn the same size, and no
grid of the game is one turned on its side.

#### Scenario: A cube grid turns

- **WHEN** `transposeParams` is asked to turn a cube grid four wide and six
  high
- **THEN** it returns a grid six wide and four high

#### Scenario: A triangle grid is never turned

- **WHEN** `transposeParams` is asked to turn a tetrahedron, octahedron or
  icosahedron grid
- **THEN** it returns `null`

### Requirement: Description: Cube descriptions are a hex mask of the painted squares and a start square

A Cube description SHALL be the painted squares as uppercase hex digits, then
a comma and the start square in decimal. The squares SHALL be taken in the
arena's order, four to a digit with the first in the high bit, and the last
digit's unused low bits SHALL be clear. `newState` SHALL refuse any other
character, a set unused bit, a mask of the wrong length and a start square
outside the arena. It SHALL read a start square that is painted as any other.

#### Scenario: The board the first preset deals

- **WHEN** `3905,6` is read for `c4x4`
- **THEN** squares 2, 3, 4, 7, 13 and 15 are painted, counting from 0 along
  the rows, and the solid starts on square 6

#### Scenario: A start square that is painted

- **WHEN** `3905,2`, the first preset's board with its start square changed,
  is opened for `c4x4`
- **THEN** it loads, the solid standing on painted square 2 with no face
  painted

#### Scenario: A last digit with bits to spare

- **WHEN** `E38,4` is read for `c3x3`, whose nine squares take three digits
- **THEN** the top and bottom rows are painted, the `8` painting the ninth
  square alone
- **AND** `E39,4`, the same with its last digit changed, is refused for the
  `9`

#### Scenario: A start square off the arena

- **WHEN** `3905,16`, the first preset's board with its start square changed,
  is read for `c4x4`
- **THEN** it is refused as holding a number out of range

### Requirement: Description: Cube numbers its arena from the top, a band's downward triangles first

A description's mask and start square SHALL count the arena's squares from 0.
A grid of squares SHALL be counted row by row from the top left. A grid of
triangles SHALL be counted band by band from the top, and within a band the
triangles that point down from left to right and then the ones that point up.

#### Scenario: A board the tetrahedron's preset deals

- **WHEN** `9048,4` is read for `t1x2`, thirteen triangles in bands of three,
  five and five
- **THEN** triangles 0, 3, 9 and 12 are painted: the top band's one downward
  triangle, the second band's first, the middle one of the third band's three,
  and the third band's last upward triangle, which the `8` paints alone
- **AND** the solid starts on triangle 4, the second band's second downward
  one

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

### Requirement: Solver: Cube's Solve rolls a line that finishes the board

Cube SHALL have Show solution. It SHALL plan rolls with the hint's planner
from the position on display until every face is painted, and play them as
one move whose animation rolls the solid along the line one roll after
another. The line need not be the shortest. Where the planner cannot reach
the finish, Solve SHALL refuse and change nothing.

#### Scenario: A long line plays quicker

- **WHEN** the line is too long to play in five seconds at a roll's own pace
- **THEN** each roll is quickened so the whole line takes five seconds

#### Scenario: One undo takes the line back

- **WHEN** the player undoes after Show solution
- **THEN** the board returns to where Show solution was pressed

#### Scenario: Solve finishes a dealt board

- **WHEN** Show solution is pressed on a freshly dealt board of any preset
- **THEN** the solid rolls along a line of rolls and the board is solved

#### Scenario: Solve carries on from where the player is

- **WHEN** the player has rolled some way, putting paint down, and presses
  Show solution
- **THEN** the line starts from where the solid stands and the board is
  solved

#### Scenario: The line plays one roll after another

- **WHEN** the board is drawn partway through Solve's move, or partway
  through undoing it
- **THEN** the frame is the one a single roll of the line draws at that point
  of it

#### Scenario: A planner that stops short refuses

- **WHEN** the planner's allowance runs out before the finish
- **THEN** Solve plays no move

### Requirement: Controls: A Cube move is one of four orthogonal rolls

A move the player makes SHALL be a roll in one of the four orthogonal
directions, and Show solution's move a line of such rolls. Input SHALL produce
only those four on a square grid. On a triangular grid input SHALL also accept
the four diagonal directions, each resolving to the orthogonal roll over the
same edge of the current square, so a stored roll is always one of the four.

#### Scenario: Direction set depends on grid topology

- **WHEN** input is interpreted on a square-grid board
- **THEN** only the four orthogonal roll directions are produced
- **AND** on a triangular board the diagonal directions are also available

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

### Requirement: Hint: Cube has a hint that says what each roll collects

Cube SHALL have a hint on every board its generator deals within the hint's
reach, and SHALL say plainly where a board is beyond it. Each step SHALL offer
a roll, mark where it goes, and say what it does toward collecting the blue
squares.

#### Scenario: A hint on a dealt board

- **WHEN** a player presses Hint on a freshly dealt Cube board of the default
  size
- **THEN** a step names a roll, marks the square it rolls to, and says what it
  collects or sets up

#### Scenario: A hint asked again after every roll still finishes

- **WHEN** a player on any preset takes only the first roll of each hint and
  asks again, from the opening or from a position they wandered into
- **THEN** the rolls finish the board, since every hinted roll lowers a
  number the hint measures

#### Scenario: Paint that must go down is said to

- **WHEN** no painted square can be picked up without first putting paint
  down
- **THEN** the step says so, and rings the square the paint goes on

### Requirement: Status bar: Cube's status bar reads the count of rolls

`statusbarText` SHALL read `Moves: ` and the number of rolls that led to the
position on display.

#### Scenario: An undone roll is not counted

- **WHEN** three rolls are made and the last is undone
- **THEN** the status bar reads `Moves: 2`

### Requirement: Look: Cube draws the solid in projection and animates a roll

The Cube `redraw` SHALL draw the solid projected to two dimensions with its
isometric shear and back-face culling. It SHALL draw a roll animation
interpolating the solid's orientation from the previous square to the current
one over the roll duration.

#### Scenario: A roll animates between squares

- **WHEN** a roll move has just executed and `redraw` runs mid-animation
- **THEN** the solid is drawn at an interpolated orientation between its
  previous and current squares, settling exactly on the destination square at
  animation end

### Requirement: Look: Cube draws its arena as a quiet surface under a lifted solid

`redraw` SHALL draw a plain square of the arena as the collection's cell
surface and the line between two squares as the surface's grid line, so the
arena stands a step off the board and no line of it is heavier than a grid
line. A painted square SHALL be the collection's color for a thing the player
carries, the theme pair's first member, inside the same grid line.

#### Scenario: Plain squares are surface and painted squares are the pair's first color

- **WHEN** a fresh board is drawn
- **THEN** each plain square is filled with the cell surface and each painted
  square with the color of a thing carried, all outlined in the surface's grid
  color

### Requirement: Look: Cube draws the solid as the one object on the board

The solid SHALL be drawn as the one object on the board: a plain face on the
collection's lifted surface, a face that has picked up a square in the same
color as a painted square, and its edges in ink.

#### Scenario: The solid stands off the arena

- **WHEN** a fresh board is drawn
- **THEN** the solid's plain faces are filled with the lifted surface and
  outlined in ink

### Requirement: Look: Cube's win flash sweeps the squares of the arena

The elements Cube's win flash lights SHALL be the squares of the arena, square
or triangular. The solid SHALL be drawn over the arena as on any other frame.

#### Scenario: A triangular arena

- **WHEN** a board of a solid with triangular faces is won and frames of its
  flash are drawn from start to end
- **THEN** the first triangle lit is the one whose center is furthest to the
  bottom left, and every triangle of the arena is lit at some frame
