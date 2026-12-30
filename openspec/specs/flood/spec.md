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

The Flood `status()` SHALL return `"solved"` when the grid is one color, in
however many moves, and `"ongoing"` otherwise. No count of moves SHALL lose
the board.

#### Scenario: Exhausting the move limit loses

- **WHEN** the player makes more fills than the board's par, or than the limit
  an old ID or save states, without completing the grid
- **THEN** `status()` returns `"ongoing"`, and the next fill is made

#### Scenario: Completing within the limit wins

- **WHEN** a fill completes the grid, under par or over it
- **THEN** `status()` returns `"solved"`

#### Scenario: A lost board takes no fill

- **WHEN** a save of a board an earlier build held lost on its moves is opened
- **THEN** the board is `"ongoing"` where it stood, and takes a fill

### Requirement: Params: Flood params are a size, a color count and a leniency

Params SHALL be `w`, `h` and `colors`, encoded `WxHc{colors}`. The `m` and a
number that older params hold, the moves their limit allowed beyond the
planner's own count, SHALL be read on either side of `c`, dropped and never
written. A bare `W` SHALL decode as a square `W×W` board.

#### Scenario: Params round-trip and lenient decode

- **WHEN** params `{ w: 12, h: 12, colors: 6 }` are encoded
- **THEN** the result is `12x12c6`
- **AND** `12x12c6m5` decodes to the same params, `8x10m0c4` reads as
  `8x10c4`, and a bare `12` decodes to a 12×12 board with the default colors

### Requirement: Params: Flood refuses params it cannot deal

A grid with `w·h < 2` SHALL be refused, since a board of one square is always
one color and no deal can start it.

#### Scenario: A one-square grid is refused

- **WHEN** params with `w = 1` and `h = 1` are validated
- **THEN** they are refused, saying the number of squares must be at least 2

### Requirement: Params: Flood's boards are listed by size and colors

The menu SHALL offer 12x12 boards of 3, 4 and 6 colors and a 14x18 board of 6,
each titled by its size and colors, and the default SHALL be 12x12 of 6.

#### Scenario: The menu

- **WHEN** the presets are listed
- **THEN** they are `12x12c3`, `12x12c4`, `12x12c6` and `14x18c6`, the first
  titled `12x12, 3 colors`

### Requirement: Description: A Flood description is a digit a square

A Flood description SHALL be one decimal digit for each square in reading
order, the square's color counted from 0. `newState` SHALL refuse a digit that
is not below the params' color count, and too few or too many squares.

#### Scenario: A board with more colors than the params allow

- **WHEN** a description that holds a 3 is opened under `12x12c3`
- **THEN** it is refused as holding a number out of range

### Requirement: Description: An older Flood ID opens without its limit

A comma and a number after the squares, the move limit older IDs state, SHALL
be read, change nothing and never be written, and so SHALL `m` and a number in
the params, the extra moves older ones allowed.

#### Scenario: An ID with a limit

- **WHEN** `3x3c3m0:012012012,1` is opened, whose limit no fills meet
- **THEN** it is the board `3x3c3:012012012`, and is ongoing

### Requirement: Generation: A generated Flood board is not finished

A new board's grid SHALL NOT already be one color.

#### Scenario: A dealt board

- **WHEN** a new game is created from any valid params
- **THEN** the grid is of two colors or more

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

### Requirement: Status bar: Flood's status bar gives a par

The status bar SHALL give the move count with the board's par beside it, as
`Moves: 0 (par 23)`: the fills of the hint's own line from the board as dealt,
which is not proved the shortest.

#### Scenario: A board as dealt

- **WHEN** `3x1c3:012` is opened and its target found
- **THEN** the status bar reads `Moves: 0 (par 2)`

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
