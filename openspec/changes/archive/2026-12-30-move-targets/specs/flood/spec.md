## ADDED Requirements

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

### Requirement: Status bar: Flood's status bar gives a par

The status bar SHALL give the move count with the board's par beside it, as
`Moves: 0 (par 23)`: the fills of the hint's own line from the board as dealt,
which is not proved the shortest.

#### Scenario: A board as dealt

- **WHEN** `3x1c3:012` is opened and its target found
- **THEN** the status bar reads `Moves: 0 (par 2)`

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Params: Flood's Easy, Medium and Hard name the extra moves

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: See "Flood's boards are listed by size and colors".

### Requirement: Description: Flood descriptions are a digit a square and the move limit

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: See "A Flood description is a digit a square"; an old ID opens.

### Requirement: Description: Flood refuses a board with more colors to join than moves

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: None: every board can be finished.

### Requirement: Generation: A generated Flood board is completable within its move limit

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: See "A generated Flood board is not finished".

### Requirement: Solver: Flood's Solve refuses a finish past the move limit

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: None: Solve finishes from any position.

### Requirement: Hint: Flood's hint refuses a grid flooded after the limit

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: None: the hint leads home from any position.

### Requirement: Status bar: Flood's status bar counts moves against the limit

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: See "Flood's status bar gives a par".

### Requirement: Look: The fill that loses a Flood board blinks it

**Reason**: Flood is lost on its moves no more: a board has a par instead.

**Migration**: None: no fill loses the board.
