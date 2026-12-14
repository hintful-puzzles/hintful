## MODIFIED Requirements

### Requirement: Rules: Path's board and what solves it

The board SHALL be a grid of squares, some holding a number, and a mark on every edge between two squares that share a side: nothing, a line or a cross. Under the Pairs ruleset each number SHALL be on exactly two squares, and the puzzle SHALL be solved when every square has its lines, one on a numbered square and two on any other, and every line runs between two like numbers. Crosses SHALL count for nothing in the verdict.

#### Scenario: Joining every pair through every square wins

- **WHEN** on `4x3de:1_2_1c2e` the answer's lines are drawn
- **THEN** the game's status is solved

#### Scenario: A board one line short does not win

- **WHEN** on the same board every one of those lines but one is drawn
- **THEN** the game's status is ongoing

### Requirement: Rules: A mistake is a line the answer lacks or a cross on one it has

Check & Save SHALL flag a line on an edge where the answer has none, and a cross on an edge where the answer has a line. An edge with nothing on it SHALL never be flagged.

#### Scenario: A wrong line is flagged

- **WHEN** on `4x3de:1_2_1c2e` a line is drawn from the lower 2 rightward
- **THEN** Check & Save flags that edge and nothing else

### Requirement: Rules: The Path ruleset joins the numbers in order with one line

Under the Path ruleset each number 1 to K SHALL be on exactly one square. The puzzle SHALL be solved when one line runs from 1 to K through every square, passing the numbers in order: the first and last numbered squares take one line, and every other square two.

#### Scenario: A line out of order does not win

- **WHEN** on `4x3zde:1f2_3b4` every square has its lines but the line passes the 3 before the 2
- **THEN** the game's status is ongoing

#### Scenario: The line through the numbers in order wins

- **WHEN** on `4x3zde:1f2_3b4` one line is drawn from the 1 through every square to the 4, meeting the 2 and then the 3
- **THEN** the game's status is solved

### Requirement: Description: A Path number is on one square, and walls follow a comma

Under Path, a description SHALL give each number from 1 to its highest once, the highest at least 2. Under either ruleset, the numbers MAY be followed by a comma and the walls, as the engine's list of walls and gaps over the edges in their numbered order. A wall's edge SHALL start crossed, and no move SHALL change it.

#### Scenario: A repeated number is refused under Path

- **WHEN** `1f2_3b3` is loaded at 4x3 under Path
- **THEN** it is refused

#### Scenario: A wall loads crossed and round-trips

- **WHEN** `1f2_3b4,jf` is loaded at 4x3 under Path
- **THEN** the edge under the top row's second square is a wall holding a cross, and the description encodes back to `1f2_3b4,jf`

### Requirement: Description: A Pairs size too small for a tier is refused

A Pairs board SHALL be refused when dealt at a tier no board the generator lays at that size needs: Normal on a 3x3, 3x4 or 3x5; Tricky up to 4x5; Unreasonable on a 3x3, 3x4, 3x5 or 4x4. A board arriving with its desc at such a tier SHALL still open.

#### Scenario: A 4x4 Unreasonable deal is refused

- **WHEN** a Pairs board is dealt at 4x4 Unreasonable
- **THEN** it is refused, saying no 4x4 Pairs puzzle is Unreasonable

### Requirement: Controls: A drag draws a line through the squares it passes

A press and drag with the left button SHALL draw a line along each edge between the squares it passes, a rook move at a time, keeping the lines already there, as the engine's line drag does, and taking back the steps it retraces over its end. A drag from a line's loose end that passes only edges holding lines SHALL take them up. It SHALL stop where an edge is crossed or where its line would give a square more lines than it takes. A left click near an edge SHALL draw or remove its line.

#### Scenario: A drag draws a line

- **WHEN** on `4x3de:1_2_1c2e` the left button is pressed on the top 2, dragged down one square and right one square, and released
- **THEN** lines are drawn on the two edges passed, and the move is one step of Undo

#### Scenario: A drag along a line and past its end carries it on

- **WHEN** a drag starts along a line the player has drawn and goes on past its end
- **THEN** the line is kept and carried on along the drag, not taken up

### Requirement: Controls: The keyboard draws, crosses and walks

The arrows SHALL move a cursor over the squares. Enter SHALL start a line at the cursor, the arrows SHALL carry it as a drag carries one, and Enter again SHALL draw it; Space, Escape, Backspace and Delete SHALL abandon it. Ctrl with an arrow SHALL draw or remove the line in that direction and move the cursor along it, and with Shift as well the cursor SHALL stay; Shift alone with an arrow SHALL cross out or clear that edge. A modified arrow on a hidden cursor SHALL only show it.

#### Scenario: Enter, two arrows and Enter draw a line

- **WHEN** on `4x3de:1_2_1c2e` Enter shows the cursor on the top-left 1, Enter starts a line, Down twice carries it, and Enter draws it
- **THEN** lines are drawn on the two edges under the top-left 1
