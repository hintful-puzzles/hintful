# path Specification

## Purpose
Path, Nikoli's Numberlink: join each pair of like numbers with lines that
never cross or branch and fill every square. This capability specifies what is
the game's own: its rules and description format, a ladder whose Easy rung
and bounded look-ahead prove every dealt board has one answer, the
generator over upstream's `path.c` that it gates, the drag that draws lines,
and a hint that walks its look-ahead on the board. Upstream's `path.c` was a
generator with no solver and no game; what every game shares is in the engine
capabilities.

## Requirements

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

### Requirement: Rules: Path comes first of the two rulesets

Path and Pairs SHALL be the game's two rulesets, in that order, in the Custom dialog's "Game mode", the Type menu's sections and the help page's list of rules.

#### Scenario: The menu opens on Path

- **WHEN** the Type menu is opened
- **THEN** its first section is Path's

### Requirement: Params: Path's params are its declared codec's

The params SHALL be the width, the height, the ruleset and the tier, written `<w>x<h>[z]d<tier letter>`: `z` for the Path ruleset and nothing for Pairs, so a string written before the game had rulesets decodes to Pairs, and the tier letters `e`, `n`, `t` and `u`. The tier SHALL be written only in the full form; a string without it SHALL decode to Normal. Width and height SHALL each be at least 3.

#### Scenario: A params string round-trips

- **WHEN** `6x4de` is decoded and encoded in full
- **THEN** the result is `6x4de`

#### Scenario: Tricky round-trips

- **WHEN** `10x10dt` is decoded and encoded in full
- **THEN** the result is `10x10dt`

#### Scenario: The Path ruleset round-trips

- **WHEN** `6x6zdt` is decoded and encoded in full
- **THEN** the result is `6x6zdt`, and `6x6dt` decodes to Pairs

### Requirement: Description: The numbers in reading order

A description SHALL be the squares in reading order: each number in decimal, with `_` between two numbers on squares side by side in that order, and each run of squares without a number a letter, `a` for one up to `z` for 26. The numbers SHALL run from 1 with no gap; under Pairs each SHALL be on exactly two squares, and a description that breaks either SHALL be refused.

#### Scenario: A board loads from its description

- **WHEN** `1_2_1c2e` is loaded at 4x3
- **THEN** the top row holds 1, 2, 1 and a blank square, and the 2s' second square is the third of the second row

#### Scenario: A number on one square is refused

- **WHEN** `1_2_1c3e` is loaded at 4x3
- **THEN** it is refused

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

### Requirement: Generation: A Path board is one path, its numbers and walls stripped

A Path board SHALL be dealt only where it needs exactly the tier asked for. The 1 and the highest number SHALL sit on the ends of a path through every square, and every wall SHALL lie on an edge that path does not take, and be one the board needs at its tier with the numbers it has.

#### Scenario: A dealt Path board has one answer

- **WHEN** a 5x5 board is dealt under Path
- **THEN** a search that walks every path from the 1 finds exactly one answer

### Requirement: Generation: A tier is the rung, or the search, a board needs

A board below Unreasonable SHALL be dealt only where the ladder finishes it. An Easy board SHALL be finished by the Easy rung alone; a Normal board SHALL need the Normal rung, and a Tricky board the Tricky rung, at least once. An Unreasonable board SHALL be one the ladder does not finish and a search proves has one answer. Under Pairs, no path of a dealt answer SHALL be a straight line of four squares or more, or touch itself except along its line.

#### Scenario: A Normal board needs the Normal rung

- **WHEN** a board is dealt at Normal
- **THEN** the Easy rung alone does not finish it, and with the Normal rung it does

#### Scenario: A Tricky board needs the Tricky rung

- **WHEN** a board is dealt at Tricky
- **THEN** the ladder capped at Normal does not finish it, and uncapped it does

#### Scenario: An Unreasonable board needs a search

- **WHEN** a board is dealt at Unreasonable
- **THEN** the ladder does not finish it, and the search finds exactly one answer

### Requirement: Solver: An edge a player sees is closed counts as closed

The ladder SHALL count an edge as closed when it is crossed, when a square beside it has all its lines, or when a line on it would join two different numbers, on its squares or at the ends of the lines through them, and no rung SHALL decide such an edge.

#### Scenario: An edge between two numbers' lines is never a step

- **WHEN** the line from a 2 and the line from a 3 end on squares side by side
- **THEN** no hint step asks for a cross on the edge between them

### Requirement: Solver: Solve plays the answer the ladder finds

Solve SHALL draw the answer's lines over the whole board, from the numbers as dealt, and take every other mark off. Where the ladder stops short, the answer SHALL come from a search over the ladder, so an Unreasonable board, and one dealt at Normal or Tricky before their rungs became Checks, has Solve and the mistake check.

#### Scenario: Solve finishes a board

- **WHEN** Solve is pressed on any dealt board
- **THEN** the game's status is solved

#### Scenario: A board dealt before the Checks opens at Unreasonable

- **WHEN** `6x6zdt:b3d5g2e4d1c6e,nzpb`, dealt at Tricky by the lookahead, is opened
- **THEN** it opens as Path: 6x6 Unreasonable, and Solve finishes it

### Requirement: Solver: Path counts an out-of-order join and a loop as closed

Under Path, the ladder SHALL count an edge as closed when a line on it would join two pieces whose numbers nearest the meeting ends are not one apart, or would join a piece to itself.

#### Scenario: The 3's line cannot meet the 5's

- **WHEN** the line from a 3 and a line whose nearest number is the 5 end on squares side by side
- **THEN** no hint step asks for a cross on the edge between them

### Requirement: Solver: The ladder and its Checks

The ladder SHALL be the description's compiled ladder, each technique checked sound, and the hint SHALL walk the same ladder. Easy SHALL fill a square whose open edges are the lines it still needs. Normal SHALL cross out an edge whose line breaks the board at once, and give a square needing two lines from three edges the third where lines on the other two would break it. Tricky SHALL weigh a square needing two lines from four edges, pair by pair.

#### Scenario: A pair that breaks settles the third edge

- **WHEN** a square needs two lines from three open edges, and lines on two of them would join the 4 to the 1
- **THEN** the third edge takes a line

#### Scenario: Four edges are weighed pair by pair

- **WHEN** a square needs two lines from four open edges
- **THEN** an edge every pair that breaks nothing shares takes a line, and an edge no such pair takes is crossed out

#### Scenario: Nothing is followed from a tried line

- **WHEN** a line would break the board only after the Easy rung fires from it
- **THEN** no rung below Unreasonable decides that edge from it

#### Scenario: A board the hand-written ladder dealt keeps its tier

- **WHEN** a board dealt at Normal or Tricky before the ladder was described is graded
- **THEN** it grades at the tier it was dealt at

### Requirement: Controls: A drag draws a line through the squares it passes

A press and drag with the left button SHALL draw a line along each edge between the squares it passes, a rook move at a time, keeping the lines already there, as the engine's line drag does, and taking back the steps it retraces over its end. A drag from a line's loose end that passes only edges holding lines SHALL take them up. It SHALL stop where an edge is crossed or where its line would give a square more lines than it takes. A left click near an edge SHALL draw or remove its line.

#### Scenario: A drag draws a line

- **WHEN** on `4x3de:1_2_1c2e` the left button is pressed on the top 2, dragged down one square and right one square, and released
- **THEN** lines are drawn on the two edges passed, and the move is one step of Undo

#### Scenario: A drag along a line and past its end carries it on

- **WHEN** a drag starts along a line the player has drawn and goes on past its end
- **THEN** the line is kept and carried on along the drag, not taken up

### Requirement: Controls: The right button crosses edges out

A right click near an edge SHALL cross it out, or clear its cross, and SHALL do nothing to an edge with a line. A right drag SHALL make every edge it passes near the middle of hold what the first one came to hold.

#### Scenario: A right click crosses an edge

- **WHEN** an open edge is right-clicked
- **THEN** it is crossed out

### Requirement: Controls: The keyboard draws, crosses and walks

The arrows SHALL move a cursor over the squares. Enter SHALL start a line at the cursor, the arrows SHALL carry it as a drag carries one, and Enter again SHALL draw it; Space, Escape, Backspace and Delete SHALL abandon it. Ctrl with an arrow SHALL draw or remove the line in that direction and move the cursor along it, and with Shift as well the cursor SHALL stay; Shift alone with an arrow SHALL cross out or clear that edge. A modified arrow on a hidden cursor SHALL only show it.

#### Scenario: Enter, two arrows and Enter draw a line

- **WHEN** on `4x3de:1_2_1c2e` Enter shows the cursor on the top-left 1, Enter starts a line, Down twice carries it, and Enter draws it
- **THEN** lines are drawn on the two edges under the top-left 1

### Requirement: Controls: A wall is the board's

No click, key or drag SHALL change a wall's edge, and a drag SHALL stop at a wall as at a cross.

#### Scenario: A click on a wall does nothing

- **WHEN** a wall's edge is clicked with either button
- **THEN** no move is made

### Requirement: Controls: A stroke from a number or along a line draws the line ahead again

A drag that begins on a number, or on a square in the middle of a line, SHALL replace the line ahead of it, to that line's end, once it lays a line: on release, each of those lines it does not lay again SHALL be taken up. Until then it SHALL change nothing. Under Path, ahead SHALL be the side the numbers rise along; under Pairs, a number's whole line, or the side away from the one number the line meets. Where that does not decide, ahead SHALL be the side the drag sets off along.

#### Scenario: A stroke from the 2 keeps the line from the 1

- **WHEN** on `4x3zde:1f2_3b4` the whole answer is drawn, and a drag from the 2 runs straight down to the 4
- **THEN** the line from the 1 to the 2 stays, every line on from the 2 is taken up, and the edge from the 2 down to the 4 is drawn

#### Scenario: A slip along the line keeps it

- **WHEN** on the same board, with the whole answer drawn, a drag from the 2 follows its line one square and is released
- **THEN** no move is made

#### Scenario: A loose line from a middle number stays

- **WHEN** on `4x3zde:1f2_3b4` a line is drawn from the 3 up toward the 2, reaching no number, and a drag from the 3 runs right to the 4
- **THEN** the line from the 3 up stays, and the drag's lines are drawn

#### Scenario: A stroke from between the 2 and the 3 redraws on through the 3

- **WHEN** on `4x3zde:1f2_3b4` the whole answer is drawn, and a drag from the middle row's second square runs down one square
- **THEN** the line from there on through the 3 to the 4 is taken up, the line back to the 2 stays, and the edge down is drawn

### Requirement: Controls: A stroke a new way from a number with room adds its line

A drag that begins on a number with fewer lines than it takes, and sets off
along none of them, SHALL replace nothing: it draws the number's missing
line, and the number's other lines stay.

#### Scenario: A stroke from the 3 toward the 2 keeps the line to the 4

- **WHEN** on `4x3zde:1f2_3b4` the line from the 3 along the bottom row to
  the 4 is drawn, and a drag from the 3 runs up one square
- **THEN** the edge up is drawn and the line to the 4 stays

### Requirement: Hint: A step rings the edges it decides and outlines what it reads

A step SHALL ring the edges it decides, drawn as the line or cross it asks for, and outline what it reads: the square of a forced step; the edges a Check tries lines on, drawn thin as lines, and where they break. A weighed step SHALL outline the edges it weighs or the square, and say what the ruled-out pairs would do. No step SHALL ask for a cross on an edge the ladder counts as closed.

#### Scenario: A forced step names its square

- **WHEN** a square with one line has one open edge left
- **THEN** the step says "The outlined square has only one edge left for its second line, so this edge must be a line." and outlines that square

### Requirement: Look: Each pair and the lines reaching it share a color

A Pairs number SHALL sit in a ring of its pair's color, from the colors that mean nothing, spread so that pairs given near each other differ where the set allows, and repeating past it. A pair's ring, disc and lines SHALL be edged in black. The ring SHALL fill with the color once a line joins the pair. A line SHALL take the color of the number its piece reaches, and a piece reaching no number SHALL be ink.

#### Scenario: A line from a number takes its color

- **WHEN** on `4x3de:1_2_1c2e` a line is drawn between the two squares below the top-left 1
- **THEN** it is ink, and once a line joins it to the 1, both lines are drawn in the 1's color

#### Scenario: A line between two numbers is red

- **WHEN** on `4x3de:1_2_1c2e` a line is drawn between the top-left 1 and the 2 beside it
- **THEN** that line is drawn red

### Requirement: Look: Path's line changes color from the 1 to the highest number

Under Path, a stretch of line SHALL take the color of the number it leaves, the colors running in order of hue from the 1's to the highest's, and a number SHALL be ringed in that color, the highest in its stretch's. A number's disc SHALL fill once the line reaches the numbers either side of it. A wall SHALL be drawn as a bar along its edge.

#### Scenario: Each stretch takes its own color

- **WHEN** on `4x3zde:1f2_3b4` the whole answer is drawn
- **THEN** the lines are drawn in three colors, one for each stretch between two numbers

### Requirement: Look: The win travels the lines in the numbers' order

The win flash SHALL travel the board's lines: under Path, the one line from the 1 to the highest number; under Pairs, each pair's line in turn from the 1s up, starting from the pair's first square in reading order.

#### Scenario: Path's win runs from the 1

- **WHEN** on `4x3zde:1f2_3b4` the whole answer is drawn and the win flash runs
- **THEN** it reaches the squares in the line's order: along the top row, down to the 2, back along the middle row, down to the 3 and on to the 4

#### Scenario: Pairs' win runs the 1s' line, then the 2s'

- **WHEN** on `4x3de:1_2_1c2e` the whole answer is drawn and the win flash runs
- **THEN** it runs from the top-left 1 round to the other 1, and then from the top 2 to the other 2

### Requirement: Look: A piece of line the rules break is red

Under either ruleset a piece of line SHALL be drawn red, whole, where the board breaks a rule on it (`Game.rules`): it closes a loop, though its numbers are in order; it joins two numbers that may not meet, two different ones under Pairs and two not one apart under Path; or it ends at a square that can take no further line.

#### Scenario: A line that can go no further is red

- **WHEN** on `4x3de:1_2_1c2e` a line is drawn from the square below the top-left 1 into the corner below it, and the corner's other side is crossed
- **THEN** that line is drawn red

#### Scenario: A loop through the numbers in order is red once it closes

- **WHEN** on `4x3zde:1f2_3b4` a line runs from the 2 along the top row, back along the middle one to the 3, and on along the bottom row toward the 2
- **THEN** it takes the numbers' colors while open, and is drawn red once it reaches the 2 again
