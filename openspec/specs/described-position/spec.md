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

### Requirement: A planning board blinks on the move that loses it

A planning game's board SHALL blink on the move the player makes that brings
it from ongoing to lost: three beats, every element in the error color on the
first and the third, as the move is made or redone. Undo SHALL NOT blink
it, and a board that cannot be lost never blinks.

#### Scenario: A snag blinks the cloth

- **WHEN** a Thrums thread is pulled while another is on its way out
- **THEN** the cloth blinks in the error color, and undoing the snag does
  not blink it

### Requirement: A layer of colors is drawn as flat squares

Where a planning game draws a layer as `colors`, each square SHALL be drawn
flat in the palette's free color of its value, with a line where two
neighbors differ and round the board. The cursor and a mark on a square SHALL
be black in both schemes, a hint SHALL say a value by its color's name, and
the win flash SHALL spread from the cell `from` names. The compiler SHALL
refuse the draw unless the ID writes the layer as free values from 0.

#### Scenario: Two like neighbors are one region

- **WHEN** a `tinting` board with two neighboring squares of one tint is
  drawn
- **THEN** no line is drawn between them, and one is drawn between each and
  a neighbor of another tint

### Requirement: A planner looks ahead by a measure of a grown region

A planning game's hint MAY name the planner `looks`, which SHALL make, from
each position, the move whose position `depth` moves ahead is best: a finish
soonest, then the fewest changes of value on a walk from the cell `from` to
the furthest cell, then the fewest cells that far, then the most that cost
none, and of moves alike the first the rules list. Its line SHALL be the
hint's plan and Solve's, and where it runs out of moves before the finish
both SHALL refuse.

#### Scenario: The fixture's hint finishes its boards

- **WHEN** a dealt `pouring` board's hint is asked after each move, and its
  first step made
- **THEN** each step names its tint's color, and the board is finished within
  its limit

### Requirement: A press may name the value its square shows

A tap gesture `of` a layer SHALL give its binder the pressed cell's value of
that layer, and the hint SHALL press a cell of that value beside one whose
value the move changes. The compiler SHALL refuse it unless the layer is of
the cells and the binder a number.

#### Scenario: A press pours its square's tint

- **WHEN** a `pouring` square of tint 2 is pressed
- **THEN** the move pours 2, and a press on a square of the spout's tint
  makes no move

### Requirement: A score of the board is said after the moves

Where a planning game's `play.score` names a count `over: board` of
`integers`, its status bar SHALL say it after the moves made, as `Moves: 7
Score: 12`. The compiler SHALL refuse a `score` that names any other layer.

#### Scenario: The fixture's score is said

- **WHEN** a `scoring` board `3x2c3s1` with desc `1,1,2,1,2,3` takes its
  first color, then its second
- **THEN** the status bar says `Moves: 1   Score: 4`, then `Moves: 2   Score: 5`

### Requirement: Free values may start above their domain's least

A `values` segment's `least` SHALL bound the values a desc holds and the
random deal from below, where the layer's domain holds a smaller value no
board starts with. The compiler SHALL refuse a `least` that is not above
the domain's least number.

#### Scenario: Same Game's empty square is refused in a desc

- **WHEN** a `scoring` board `2x2c3s2` is given the desc `1,0,2,1`
- **THEN** it is refused as out of range, and `1,3,2,1` loads

### Requirement: A choice of a size may be a field of its own

A planning game's choice that gives a size and states its own `kw`, `name`
and `doc` SHALL be that Custom field and no ruleset: a board's name SHALL
say its choice's `words` where it is not the default, and the game MAY
have a ruleset beside it. Letters of `unusedLetters` SHALL be read anywhere
among the settings, set nothing, and never be written.

#### Scenario: Same Game's scoring

- **WHEN** a `scoring` board's params are `5x5c3s1r`
- **THEN** it is named `5x5, 3 colors, alt. scoring`, its Custom field is
  `Scoring system`, and its params are written `5x5c3s1`

### Requirement: A press may select before it moves

Where a planning game's tap `selects` a view of two cells, a first press
SHALL select the cells the view holds of from the pressed cell, where a
legal move's binder is among them, and a second press on one of them SHALL
make that move. The other button SHALL select as the first press does, and
let go of selected cells; a press where no move is, and any change of the
board, Undo and Redo included, SHALL let them go. The hint SHALL press
twice, or once where its move's cells are selected.

#### Scenario: A color is selected, then taken

- **WHEN** a `scoring` board `3x2c3s1` with desc `1,2,1,1,3,2` is pressed
  on its third square
- **THEN** the color-1 squares are selected and the status bar says
  `Moves: 0   Score: 0   Selected: 3 (4)`; a second press on any of them
  takes them, and a right press lets them go

#### Scenario: A lone square selects nothing

- **WHEN** the same board is pressed on its color-3 square
- **THEN** nothing is selected, and a selection there was is let go

### Requirement: The selection is said, and the cursor may wrap

Where a press selects, the status bar SHALL say how many cells are selected
and what the move would add to `play.score`. A planning game's `play.wrap`
SHALL carry a tap's cursor round the board's edges.

#### Scenario: The cursor wraps on the fixture

- **WHEN** the `scoring` cursor at the top left goes left, then up
- **THEN** it stands at the bottom right

### Requirement: A board of colors may be drawn as joined tiles

A planning game's `draw: { colors: L, bounds: joined, empty: 0 }` SHALL draw
each square as a tile with a gap between it and the next, bridged where the
neighbor holds the same value. The value `empty` SHALL be the bare field and
name no color, so value 1 is the first free color. The compiler SHALL refuse
`joined` without `empty: 0`, and an `empty` beside `unlike`.

#### Scenario: Two squares of one value are one block

- **WHEN** a `scoring` board `3x2c3s1` with desc `1,1,2,3,2,2` is drawn
- **THEN** its first square paints a rect a whole tile wide in its color

#### Scenario: A selected tile is white at its edge

- **WHEN** a press has selected a square's group
- **THEN** each tile of it is white with its color at its middle

#### Scenario: A lost board shows ink middles

- **WHEN** a `scoring` board `3x1c3s1` with desc `1,2,3` is drawn
- **THEN** each tile has an ink middle and no cursor is drawn

#### Scenario: A hint says the color after the empty one

- **WHEN** a hint names value 1 of a joined board
- **THEN** it says the first free color's name

### Requirement: A planner searches a board of groups that fall for a line that clears it

A planning game's hint MAY name the planner `clears`, which SHALL search a
grid's board of groups that fall for a line of its one move that finishes it,
trying first the move leaving the fewest cells of a named definition, and
prove a board nothing finishes. The hint SHALL be the line's first move, said
by what the planner settled of the other moves: a dead-end claim a rival
springs, else the rival judging's claim. The compiled move SHALL be held to
the removal it plays.

#### Scenario: The fixture's hint finishes its boards

- **WHEN** a dealt `falling` board's hint is asked after each move, and its
  first step made
- **THEN** the board is cleared, and the rungs the rare boards reach are the
  ones Same Game's cases pin on their own positions

### Requirement: A step's condition may compare a fact of words to one

A `say` entry's `when` MAY compare a planner fact that is one of several words
to one of them, and the compiler SHALL refuse a word the fact lacks. A step's
`relation: judged` SHALL say the relation the rival judging gave, and none
where it claimed nothing of the rivals.

#### Scenario: A word the fact lacks is refused

- **WHEN** an entry's `when` is `springs = nothing`
- **THEN** the compiler refuses it, naming the fact and the word

### Requirement: A planning game whose moves read a direction is not turned

A planning game's `play` MAY state `noTranspose`, why its board turned on its
side would be another puzzle. The game SHALL then offer no turned board, and say
that reason where it has no turning (`Game.notApplicable`). A planning game
without it SHALL offer its board turned.

#### Scenario: A board of squares that fall

- **WHEN** Same Game's params are asked to turn
- **THEN** there is no turning, and the reason is that squares fall down and
  emptied columns close up to the left

### Requirement: The dead-end checker holds a tally nothing reads at zero

A layer `over: board` of `integers` that is `carried` (a score) SHALL be held
at 0 by the dead-end checker after every move, so a move that scores stays
inside the positions it searches and no line is cut short by the score.

#### Scenario: A move that scores is searched

- **WHEN** the checker searches Same Game's boards under either scoring
- **THEN** every move of every position is followed, and the positions that can
  finish are those that can with no score kept

### Requirement: A move that binds a source and a target is carried

Where a planning game's `play.gestures` names a move's `carry`, the player
SHALL make that move by a drag from the source to the target, by a tap on
each, or by the keyboard.

#### Scenario: A drag makes the jump

- **WHEN** a peg is pressed, dragged and released on the empty hole two
  squares away with a peg between
- **THEN** the jump is made and the peg between is removed

### Requirement: A carry's target is read off the legal moves

A carry's target SHALL be read off the legal moves that have the source, and
a press that fits more than one SHALL make none. A drag SHALL show what is
carried under the pointer, and a tap that cannot put down SHALL pick up the
tapped source instead.

#### Scenario: A press that fits no move makes none

- **WHEN** a peg is dragged to a hole that is not two squares away
- **THEN** no move is made and the peg is put down where it was

### Requirement: A mover that runs or pushes is played from its description

Where a planning game's description names one mover that moves by direction,
the player SHALL move it by the arrow keys or a tap on a square it can reach,
and the move SHALL be the description's own, whether it runs until blocked
or pushes what is in its way. Task 1.1 of the change refines this with the
gap lists.

#### Scenario: An arrow key makes the move

- **WHEN** an arrow key is pressed and the mover's move in that direction is
  legal
- **THEN** that move is made and the board shows its result

#### Scenario: A key into a piece pushes it

- **WHEN** an arrow key is pressed, the mover's step that way is not legal,
  and the move its keys make `otherwise` is legal from the mover's square
  toward that neighbor
- **THEN** that move is made: Sokoban's man pushes the barrel he steps into

#### Scenario: A drag pushes a run

- **WHEN** a press on a piece a legal move drags is dragged along its line
  `n` squares and let go
- **THEN** the move is made from each square the piece reaches, at most `n`
  times and while each is legal, as one move of the player's, and while the
  pointer is down an arrow and an outline show where the piece will stop

### Requirement: A board of pushes is dealt by unplaying them

Where a description's deal is `unplay`, the engine SHALL deal a level by
playing the hint's `pushes` planner's move backward from a finished board
carved out of rock, and SHALL keep a level only where the planner's search
finishes it within the deal's budget, up to a number of tries that grows with
the board's area, after which the last level is kept.

#### Scenario: A dealt level can be finished by the hint from the start

- **WHEN** a board is dealt and the planner's search finishes one of the
  levels tried
- **THEN** the board dealt is such a level: walled round, its open ground one
  region, as many pieces as goals, and the hint offers a push from its
  opening

### Requirement: A position game whose places are not a grid is played from its description

Where a planning game's description names places that no rule reads as a
rectangle, the board SHALL draw, deal, play and hint it from the description
alone, and a move SHALL be the description's own. Task 1.1 of the change
refines this with the gap lists.

#### Scenario: A list board's params name no width or height

- **WHEN** a description's cells are a size and not a grid, and it states
  `play`
- **THEN** the params write that size only where a setting gives it, a board
  of a fixed length is named by its settings alone, and the board is never
  turned on its side

#### Scenario: A list board laid out as a solid's tiling

- **WHEN** a description's cells are the tiles of a tiling a choice of
  regular solids names, its two sides sizes of its own
- **THEN** the board is a grid of squares under the cube and a patch of
  triangles under the other three, its tiles in upstream's order and as
  many as the sides make; the params write the choice's code then the
  sides (`c4x4`, a bare `4x4` the cube's), and a menu's board is named by
  its solid, with its sides where they are not that solid's menu board's;
  a grid of squares narrower than 2, a patch of triangles with no side and
  more tiles than the cells' size allows are refused; and a grid of squares
  is turned on its side, a patch of triangles never

#### Scenario: A solid's rolls and its board dealt from the solid

- **WHEN** such a description has faces and states `deal.rolls`, and
  sprinkles a layer spread over the classes of tile
- **THEN** the faces are as many as the solid's, the roll tables are read
  off its geometry for every board, loaded or dealt, and are written in no
  ID; each class of tile the solid's faces rest on gets its share of each
  count, and the token a cell left 0; a board with a class short of its
  share, or no cell left over, is refused as too small to place what the
  description names, which the Custom form says; and the ID writes the painted tiles in capital hex,
  the token's tile as its index and the faces as nothing, as upstream
  cube.c does, so every ID it writes loads as the same board

#### Scenario: A token is aimed across a side of its tile

- **WHEN** such a description's move is aimed, toward a side numbered 0 to
  3 as its roll tables read them
- **THEN** an arrow key or a number-pad digit makes the move across the
  side that lies that way, a triangle's diagonal the side it leans toward
  and a square's none; a press anywhere but the exact center of the token's
  tile makes the move across the side whose sector, parted by the rays to
  the tile's corners, it falls in; a side with no tile beyond makes none;
  and a hint's gesture is a click on the center of the tile beyond the side

#### Scenario: A hint gathers a tiling's paint onto the solid

- **WHEN** a description's planner is `gathers`, naming the one move, an
  aim that rolls the solid drawn on a tiling
- **THEN** the hint shows a plan of rolls that gathers every painted tile
  onto the solid, in legs that each end by picking a tile up, each roll
  ringing the tile it lands on and outlining the leg's painted tile; every
  roll it offers lowers one number, so a hint asked again never leads the
  solid in circles and following it finishes the board; Solve plays the plan where it
  reaches the finish; and the hint throws where the compiled roll and the
  planner's own differ on the board

#### Scenario: A move on places without a grid is made

- **WHEN** the player picks the places and the move a legal move binds
- **THEN** that move is made and the board shows its result

#### Scenario: A list board's numbers are drawn as cards

- **WHEN** a description draws a list board's layer as `cards`, with a
  target and carried layers beneath
- **THEN** each place is a card in its row showing its number and, where its
  carried layers are not all 0, the line they write beneath it; the target
  is shown above; and a move that empties one place and changes another
  shows the emptied card sliding onto the other

#### Scenario: Two places and a button pick a move

- **WHEN** a description's moves bind the same two places and its gesture
  is a `pick` with a button for each move
- **THEN** a place picked, a button chosen and the other place picked make
  that button's legal move on the two, in whichever order the places were
  picked; a button's key chooses it, picking the place at the cursor first;
  and while a button is chosen, the places no move of it joins with the
  picked one are dimmed

#### Scenario: A hint folds two places into one on a shortest line

- **WHEN** a description's planner is `folds`, naming a pick whose buttons
  are every move, each folding two places' values into one, and `finish`
  asks for a value on some place
- **THEN** the hint makes the first fold of a shortest line whose two values
  are on the board, the one on the biggest value, ringing the two places and
  the move's button, and says how many moves are left and how many folds
  start a line as short; Solve plays the whole line; and a board whose
  values can no longer make the value is proved to have no solution

#### Scenario: Numbers dealt as cards, with a target the planner measures

- **WHEN** a description deals a list board's layer as `cards` from decks,
  and aims a size the ID writes at a value `folds` makes in a count for each
  of its `tiers`
- **THEN** each deck gives its setting's count of cards drawn without
  replacement and the rest deck the places left; the size is a value in its
  range that the cards make in exactly the tier's count, and the hint's walk
  takes that many moves; a board is solved at its tier and not below it; and
  a full ID writes the tier as `d` and its letter, a brief one leaving it
  out; the Custom form says each tier's count

#### Scenario: Cards of every integer, read from an ID within the decks

- **WHEN** the dealt layer's domain is `integers` and the ID writes it as
  values
- **THEN** every value it holds, a product past 32 bits included, is held
  exactly, and an ID's value outside the least and most card is refused

#### Scenario: A lost board refused in the description's words

- **WHEN** the planner proves nothing finishes from the board and the
  description's `hint.lost` gives words
- **THEN** the hint refuses with those words and "Undo."

### Requirement: A position game of points at coordinates is played from its description

Where a planning game's description draws `points`, holding each place's
coordinates in its position and the lines between places as a dealt relation,
the engine SHALL lay the start, deal, draw, take input for, solve and hint the
board from the description alone, and a move SHALL be the description's own. A
deal by `graph` SHALL be planar by construction and never dealt finished, and
the planner `untangles` SHALL plan the board's hints.

#### Scenario: A point is dragged to a new spot

- **WHEN** the player drags a point and lets go inside the board
- **THEN** the description's move places that point where it was let go, and
  the lines that then cross are drawn as crossed

#### Scenario: A hint's counts are the board's

- **WHEN** the planner's moves are followed from a dealt board
- **THEN** each step's crossings before and after it are the board's own
  counts, and the board ends with no crossing

### Requirement: Pieces that wait for others are played from the description on any board

Where a planning game's description declares `play.waits`, a piece SHALL be
a place of the board, or the path through several places, and what blocks a
piece SHALL be read from a definition the description names. The engine
SHALL then play the wait marks, their mistake check, the chain pull, its
snag and the `follows` planner from that definition. It SHALL do so the
same on a grid of paths and on a board that is not a grid.

#### Scenario: A list board's pieces wait

- **WHEN** a description of a points board names its blockers and declares
  `play.waits`
- **THEN** a mark between two of its pieces is made, checked and followed by
  a pull as on a grid of paths

### Requirement: A list board of sticks is drawn in a stacking order and tapped

Where a planning game's description draws `sticks`, each place's two ends
SHALL be read from four layers of its position, which an id `sticks`
segment writes. The places SHALL be painted in their order, the first at the
bottom, each edged in a dark line and in a color that sets it
apart from the places it crosses. A tap SHALL pick the topmost place within
reach of the pointer, so that a tap gesture plays on the board as on a grid.

#### Scenario: A tap between two sticks

- **WHEN** the player taps where two sticks are both within reach
- **THEN** the one painted later is the one tapped

#### Scenario: An arrow key

- **WHEN** the player presses an arrow key on a board of sticks
- **THEN** the cursor steps to the nearest stick in that direction

### Requirement: A pile that would hide its order is refused

A desc of sticks SHALL be refused on load where a stick has no length, or an
end of one lies on another, since the player could not tell which lies on
top there.

#### Scenario: An end on a stick

- **WHEN** a game ID lays a stick's end on another stick
- **THEN** it is refused as one that hides which piece lies on top

### Requirement: A deal by pile lays straight pieces in a random stacking order

A deal by `pile` SHALL lay the board's pieces as straight sticks at random
within the board's coordinates, of lengths within a band of its side, in a
random stacking order. No end SHALL lie on another piece, no two pieces
SHALL overlap along their length, and every crossing SHALL lie at least a
set distance from both pieces' ends, at an angle no narrower than a set
bound.

#### Scenario: A dealt crossing

- **WHEN** a board is dealt by `pile`
- **THEN** every two pieces that cross meet at an angle no narrower than the
  bound, away from either's ends

### Requirement: The pieces left are counted where none is a path

Where a planning game's status bar counts what is `left` and its pieces are
places marked as waiting, it SHALL count the places still present.

#### Scenario: A stick taken

- **WHEN** a stick is taken from a pile of three
- **THEN** the status bar counts two left

### Requirement: A board of pieces in stacking order may hold curves

A piece of a board drawn in stacking order SHALL be either a straight stick,
through two points, or a rope, a smooth curve through three or more, drawn,
tapped, traced and crossed as the curve it is. A straight stick SHALL be read,
drawn and written exactly as before.

#### Scenario: A tap on a curve's bend

- **WHEN** a press lands on a curved piece where it bends away from the
  straight line between its ends
- **THEN** the press takes that piece

### Requirement: A pile's order may be read at its dots

Where a description's pile reads its order at dots, a crossing SHALL show
no order: neither piece SHALL be drawn over the other there. A piece's two
ends SHALL be its dots, each painted in the piece's place in the stack, so
that a dot over a lower piece covers it and a higher piece covers a dot under
it.

#### Scenario: A rope over a lower rope's dot

- **WHEN** a lower rope's dot lies on a higher rope
- **THEN** the higher rope is drawn over the dot

### Requirement: A pile read at its dots refuses a hidden order

A dot SHALL lie on another piece only at one of that piece's points between
its ends. A desc SHALL be refused where a dot comes near a piece it is not
on, lies on two pieces, where pieces run along each other, or where two
pieces meet whose order follows from no dot, directly or through a chain of
pieces each shown above the next.

#### Scenario: Two ropes that cross and touch no dot

- **WHEN** a desc has two ropes that cross, with no dot of either on the
  other and no chain of dots between them
- **THEN** it is refused

### Requirement: The relations a pile's id reads off its pieces

A pile's id segment SHALL read off its pieces, and never write, the
relations a description names for them: the pieces each piece meets, and
the pieces with a dot on each. The rules SHALL read what covers a piece from
these, so the rules and the drawing read one geometry.

#### Scenario: The ropes a rope meets

- **WHEN** a rope's dot lies on a second rope's bend, and a third rope
  crosses the first
- **THEN** the first rope meets the second and the third

### Requirement: The rope deal ties each rope to the pile by its dots

A deal of a pile read at its dots SHALL lay the ropes from the bottom up,
each tied to a rope below by a dot, and SHALL let a rope cross only ropes
its dots show it lies above, so every pile it deals can be read.

#### Scenario: Every dealt pile reads

- **WHEN** a pile of ropes is dealt
- **THEN** its desc loads, and every rope but the first is tied to another
  by a dot

### Requirement: A hint names the chain of dots that orders two pieces

On a pile read at its dots, a step SHALL be able to outline the sort `dot`,
given as pieces the ringed piece meets: for each, the dots of a shortest
chain that shows the higher of the two lies above the lower.

#### Scenario: A free rope over a chain of two dots

- **WHEN** a step rings a rope whose dot lies on a second rope, whose dot
  lies on a third rope that crosses the first, and outlines the third as a
  `dot`
- **THEN** both dots of the chain are outlined

#### Scenario: A rope that waits for one lying on it

- **WHEN** a step rings a rope and outlines as a `dot` a rope whose dot
  lies on the ringed rope
- **THEN** that dot is outlined

### Requirement: A board of hooked ropes lays a rope after the move that carries its peg

Where a planning game's id has a `ropes` segment, its position SHALL be a
layer of pegs a hole and a layer `over: tangle` of the ropes' bends and
which lies over at each crossing, which no formula reads and no move assigns. After
a move carries one peg to an empty hole, the compiled rules SHALL lay that rope as
the rope model lays a lifted end. A move that empties one rope's two holes SHALL
take it out, refused unless it is free. No board SHALL be finished while two ropes
cross.

#### Scenario: A move that frees both ropes

- **WHEN** one end of two hooked ropes is carried across the other, over
  the leg that holds the hook
- **THEN** the hook lets go and both ropes are free, and stay until each is
  taken out

#### Scenario: A rope that is not free

- **WHEN** a move would empty the holes of a rope that another lies over
- **THEN** the move is not among the legal moves

#### Scenario: A formula that reads the tangle

- **WHEN** a description's move reads the layer over tangle
- **THEN** the description does not compile

### Requirement: A board of hooked ropes shows which rope lies over at each crossing

Where a planning game draws `ropes`, each rope SHALL be drawn along the line
the rules hold it by, a loop at each bend, and where two cross the one on top
SHALL be painted over the other. A rope across the peg of a rope it lies over
wherever they cross SHALL be painted over that peg. Where three or more lie over
and under each other in a ring, a rope SHALL end at the very edge of the one
over it, however near the crossings are.

#### Scenario: Two ropes hooked

- **WHEN** two ropes are hooked once
- **THEN** each bends through the other, and they cross twice, each over the
  other once

#### Scenario: Three ropes in a ring, close together

- **WHEN** a rope lies over a second, the second over a third and the third over
  the first, within a rope's width or two
- **THEN** each is seen to pass under the next, and none ends on top of another

### Requirement: A rope goes nowhere a real one could not

A carried end SHALL lay its rope straight to the new hole over everything, and
then each rope SHALL be pulled straight only as far as it can go without
passing through another, or from under another past its peg. A bend that stays
SHALL be one something holds.

#### Scenario: An end carried back over a rope its own lies under

- **WHEN** a rope lies under another, and its end is carried back across it
- **THEN** the two are hooked

#### Scenario: A rope pulled from under another past its peg

- **WHEN** both ends of a rope that lies under another are carried past the
  other's peg
- **THEN** it stays caught, bent round that peg, until the other is moved or
  taken out

#### Scenario: A rope pulled off the end of one it lies over

- **WHEN** both ends of a rope that lies over another are carried past the
  other's peg
- **THEN** it slips off, and the two no longer cross

### Requirement: A board of hooked ropes shows every hook it holds

A carry that leaves a rope over another and under it within a rope's width of
one spot, as the two are drawn, in more places than before SHALL be refused by
play and the search, and the status line SHALL say why until the next input. No
deal SHALL have such a spot; an ID with one SHALL load.

Before a move is refused so, its ropes SHALL be moved apart where crossings
pile up in one spot, as far as real ropes could go.

#### Scenario: A third rope through a hook

- **WHEN** a carry leaves two hooked ropes and a third crossing in one spot
- **THEN** the ropes are moved apart, and it is plain which lies on which

#### Scenario: A hook pulled too tight to show

- **WHEN** a carry would leave a rope's two crossings with another in one spot
- **THEN** the move is refused, and the status line says you could not see
  which rope is on top

### Requirement: A board of hooked ropes moves only the ropes a move affects

After a move, a rope hooked on none the move pulled SHALL lie as it lay, except
where it keeps one of those far from its rest or the move would be refused as
too tight to show.

#### Scenario: A rope lying across another is taken out

- **WHEN** a free rope that lies over another is taken out, and a third still
  holds the other within half a hole of where it lay
- **THEN** the other rope lies as it lay

### Requirement: A board of hooked ropes winds a pair twice at most

A carry that leaves two ropes crossing more than five times, wound round each
other more than twice, and more than they were, SHALL be refused by play and
the search; the deal SHALL hook a pair once at most; an ID with such a pair
SHALL load. Where a carry's drop is refused so, the status line SHALL say why
until the next input.

#### Scenario: Wound a third time

- **WHEN** a rope wound twice round another is wound round it again
- **THEN** the move is refused, and the status line says two turns is the
  most

#### Scenario: A new board has no coil

- **WHEN** a board of hooked ropes is dealt
- **THEN** no two ropes are hooked together more than once

### Requirement: A carry's piece may be taken away by a tap on it

Where a carry states a move that takes its piece away (`takes`), a tap on a
source SHALL make that move where it is legal, in place of picking the piece
up, and so SHALL Enter or Space at the cursor. On a board drawn as ropes a
press anywhere along a rope SHALL hold that rope, the top one where two cross,
its pegs ringed, and letting go on it SHALL make the move. A hint's step of that move SHALL be a
tap.

#### Scenario: A tap along a rope

- **WHEN** the player taps a free rope between its pegs
- **THEN** the rope is taken out

### Requirement: A board of hooked ropes moves without a jump

A move, an undo and a dragged end let go of where it has no move SHALL each be
shown as a glide from what the screen shows, which rope lies over shown at every
crossing on the way. A move SHALL carry its end, or take its rope out, with
every other rope as it lay, and only then bring all to rest; an undo the other
way round. A dragged end SHALL lie over everything with its stretch alone, the
rest of its rope as it lay. Nothing SHALL mark a rope that is free.

#### Scenario: An end let go of between holes

- **WHEN** a dragged end is let go of where no hole takes it
- **THEN** it glides back to its own hole from there

#### Scenario: A rope let go

- **WHEN** a hint's move carries an end off a rope it holds bent
- **THEN** that rope stays bent until the end is at its hole, and then
  straightens

### Requirement: A carry that lands anywhere is walked to by the cursor

Where a carry's target is any of the board's cells, read apart from its
source, the arrow keys SHALL walk the cursor while a piece is lifted, and
Enter or Space SHALL put it down where the cursor is, or put it back where
no move goes there. A piece dragged and let go of between squares SHALL land on
the nearest one it may go to, within a square and a quarter; let go of on the
middle of a square it may not go to, or back in its own, it SHALL go back.

#### Scenario: An end carried by the keyboard

- **WHEN** the player lifts a rope's end at the cursor, walks the cursor
  past an empty hole to another, and presses Enter
- **THEN** the end is carried to the hole the cursor is on

#### Scenario: An end let go of beside a taken hole

- **WHEN** a dragged end is let go of nearest a taken hole, off its middle, with
  a free hole beside it
- **THEN** the end lands in the free hole

### Requirement: A board of hooked ropes is dealt tangled, and kept where its search clears it

A planning game whose `deal` names `ropes` SHALL deal as many ropes as its
pegs' most value halved. Where they are to be taken out, the search SHALL clear
the board in as many moves of an end as half the ropes and one more, or longer;
one hook at least SHALL be blocked, no one move of an end undoing it without making
another; and no more than one rope in six SHALL be free. Params with fewer than four
holes a rope SHALL be refused.

#### Scenario: One seed, one board

- **WHEN** a board of hooked ropes is dealt twice from one seed
- **THEN** the two boards are the same

### Requirement: A board of hooked ropes is dealt plain to read

Every board a deal's carries come to SHALL be plain to read: both ropes of a
hook bent at it, no bend sharp or at a peg, no rope across a peg or itself, and
no two crossings within 0.2 of a hole,
or, where a rope goes over at one and under at the other, within the length the
ropes overlap along it. Of the boards a step picks from, one
whose ropes crowd one spot SHALL count for less.

#### Scenario: A carry that would put a hook on a peg

- **WHEN** a carry of the deal would leave a hook at a peg
- **THEN** another carry is made instead

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as its carry or its take-out (`takes`), with
facts of what it does: a take-out, the line's moves of an end, the ropes it frees,
the socket it reaches or clears, the hook it lets go, the turn it unwinds, the
ropes the next move unhooks and whether it needs the hole left. It SHALL refuse a
game not drawn as ropes, or whose moves are not those two.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile

### Requirement: A board of hooked ropes may have sockets its ends are brought home to

A `ropes` segment with `homes` SHALL have a layer of the rope whose socket each
hole is, two a rope, or of 0 alone where the board's sizes make its most 0. The
deal SHALL then tangle the finished board, straight ropes that cross nowhere, to
one with about half of the ends that can move away from home, which the search
finishes in more moves than that. A socket SHALL be drawn as a plate of its rope's
color with a symbol, which is on the rope's pegs too.

#### Scenario: Carrying each end straight home

- **WHEN** a board with sockets is dealt
- **THEN** its line has more moves than it has ends away from home

### Requirement: A board of hooked ropes may have ends that cannot be moved

A `ropes` segment with `fixed` SHALL have a layer that is 1 on a hole whose end
cannot be moved, one a rope at most. The deal SHALL fix an end of the share of the
ropes that its setting's choice says, before it tangles them, and the deal, the
search and the hint SHALL move none. Where ropes have sockets, an ID with a fixed
end in none of its rope's SHALL be refused. A fixed peg SHALL be drawn square.

#### Scenario: Every rope with a fixed end

- **WHEN** a board is dealt with an end of every rope fixed
- **THEN** the search finishes it, and no move of its line is of a fixed end

### Requirement: Tubes may hang as strings tied to colors

A board drawn as `tubes` MAY say its tubes hang (`hangs`), by a definition of a color
and a cell that says which color each string is tied to. Its beads SHALL fill a string
from its first row, and the ID SHALL write each string from there. A string SHALL show
the color it is tied to, with that color's symbol, and one tied to none a plain square.

#### Scenario: A board of two colors and a free string

- **WHEN** the `hanging` fixture's `2h3e1:aab,bba,` is drawn
- **THEN** the first string holds a, a, b from the top and is tied to the first color,
  the second to the second, and the third to a plain square

### Requirement: A string's run is a bead and all below it

On strings a `carry` SHALL pick up the bead pressed with every bead below it, whatever
their colors and whether or not it can go anywhere. A press past the last bead SHALL
be one on the last bead, and a tap on any bead of the run picked up SHALL put it back.
With nothing picked up the keyboard's cursor SHALL be on a bead, up and down going
along the string and past its ends to the row of strings beyond.

#### Scenario: A run of two colors

- **WHEN** on `2h3e1:aab,bba,` the second bead of the second string is dragged to the
  third string
- **THEN** that bead and the one below it, of another color, hang on the third string

#### Scenario: A bead with nowhere to go

- **WHEN** a bead is pressed that no legal move takes
- **THEN** it is picked up with every bead below it, and goes back where it is let go

### Requirement: A string goes with the last bead of its color

A string tied to a color SHALL be gone once the board has no bead of it: not drawn, its
place left empty, and passed by the keyboard's cursor, which goes to the nearest string
left where its own goes.

#### Scenario: The cursor's string is finished

- **WHEN** the keyboard hangs the run that finishes the string the cursor is on
- **THEN** the cursor is on the nearest string still there, and no arrow leads back

### Requirement: A string that goes is seen to go

A move that fills a string with its color and empties it SHALL show the run arrive and
then the string taken up into its square, its beads one after another and the square last,
and its undo SHALL show the same played back.

#### Scenario: The last bead of a color

- **WHEN** a move finishes a string on the `hanging` fixture
- **THEN** its beads go up into the square one by one after the run lands, the square
  shrinks, and nothing is then drawn there

### Requirement: The planner mends searches by what is astray

The planner `mends` SHALL find a line of the fewest moves by the count of cells a
definition of the description holds of, which no move lowers by more than one, and
SHALL throw where a compiled move does. It SHALL prove a board lost where its search
ends without a finish, and settle nothing past its `budget` of positions. It SHALL
judge the position's other moves by the same search within `rivals` positions. A deal
of tubes in a game it plans SHALL be kept only where it finds a line.

#### Scenario: A shortest line

- **WHEN** the planner is asked for a line on a small board of the `hanging` fixture
- **THEN** the line has as many moves as the least that a list of every position finds,
  and where that list has no finish the board is proved lost

### Requirement: An aim may pick one of several tokens

An `aim` MAY name a layer whose values from 1 are each a token on one cell (`among`). A
press on a token SHALL pick it, and Enter and Space SHALL pick the next value's, the
first after the last. What an arrow key or a press beside sends SHALL be the one
picked, the first to begin with, and it SHALL stay picked as it moves. A press on a
token dragged out SHALL send that one. An aim whose neighbor is among four (`adj4`)
SHALL be sent by a press the way its offset is longer.

#### Scenario: The picked token moves on

- **WHEN** on the `stopping` fixture the second mover is pressed, sent right, and the
  left arrow is pressed
- **THEN** the second mover goes left

#### Scenario: A press far along a row

- **WHEN** a square four to the right of the picked mover and one below it is pressed
- **THEN** the mover goes right

### Requirement: Movers are drawn among walls

A board MAY draw `movers`: a layer of values each on one cell, a disc of its own color
with that color's symbol; a layer of walls, 1 on the right of a square and 2 more below
it; and a goal, a square frame of the first mover's color round its symbol, whose
corners show when a mover stands on it. The one picked
SHALL be ringed, and one that is dragged SHALL show an arrow to the square it would
stop on. A move SHALL take the mover across each square on its way.

#### Scenario: A drag before it is let go

- **WHEN** a mover on the `stopping` fixture is dragged a square to its right
- **THEN** an arrow is drawn from it to the square it would stop on, and no move is made

### Requirement: An ID writes the spot of each value

An ID segment `spots` SHALL write the column and row of the cell of each value of a
layer from 1 to the most of its domain, and SHALL refuse a board where two are on one
cell or one is off the board.

#### Scenario: Two movers on one square

- **WHEN** a desc of the `stopping` fixture names one square for both movers
- **THEN** it is refused

### Requirement: Movers are dealt by how far off their goal is

A deal of `movers` SHALL pick a goal the first mover comes to rest on in as many slides
as a setting says and no fewer. It SHALL keep only a goal the
first mover cannot reach with the others standing still, that is reached in the fewest
in one way but for the order of the slides, and on whose line no mover makes more than
`walk` slides to one purpose.

#### Scenario: A dealt board searched

- **WHEN** every position is listed from a board the `stopping` fixture deals
- **THEN** the nearest finished one is as many slides off as the params say

### Requirement: The planner brings says what each slide is for

The planner `brings` SHALL find a line of the fewest slides, prove a position lost where
its search ends without one, and settle nothing past its `budget`. It SHALL play each
slide as the compiled move and throw where one does not stop where planned. Of a slide
it SHALL say what its mover's slides are for: to end on the goal, to stand where a later
slide stops, or to leave a later slide's way; and whether another slide comes before
they end, or before the one they are for.

#### Scenario: A slide that stops another

- **WHEN** one mover slides to the end of a row, and the marked one's next slide stops
  against it
- **THEN** the first is told as a stop, with the square the marked one then rests on

### Requirement: A held piece its rules keep to one axis shows it

Where a planning game's pieces are carried by a move and drawn as `pieces`, a
piece that the move takes only along its row, or only along its column, SHALL
be drawn with a double arrow along its longest straight run of cells that way.
The axis SHALL be read off the compiled move, asked of the piece alone on a
board with no wall, gate or other piece, so that the description states it
once and nothing in a piece's way is shown as a rule. A piece that goes both
ways or neither SHALL carry no arrow.

#### Scenario: A piece on rails

- **WHEN** a `railing` board is drawn on rails, where a wagon but the first
  goes only up and down
- **THEN** that wagon has an arrow down its longest run of cells, though others
  stand above and below it
- **AND** the same board drawn off rails has no arrow

### Requirement: Numbered discs show their values

A planning game's discs drawn as `numbered` SHALL each show the layer's value on
the disc, at rest, picked up and dragged, in a color of its own: equal values SHALL share
one, and values a doubling apart SHALL differ. An empty square on such a board SHALL be
drawn as bare board with no ring, since nothing may land there, and the compiler
SHALL refuse one that also has a value off the board. The text format SHALL be the
values in columns, a dot for an empty square.

#### Scenario: A merge

- **WHEN** a 1 is dropped on the 1 beside it on a drawn `doubling` board
- **THEN** only those two squares are painted again, one a disc that reads 2 and the
  other bare board with no ring

### Requirement: The planner merges finds the ways to one number

For a game whose one move sums two equal neighbors on one's square and empties the
other for good, the planner `merges` SHALL find a line to one number, prove that there
is none, or say neither past its `budget` of positions. It SHALL try only the merges of
one of the smallest numbers at each position, by the compiled move, and SHALL throw
where that move does anything else.

#### Scenario: Against every merge in every order

- **WHEN** the planner is asked of every position that merges reach from small boards of
  the `doubling` fixture
- **THEN** it finds a line just where trying every merge in every order does, and none,
  one or several ways just where that does

### Requirement: Ways to one number differ in their merges alone

Where the planner `merges` counts the ways to finish a board, lines that make the same
merges in another order SHALL be one way, and so SHALL lines that differ only in which
of the last two numbers is dropped on the other.

#### Scenario: Two numbers left

- **WHEN** a board holds two equal numbers side by side and nothing else
- **THEN** it has one way to finish

### Requirement: A planned merge says why it ends on its square

The planner `merges` SHALL offer the merge of the smallest numbers whose reason takes
the fewest merges tried to see. It SHALL say whether one of the two numbers has no
other equal beside it; whether another merge of that number can still finish; and
where none can, the dead-end claim that ending on the other square breaks, the cells
it names.

#### Scenario: A wrong square that shows at sight

- **WHEN** the board is 1, 1, 2 over two empty squares and a 4, and the hint is asked
- **THEN** it drops the first 1 on the second, and names the claim `alone` and the two
  2s that the other way round would leave with no equal beside them

#### Scenario: A wrong square that shows later

- **WHEN** a step says the other square fails only after more merges
- **THEN** those merges, played from the other square, are legal, and the claim it names
  holds after the last of them and after none before

### Requirement: A start may be split from one number

A deal by `split` SHALL fill the board by halving one number again and again, each half
beside the other, so that every board can be merged back. It SHALL keep a board only
where no number is past `most`, the planner `merges` finds one way to finish it, and the
tier asked for is the first that allows both how many merges have to be looked ahead for
on the hint's own line (`ahead`) and the most merges shown to a dead end for one
(`deep`). A pasted board SHALL be graded alike.

#### Scenario: A dealt board

- **WHEN** a board of the `doubling` fixture is dealt at either tier
- **THEN** it is full, has one way to finish, and is solved at its tier and not below

### Requirement: A planning game says which tiers a size has

A planning game's menu SHALL offer each board of `play.boards` at the tiers `boardTiers`
gives it, or at every tier, and the compiler SHALL refuse a board that names a tier
itself. `play.bounds.tiers` SHALL refuse a tier at the sizes that have no board of it,
where the ID names the tier.

#### Scenario: A menu line

- **WHEN** a description of the tiers Easy and Normal offers 5x5 with `boardTiers` of
  Normal to Normal
- **THEN** the menu has 5x5 Normal and no 5x5 Easy

#### Scenario: A size with no board of a tier

- **WHEN** a full ID asks for `2x2dn` of the `doubling` fixture
- **THEN** it is refused with "No 2x2 puzzle is Normal."

### Requirement: A dead end that comes later is shown by a merge that cannot be avoided

Where the other square breaks no claim at once, the planner `merges` SHALL give one more
merge only where it proves the board lost: of a smallest number with one equal beside it,
which breaks a claim either way round. The way round given SHALL be one that would break
none after the right merge. Else it SHALL give none, and count the dead end as two merges
on or more.

#### Scenario: A merge that would lose either way

- **WHEN** a step of a dealt board gives a merge that follows from the other square
- **THEN** that merge breaks a claim from there in both directions, and in the direction
  given it breaks none on the board the right merge leaves

### Requirement: A planner's line is its game's move target

The target of a dealt board SHALL be the fewest moves where its planner proves
them (`Planner.aims`), and else the length of the line it gives Solve where its
hint follows that line (`Planner.finds`). Any other planner SHALL leave the
target to the hint. A board
shuffled by a number of moves its params state SHALL have a target no more than
that number. A target SHALL be the same for the same board on every device. No
description SHALL state one.

#### Scenario: A planner of a proved line and one of a good line

- **WHEN** the targets of a dealt `stopping` board and a dealt `pouring` board
  are asked
- **THEN** the first is proved and is the slides its deal asked for, and the
  second is as many fills as its hint takes, not proved

#### Scenario: A board as its own line finishes it

- **WHEN** a dealt board whose hint follows Solve's line is finished by it
- **THEN** that takes as many moves as the target says, or more only where the
  board's shuffle was shorter

### Requirement: A start dealt at random has any of its values

A deal of `random` SHALL give each cell of a layer the ID writes as free values
a value of its domain at random, and deal again while the board is finished.

#### Scenario: The fixture's deal

- **WHEN** a `pouring` board is dealt
- **THEN** its tints are of its shades, and it is not finished

### Requirement: What an older ID or save held is read and dropped

A planning game's `id` MAY end with an `unusedNumber`, a number older IDs end
with after its mark, which SHALL be read where it is there, change nothing and
never be written. Layers named in `unusedLayers` SHALL be read from a save and
dropped, and the compiler SHALL refuse one the position has. A save whose log
leads to the saved board with another count of moves SHALL keep its log.

#### Scenario: A board with its old number

- **WHEN** `3x2:me5,3` and `3x2:me5` are opened on the `hauling` fixture
- **THEN** both are one board, written `3x2:me5`

#### Scenario: A Sokoban save that counted its walks

- **WHEN** a save made while walks were counted is opened
- **THEN** its history is there to undo, and its count is of the pushes

### Requirement: A move may count for nothing, and the rest are named

Where a move of `play.weighs` weighs 0, `play.counted` SHALL name the moves
that count, one and several, and the status bar and the solved message SHALL
call them so. The compiler SHALL refuse either without the other.

#### Scenario: Sokoban's pushes

- **WHEN** a barrel is pushed after a walk
- **THEN** the status bar begins `Pushes: 1`
