## ADDED Requirements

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
