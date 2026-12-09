# flood Specification

## Purpose
Flood, the puzzle of turning the whole grid one color within a move limit by
repeatedly flood-filling from the top-left corner. This capability specifies
what is the game's own: its params encoding and limits, what a dealt board
promises, what a fill does and when one is offered, winning and losing, the
status bar, the solver's hint plan, and how the board is drawn.

## Requirements

### Requirement: Rules: A Flood fill recolors the corner region and costs one move

The board is a `w×h` grid of colored squares, and the controlled region is the
one holding the top-left corner. A fill SHALL turn that region the chosen
color, joining to it every square of that color it then touches, and SHALL
count one move. Solve SHALL apply the hint's planned fills, each counted as a
move.

#### Scenario: A fill floods the corner region

- **WHEN** a fill move with a color adjacent to the controlled region executes
- **THEN** the corner region and all newly-adjacent same-color squares become
  that color, and the move count increases by one

### Requirement: Rules: Flood reports win and lose status

The Flood `status()` SHALL return `"solved"` when the grid is complete within the
move limit, `"lost"` when the move count reaches the limit before completing,
and `"ongoing"` otherwise. The grid is complete exactly when it is one color.
A lost board SHALL take no fill: Undo plays on, as on every position game that
can be lost.

#### Scenario: Exhausting the move limit loses

- **WHEN** the player makes the move that brings the move count up to the limit
  without completing the grid
- **THEN** `status()` returns `"lost"`

#### Scenario: Completing within the limit wins

- **WHEN** a fill completes the grid with the move count at or below the limit
- **THEN** `status()` returns `"solved"`

#### Scenario: A lost board takes no fill

- **WHEN** the move count has reached the limit with the grid not one color,
  and the player clicks a square of another color than the corner's
- **THEN** no move is made, and the board stays as it is

### Requirement: Params: Flood params are a size, a color count and a leniency

Params SHALL be `w`, `h`, `colors` and `leniency`, the leniency being the
moves allowed beyond the planner's own count. They SHALL be encoded
`WxHc{colors}`, with `m{leniency}` appended when `full`, since a desc is read
within its colors. `c` and `m` SHALL be read in any order, and a bare `W`
SHALL decode as a square `W×W` board.

#### Scenario: Params round-trip and lenient decode

- **WHEN** params `{ w: 12, h: 12, colors: 6, leniency: 5 }` are encoded
- **THEN** the result is `12x12c6m5` when `full`, and `12x12c6` when not
- **AND** decoding `12x12c6m5` round-trips, `8x10m0c4` reads as `8x10c4m0`,
  and a bare `12` decodes to a 12×12 board with the default colors and
  leniency

### Requirement: Params: Flood refuses params it cannot deal

A grid with `w·h < 2` SHALL be refused, since a board of one square is always
one color and no deal can start it.

#### Scenario: A one-square grid is refused

- **WHEN** params with `w = 1` and `h = 1` are validated
- **THEN** they are refused, saying the number of squares must be at least 2

### Requirement: Params: Flood's Easy, Medium and Hard name the extra moves

The preset titles Easy, Medium and Hard SHALL name how many moves the limit
allows beyond the planner's own count, and no difficulty tier: Easy is 5 extra
moves, Medium 2 and Hard none. A preset with another number of colors SHALL
be titled by its size and its colors, and gives no extra moves. The menu
SHALL offer the boards smallest first, those of one size in the order Easy,
Medium, Hard, then the others.

#### Scenario: Two presets of one size

- **WHEN** the presets `12x12c6m2` and `12x12c6m0` are listed
- **THEN** the first is titled `12x12 Medium` and the second `12x12 Hard`

#### Scenario: A three-color board

- **WHEN** the preset `12x12c3m0` is listed
- **THEN** its title is `12x12, 3 colors`, with no word for its lack of extra
  moves, and it comes before the 14×18 boards

### Requirement: Description: Flood descriptions are a digit a square and the move limit

A Flood description SHALL be one decimal digit for each square in reading
order, the square's color counted from 0, then a comma and the move limit in
decimal. `newState` SHALL refuse a digit that is not below the params' color
count, too few or too many squares, a missing limit and anything after it.
The colors a fill may use SHALL be the params', so an ID that leaves them out
reads as the default six.

#### Scenario: A dealt 12×12 board

- **WHEN**
  `112134144412112311041120154311140123340134132014315015100513422150022300251115244430040030540540412042102523025541112531014244505101425240325120,23`
  is opened under `12x12c6m5`
- **THEN** the top row begins with colors 1, 1, 2, 1, 3 and 4, the board has
  six colors, and the status bar reads `Moves: 0 (limit 23)`

#### Scenario: A board with more colors than the params allow

- **WHEN** that description is opened under `12x12c3m0`
- **THEN** it is refused, since it holds digits of 3 and above

#### Scenario: A digit outside the colors

- **WHEN** the first digit of that description is changed from `1` to `6` and
  it is opened under `12x12c6m5`
- **THEN** it is refused as holding a number out of range

### Requirement: Description: Flood refuses a board with more colors to join than moves

`hasNoSolution` SHALL hold where the moves made, plus the number of colors
with a square outside the corner's region, exceed the move limit: each such
color costs a fill, the corner's own included where a square of it lies apart.
The count is a floor on the fills needed, so a board that passes it SHALL
load though no fills finish it in time.

#### Scenario: Three stripes and one move

- **WHEN** the game ID `3x3c3m0:012012012,1` is opened, which has two colors
  outside the corner's column
- **THEN** it is refused with `DESC_NO_SOLUTION`, and with a limit of 2 it
  loads

#### Scenario: The corner's color lies apart

- **WHEN** `3x1c3m0:010,1` is opened, where one fill joins the middle square
  and a second is needed for the far one
- **THEN** it is refused, and `3x1c3m0:010,2` loads

#### Scenario: A board the count lets through

- **WHEN** the checkerboard `3x3c3m0:010101010,2` is opened, which takes four
  fills and has two colors outside the corner
- **THEN** it loads

#### Scenario: A fill that wastes a move

- **WHEN** on `3x1c3m0:012,2` the player fills with color 2, leaving two
  colors to join and one move
- **THEN** `hasNoSolution` holds, and Solve and the hint both refuse, saying
  no solution can be found from this position

### Requirement: Generation: A generated Flood board is completable within its move limit

A new board's grid SHALL NOT already be one color, and its move limit SHALL be
the number of fills the solver takes on that grid plus the leniency.

#### Scenario: A generated board is completable with its move limit

- **WHEN** a new game is created from any valid params
- **THEN** the grid is not already one color, and the move limit equals the
  solver's move count plus the leniency

### Requirement: Solver: Flood's Solve refuses a finish past the move limit

Solve SHALL refuse, saying no solution can be found from this position, when
the solver's fills would take the move count past the limit, since that grid
is a loss.

#### Scenario: Solve refuses a finish past the move limit

- **WHEN** the moves already spent plus the solver's fills exceed the move limit
- **THEN** Solve refuses, and the board is unchanged

### Requirement: Controls: Flood input fills with the chosen square's color

Flood SHALL take its click, its cursor and its select keys from its
`targetVerbs` declaration (`engine-input`, "The engine owns a declaring game's
press and select keys"), which has one verb. `interpretMove` SHALL produce a
fill only when the clicked or cursor-selected cell's color differs from the
current corner color and the game is not complete.

#### Scenario: A fill that does not change the corner color is rejected

- **WHEN** input targets a cell whose color equals the current corner color
- **THEN** no move is produced

### Requirement: Hint: Flood offers a solver-backed hint plan

The Flood `hint()` SHALL return the solver's whole remaining move sequence as a
multi-step plan: each step is a fill, narrated by its color.

#### Scenario: Hint plan completes the board

- **WHEN** `hint()` is requested on an unsolved board and each step's fill is
  applied in order
- **THEN** the fills are legal and the grid reaches a single color

### Requirement: Hint: Flood's hint plan follows the player's fills

`hint.keepTrack` SHALL advance the plan when the player makes the step's fill
and drop it otherwise.

#### Scenario: Following the plan keeps it; deviating drops it

- **WHEN** the player makes the current step's fill
- **THEN** `hint.keepTrack` reports it completed and the plan advances
- **AND** a different fill reports `"off"`

### Requirement: Hint: Flood's hint refuses a grid flooded after the limit

A lost board has no fill left to make. The hint SHALL refuse it, saying the
game is over and to undo or start a new one. Where the planner's fills would
run past the limit, the hint SHALL refuse as Solve does, and lead no further.

#### Scenario: The grid is finished one move late

- **WHEN** the move count has reached the limit with the grid not one color,
  and the fill that would make it one color is tried, then a hint is asked
- **THEN** no fill is made, and the hint refuses, saying `This game is over.
  Undo to play on, or start a new one.`

### Requirement: Status bar: Flood's status bar counts moves against the limit

The status bar SHALL give the move count with the limit beside it, as
`Moves: 0 (limit 23)`, as every planning game's says its moves. Once the
player has run a board out of moves, it SHALL count those boards after it, as
`Out of moves: 1`, a count that Undo and Redo leave alone.

#### Scenario: A lost board says so

- **WHEN** the player's fill brings the move count to the limit with the grid
  not one color
- **THEN** the status bar gives the move count against the limit, followed by
  `Out of moves: 1`

### Requirement: Look: Flood draws a flat field of colored tiles

`redraw` SHALL draw the board as a field of flat tiles in the collection's
colors that mean nothing, with no bevel anywhere on it. Tiles of one region
SHALL join with no line between them, so a region reads as one area and the
controlled region's growth is the picture.

#### Scenario: The field has no bevel

- **WHEN** a board is drawn for the first time
- **THEN** every tile is a flat rectangle in its color

#### Scenario: A region is one area

- **WHEN** two orthogonally adjacent tiles have the same color
- **THEN** no line is drawn between them

### Requirement: Look: Flood's regions and field are bounded by the thin grid line

Where two regions meet, and round the field, the line SHALL be the surface's
grid line, thin, and the frame SHALL be no heavier than the line between two
regions.

#### Scenario: The frame is as wide as a region's edge

- **WHEN** a board is drawn for the first time
- **THEN** the field is framed by a line in the grid's color, as wide as the
  line a tile draws at its region's edge

#### Scenario: Two regions are separated

- **WHEN** two orthogonally adjacent tiles have different colors
- **THEN** they are separated by the grid line

### Requirement: Look: A mark on a Flood tile is black in both schemes

The keyboard cursor's outline on a tile SHALL be black in both schemes, since
it is read against the tile and not against the board. The ring a hint puts on
each square the next fill joins SHALL be drawn apart from the tile, so it reads
against a tile of any color.

#### Scenario: The hint's dot in the dark scheme

- **WHEN** a hint step is shown on a board drawn in the dark scheme
- **THEN** each square the fill joins is ringed, and the ring is seen against
  the tile's color, as in the light scheme

### Requirement: Look: The fill that loses a Flood board blinks it

The fill that loses the board SHALL blink it as it is played, and again as it
is redone: for three beats every tile is drawn in the error color on the first
and the third, and the board as it stands on the second, as every planning
game's board blinks on the move that loses it. Undoing that fill SHALL blink
nothing.

#### Scenario: The blink's first beat

- **WHEN** a 3×3 board whose move count has reached its limit, with the grid
  not one color, is drawn in the first beat of the blink
- **THEN** each of its nine tiles is filled with the error color
