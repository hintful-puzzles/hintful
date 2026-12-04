# described-position Specification

## Purpose
A planning game (one whose player moves pieces toward a finished position, rather than deducing a hidden answer) states its position, moves, finish and dead-end claims in its description. The game runs on the rules compiled from them, and each dead-end claim is checked sound before it compiles.

## Requirements

### Requirement: A planning game's rules are compiled from its description

A planning game's description SHALL state its position's layers, its moves, its finish and its dead-end claims, and its compiled module SHALL export `rules`, the engine's `PositionRules`: the legal moves of a position, whether one is legal, the position after it, and whether a position is finished, lost or a proved dead end. The game SHALL decide each only by them.

#### Scenario: A move the rules refuse is not made

- **WHEN** a Fifteen move names a square off the gap's row and column
- **THEN** the compiled rules call it illegal and the game refuses it

#### Scenario: The finish is the description's

- **WHEN** a Twiddle board's numbers read in order and one tile is turned, with orientation on
- **THEN** the compiled finish is false and the game's status is not solved

### Requirement: A move's assignments are simultaneous

Each assignment of a move SHALL read the position as it stood before the move, so a move that carries a line's tiles round reads every tile where it was.

#### Scenario: A slide reads the line before it

- **WHEN** a Sixteen row is slid one square on
- **THEN** every tile of the row moves one square, the last coming round to the first

### Requirement: A variation's rules hold only where it is on

A layer, assignment, finish formula or dead-end claim a variation adds SHALL hold only on a board with the variation on, and a layer it adds SHALL be all zeros on a board without it.

#### Scenario: Turns are kept only where orientation matters

- **WHEN** a Twiddle block is turned on a board without orientation
- **THEN** no tile's turn changes

### Requirement: A dead-end claim is checked sound before it is compiled

Every dead-end claim SHALL be checked sound by a search of every position of the small boards the checker reaches, each planted defect beside it SHALL come out unsound, and the gate SHALL refuse a compiled claim whose statement or rules have changed since it was found sound.

#### Scenario: An edited claim is refused until it is checked

- **WHEN** a claim, or a move or finish it was checked under, is edited and not checked again
- **THEN** `compile.test.ts` fails, naming the claim

### Requirement: A permutation planner is fed the compiled moves

A planning game whose hint plans with a shared planner SHALL give it the moves its compiled rules list, and a planner that takes a move's effect SHALL read it off the compiled move.

#### Scenario: Twiddle's generators are its compiled turns

- **WHEN** Twiddle's hint plans
- **THEN** each generator is the effect of one of the description's anticlockwise turns

### Requirement: A definition that reads itself is its least fixed point

A planning game's definition that reads itself SHALL compile to the least set of cells its last parameter makes it true of, for each value of its earlier parameters, every self read passing those through unchanged. The compiler SHALL refuse one whose reads of itself could make the set smaller as it grows: under a negation, beside `iff` or `=`, on the left of `implies`, in a `forall`'s `where`, inside an aggregate, or through another definition.

#### Scenario: Pegs' frozen peg rests on a fixed point

- **WHEN** a Pegs board has a peg beside which no peg can ever come to stand, and another peg
- **THEN** the compiled `frozen` claim holds, and the checker finds it sound

#### Scenario: A read under a negation is refused

- **WHEN** a definition `r(c)` reads `not r(c)`
- **THEN** compiling the description fails, naming `r`

#### Scenario: Same Game's group is a fixed point for each square

- **WHEN** a Same Game square is tapped
- **THEN** the group selected and removed is the compiled `joined(s, c)` of that square, the squares of its color joined to it side by side

### Requirement: A dead-end claim names the cells it holds of

A claim whose last conjunct is `exists x in S: P` SHALL give, through the rules' `witnesses`, every `x` for which the conjuncts before it and `P` hold, and a game's dead-end banner SHALL outline those cells.

#### Scenario: Inertia outlines its stranded gem

- **WHEN** a slide leaves an Inertia gem no slide can ever pass over
- **THEN** the hint's refusal outlines that gem, the compiled claim's witness

### Requirement: A lost position has no moves

Where a description states `lose`, its compiled rules SHALL list no move from a lost position and call every move from it illegal.

#### Scenario: A dead ball cannot slide

- **WHEN** Inertia's ball stops on a mine
- **THEN** no slide is legal until the move is undone

### Requirement: A search's own copy of the moves is measured and held to them

A solver or planner that applies moves by code of its own SHALL do so only where the compiled move was measured too slow for it, with the measurement beside the code and a test holding the two to agreement.

#### Scenario: Pegs' packed jumps agree with the compiled ones

- **WHEN** Pegs' packed board lists its jumps and frozen pegs on positions of random games
- **THEN** they are the compiled rules' moves and the `frozen` claim's witnesses

### Requirement: A layer may say where its value stands, and that no rule reads it

A layer's `on` formula of a cell SHALL say where its value may be other than 0, which the dead-end checker reads to leave out positions no board holds. A `carried` layer SHALL be one no rule reads but its own assignment, which the compiler enforces and the checker holds at 0.

#### Scenario: A rule that reads a barrel's letter is refused

- **WHEN** a description's move reads a carried layer outside an assignment to it
- **THEN** compiling the description fails, naming the layer

#### Scenario: Sokoban's checker searches no barrel off the floor

- **WHEN** the checker searches Sokoban's small boards
- **THEN** no position it searches has a barrel or a target off the floor, and its claims are found sound

### Requirement: A board that is not a rectangle is its cells and the tables it deals

A description SHALL be able to state a board as a count of cells with no geometry, a second sort of element counted by a size, layers over that sort, and tables the board deals from elements and numbers to an element. The compiler SHALL refuse the geometry on a board of cells alone, and an element of one sort where another is read.

#### Scenario: Cube rolls by its dealt table

- **WHEN** the solid rolls on a triangular arena
- **THEN** the square it lands on and each face's paint are the compiled roll's, read from the table the arena deals

#### Scenario: The geometry is refused on cells alone

- **WHEN** a description of cells alone reads `adj4(c)`
- **THEN** compiling it fails

### Requirement: A claim over what a board deals is checked on boards the game deals

Where a description reads a relation or table the board deals, the dead-end checker SHALL check its claims on small boards the game's own dealing code deals, listed by the game in `research/technique-check/boards/`, and SHALL refuse to check such a description with no list.

#### Scenario: Cube's short paint is checked on its own arenas

- **WHEN** the checker runs on Cube
- **THEN** it searches small arenas of the tetrahedron and the cube, each with its roll table, and finds the claim sound

### Requirement: A layer may be one value of the board

A layer `over: board` SHALL hold one value, read by its name alone and set by an assignment with no `for`.

#### Scenario: Flood counts its fills

- **WHEN** a Flood fill is played
- **THEN** the compiled `play` adds one to the board's `moves`, and the finish reads it against the limit

### Requirement: A layer's domain may be every integer, computed exactly

A layer of `domain: integers` SHALL hold any safe integer, and every term reading it SHALL be computed exactly, past a safe integer too; a value past a safe integer assigned to the layer SHALL throw. A move binder over `integers` SHALL be checked by `legal` and played by `play`, and never listed by `moves`.

#### Scenario: Numgame's product is exact

- **WHEN** six 100s are multiplied together on a Numgame board
- **THEN** the place holds exactly 10^12

#### Scenario: Untangle's crossing test is exact

- **WHEN** an Untangle board's points lie on one another's lines, at mixed denominators
- **THEN** the compiled finish agrees with upstream's exact crossing test

### Requirement: A game reads a definition through the compiled views

A description's `views` SHALL compile each named definition into the module's `views()`, giving the cells it holds of for values of its other parameters, so a game reads the description rather than a copy of it.

#### Scenario: Netslide's status bar counts the powered tiles

- **WHEN** a Netslide board is drawn
- **THEN** the count of active tiles is the compiled `powered` view's

### Requirement: The dead-end checker searches an open layer over its window

The dead-end checker SHALL search a layer whose domain is not finite over its `checked` window, end a line at a move out of it, and count the positions with such a move. It SHALL refuse a claim over an open layer with no window as beyond the checker, naming the layer.

#### Scenario: Flood's short claim is checked to one fill past the limit

- **WHEN** the checker runs on Flood
- **THEN** it searches the count of fills up to one past the limit, finds `short` sound, and reports the positions with a fill past that

### Requirement: A compiled move refuses a fraction

A planning game's compiled `legal` SHALL refuse a move whose cell or value binder is not an integer, whatever its range.

#### Scenario: A saved Untangle move to a fractional point is refused

- **WHEN** a save holds an Untangle move placing point 1.5
- **THEN** executing it throws rather than playing it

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

### Requirement: A born planning game's gesture gives its move's binders

A born planning game's description SHALL state a gesture for each move a
player makes, and the compiler SHALL refuse one that leaves a binder which
neither the gesture nor the position gives, naming the move and the binder.

#### Scenario: A gesture that leaves a binder unbound

- **WHEN** a description gives a tap to a move that binds two free cells
- **THEN** it does not compile, and the message names the move and the cell
  the tap does not give

### Requirement: A born planning game's hint is a named planner's

A born planning game's hint SHALL be planned by an engine planner its
description names, which reads the position only through the compiled rules
and the description's layers and relations. The planner SHALL give each
move with facts about it. The step SHALL be the first the description
states whose condition holds of the position before the move, the move and
those facts, and its words SHALL be the description's `steps`.

#### Scenario: Flip's hint is the planner its description names

- **WHEN** a hint is asked for on a dealt Flip board
- **THEN** each step is a press from the named planner's shortest answer,
  in words its description states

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
