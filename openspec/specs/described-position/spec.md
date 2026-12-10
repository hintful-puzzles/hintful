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

### Requirement: A limit the desc writes is said beside the moves

Where a planning game's `play.limit` names a size its ID writes, its status
bar SHALL say that size beside the moves made, as `Moves: 3 (limit 23)`. The
compiler SHALL refuse a `limit` that names any other size, or one beside
`left`, which counts paths in place of the moves.

#### Scenario: The fixture's limit is said

- **WHEN** a `tinting` board whose desc writes the limit 1 is loaded, and one
  press is made
- **THEN** the status bar says `Moves: 0 (limit 1)`, then `Moves: 1 (limit 1)`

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

### Requirement: A start dealt at random may carry its planner's limit

A planning game's deal MAY be `random`: each cell of a layer the ID writes as
free values a value of its domain at random, dealt again while finished. With
a `limit`, the size it names SHALL be the moves of the `looks` line from the
start, played with no limit, and the number setting `extra`, which only the
deal reads.

#### Scenario: The limit is the planner's count and the spare moves

- **WHEN** a `pouring` board is dealt with two spare pours
- **THEN** its limit is the moves of its planner's line and two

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
