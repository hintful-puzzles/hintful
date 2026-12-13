## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: A border-grid game takes the mechanic from the engine and owns no copy

**Reason**: Palisade and Separate, its games, are born from their
descriptions: what they share is the fill engine's answer on the edges
(`described-fill-game`), and `border-grid.ts` keeps only the edge geometry.

**Migration**: None.

### Requirement: A cell holds its four edges in one byte, and an edge is on both its cells

**Reason**: A born game holds a value an edge (`described-fill-game`); no
game stores the border byte.

**Migration**: None.

### Requirement: Each button cycles an edge between its own state and undecided

**Reason**: A born game's buttons are its `play.values`, cycled by the fill
engine's click.

**Migration**: None.

### Requirement: A drag along a line of edges repeats the press

**Reason**: A drag over edges is the fill engine's sweep, which takes an
edge near its middle by the geometry's `edgeSweepReach`
(`described-fill-game`).

**Migration**: None.

### Requirement: The board reddens an edge beside a group joined past the region size

**Reason**: A born game's live errors are its rules' (`described-fill-game`),
read with a closed group's open edges as none (`play.closed`).

**Migration**: None.

### Requirement: The board reddens a wall beside an undersized region and a wall that divides nothing

**Reason**: As above: the rules' live errors.

**Migration**: None.

### Requirement: The shared renderer does not know which game is drawing

**Reason**: The border-grid renderer is gone; every born game draws through
the fill engine's tile.

**Migration**: None.

### Requirement: The games' move formats stay independent

**Reason**: A born game's move is the fill engine's.

**Migration**: None.

### Requirement: A game adopting the border-grid input adopts its look

**Reason**: The input and the look are both the fill engine's.

**Migration**: None.

### Requirement: Border-grid games share the hint's notation layer

**Reason**: The border-grid hint layer is gone; a born game's hint marks
are the fill engine's.

**Migration**: None.

### Requirement: A hinted edge's step is completed by the edit that sets it

**Reason**: A born game's keep-track verdict is the fill engine's.

**Migration**: None.

### Requirement: An edge a hint decides is drawn as what it must become

**Reason**: The fill engine draws a ringed edge so (`engine/fill/render/
hint.ts`, `docs/hints-marks.md`), for every born game on the edges.

**Migration**: None.
