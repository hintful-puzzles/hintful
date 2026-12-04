## MODIFIED Requirements

### Requirement: A planning game is born from its description

A planning game MAY be born from its description: `positionGame` of its
compiled module SHALL be the whole game, and its directory SHALL hold no
TypeScript but its tests. Every move made, a saved move and each move of a
Solve's line included, SHALL be one the compiled rules call legal.

#### Scenario: Flip and Fifteen are their descriptions

- **WHEN** the catalog and the registry are read
- **THEN** Flip and Fifteen are in both, and neither directory holds a
  TypeScript file that is not a test

#### Scenario: A saved move the rules refuse

- **WHEN** a born planning game is given a saved move its rules call illegal
- **THEN** the move is refused and the position is unchanged

## ADDED Requirements

### Requirement: A Solve that places the finished board is checked

A born planning game whose moves only permute its pieces MAY have a Solve
that places the finished board as one move, in place of a line of moves.
The board placed SHALL be one the compiled rules call finished, and SHALL
hold the same pieces as the position it replaces. A saved move that places
any other board SHALL be refused.

#### Scenario: A saved Solve that changes a piece

- **WHEN** a saved move places a finished board that holds a piece the
  position does not
- **THEN** the move is refused and the position is unchanged

#### Scenario: A saved Solve that finishes nothing

- **WHEN** a saved move places the position's own pieces in an order the
  rules do not call finished
- **THEN** the move is refused and the position is unchanged

### Requirement: A grown finished board is known or found

Where a born planning game's deal grows its finished board, its Solve and its
hint SHALL go to one finished board: the deal's, where the game has it and it
passes the check on a board Solve places, and otherwise one found from the
board. The one found SHALL be the same on every position of a game, SHALL be
one the compiled rules call finished, and SHALL NOT be one that the parity of
the moves rules out. Where none is found, both SHALL say that the solution is
not known.

#### Scenario: A board from a game ID alone

- **WHEN** a game is opened from an ID, and its Solve or its hint is asked
  for before and after some moves
- **THEN** each goes to the same finished board

#### Scenario: A first answer out of reach

- **WHEN** every move is an even permutation, the pieces that move all
  differ, and the first board that fits is an odd permutation away
- **THEN** that board is passed over for one the moves can reach

### Requirement: A line is slid only by the distances the rules allow

Where a born planning game's move slides a line of the grid, its description
SHALL state one gesture for that move. Every control that slides a line, and
the arrows drawn at the lines' ends, SHALL come from that gesture and the
legal moves, so a line that no legal move slides SHALL have no arrow.

#### Scenario: A line that never slides

- **WHEN** a board is drawn on which no legal move slides the middle row
- **THEN** neither end of that row has an arrow, and a click there makes no
  move

### Requirement: A block is moved and moved back by one gesture

Where a born planning game's moves act on a square block of cells, its
description SHALL state one gesture for a move and the move back, both over
every block that fits. The left button and Enter SHALL make the move, and the
right button and Space the one back. A press SHALL take the block whose center
is nearest, of those that hold the square pressed, and the cursor SHALL step
over the blocks. No control SHALL make a move the rules refuse.

#### Scenario: A press on a square several blocks hold

- **WHEN** a press lands on a square of a 5x4 board whose blocks are 3 wide
- **THEN** of the blocks that hold that square, the one whose center is
  nearest the press moves

### Requirement: A staged plan's step is told by the piece its stage puts in place

A born planning game whose hint plans by stages SHALL take each move of its
block gesture as a generator and the move back on the same block as its
inverse, and SHALL refuse to plan where the move back does not undo the move.
Each step SHALL name the piece its stage puts in place, where it stands, and
the move's part in its run's technique, and SHALL say that piece is in place
only where it is in place when the run ends.

#### Scenario: A move back that does not undo its move

- **WHEN** a board's move back, played after its move, leaves another board
- **THEN** asking for a hint throws, naming the two moves

#### Scenario: A run that leaves its stage's cell wrong

- **WHEN** a run puts the finished pieces back and leaves its stage's cell
  holding another piece
- **THEN** no step of the run says the piece is in place

### Requirement: A board of blocks has keys for some of them

On such a board, A to D SHALL move the corner blocks in reading order, and
their capitals SHALL move them back. The keypad's 1 to 9 SHALL move the blocks
at the corners, midway along the edges and in the center, each only where a
block is exactly there. Each SHALL act wherever the cursor is.

#### Scenario: No block is midway

- **WHEN** the keypad's 8 is pressed on a 4x4 board whose blocks are 3 wide
- **THEN** no move is made

### Requirement: A mouse over a board of blocks picks one

While a mouse is over a board of blocks, the game SHALL keep which block a
press there would take, and none once it is off the squares. A move of the
mouse that keeps the same block SHALL repaint nothing.

#### Scenario: The mouse leaves the board

- **WHEN** a mouse goes over a block and then off the board
- **THEN** a press there would have taken that block, and then no block is
  picked

### Requirement: A shuffled start is unfinished

Where a born planning game's deal shuffles its finished board, the start it
deals SHALL be one the compiled rules do not call finished. Where the deal
grows its finished board, the rules SHALL call that board finished, and the
deal SHALL throw where they do not.

#### Scenario: Moves that all lead back

- **WHEN** a board has two moves, each of which undoes itself, and its deal
  is to play six
- **THEN** the start dealt is unfinished

### Requirement: A planning game's settings are read in any order

A born planning game's params SHALL be written as the grid's size and then its
settings in the order its description gives them. They SHALL be read after the
size in any order, one given again as its last, and one not given SHALL be
what its own letter's absence means.

#### Scenario: Letters out of order, and one given twice

- **WHEN** a game's settings are written `n`, `r`, `o` and `m` in that order, and
  `4x4n2m5rom6` is decoded and encoded
- **THEN** the result is `4x4n2rom6`

### Requirement: Pieces listed in a desc are the finished board's

Where a born planning game's desc lists pieces that may be alike, its reader
SHALL refuse a piece beyond the range of the finished board's, or given more
often than it is there.

#### Scenario: One piece too many

- **WHEN** the finished board has three of each piece, and a desc lists one of
  them four times
- **THEN** the desc is refused as repeating

### Requirement: Pieces that turn are dealt, written and solved with their turns

Where a layer says how far each piece of another is turned, each move SHALL
assign both layers or neither, and a shuffle SHALL count a move's turns as part
of what it does. A Solve that places the pieces SHALL leave every other layer
as the finished board has it. Where a variation adds the layer, a board without
it SHALL be dealt, read and written with no turns.

#### Scenario: A Solve of turned pieces

- **WHEN** Solve places the pieces of a board whose pieces also stand turned
- **THEN** each is in its place and turned as on the finished board, and the
  board is solved

#### Scenario: The variation is off

- **WHEN** a desc that gives each piece a turn is read on a board without the
  variation
- **THEN** it is refused

### Requirement: A shuffle by the board's size deals either parity

Where no number of moves is chosen and a deal shuffles by a number its
description works out, it SHALL play that many moves or one more, at random. A
number the player chose SHALL be played exactly.

#### Scenario: Moves that are odd permutations

- **WHEN** every move is an odd permutation, the number worked out is six, and
  none is chosen
- **THEN** some deals are odd permutations of the finished board and some even

### Requirement: A drawn network is lit by the description's own view

Where a planning game's description draws a network, the squares drawn lit
and the count of them in the status bar SHALL come from the view the
description names. While a line of the network moves, the drawing SHALL ask
that view of a board on which the moving squares have no arms, so no power
crosses the line.

#### Scenario: A slide that joins the source

- **WHEN** a slide brings a wire to a lit one
- **THEN** the wire stays dark until the line has landed, and is then lit
