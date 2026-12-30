## ADDED Requirements

### Requirement: A board its hint can finish has a move target

The midend SHALL say a target beside the moves made: `min` where the game's
planner proves no line shorter, and otherwise `par`, the moves of the planner's
line, or where it has none the moves the hint takes from the board as dealt to
the end. A board with neither SHALL have none, but where its deal states its
shuffle.

#### Scenario: A board that takes a search

- **WHEN** an Unreasonable board whose hint stops short of the end is opened
- **THEN** no target is said, and no moves in a game that does not count them

### Requirement: Going over a move target costs nothing

A target SHALL be one number, never padded, and passing it SHALL change nothing
on the board. No best count SHALL be kept between boards.

#### Scenario: A player goes over par

- **WHEN** a player makes more moves than the target
- **THEN** the board plays on, and the moves are counted beside the target

#### Scenario: Solve finishes the board

- **WHEN** the player asks for the solution
- **THEN** no target is said, since the count is not theirs

### Requirement: The midend counts the moves of a game that does not

A game without `Game.moveTarget` SHALL have its moves counted by the midend,
one for each made since the board was dealt or restarted, and said with the
target after the game's own status bar words, if any.

#### Scenario: A game with no status bar of its own

- **WHEN** a Lamps board is opened whose hint finishes it in nine moves
- **THEN** the status bar reads `Moves: 0 (par 9)`

### Requirement: No player waits for a move target

A board dealt ahead SHALL carry its target; any other board's SHALL be worked
out once the board is on screen, a part at a time, so that a press is answered
between.

#### Scenario: A board opened by its ID

- **WHEN** a board of a game with a target is opened by its ID
- **THEN** it is drawn and can be played, and its target is said soon after

### Requirement: The move target is a preference of every game with a hint

The midend SHALL offer a `show-target` boolean preference ("Show move target")
in exactly the games with a hint, on by default, and SHALL look for no target while it is
off.

#### Scenario: The preference is off

- **WHEN** the player switches `show-target` off
- **THEN** the status bar gives the moves alone, and so does nothing else say a
  target

### Requirement: The solved message sets the moves against the target

The message on a solved board that has a target SHALL give the moves made
against it, beneath the time: under, over or right on par, or the fewest
possible, or what the fewest is. With the timer off it SHALL say whether the
app helped, as the time's line does.

#### Scenario: A board finished under par

- **WHEN** a board of par 17 is finished in 16 moves with the timer on
- **THEN** the message says `16 moves, 1 under par`

#### Scenario: With the timer off, after a hint

- **WHEN** the same board is finished so with the timer off and a hint taken
- **THEN** the message says `Finished in 16 moves, 1 under par, with help`

## MODIFIED Requirements

### Requirement: Solve, the status bar and text export follow from the game's methods

Every game SHALL implement `Game.solve`, so every game offers Solve, and a
solver that cannot answer SHALL refuse with a `SolveFailure`. The `Midend`
SHALL derive `wantsStatusbar` from the presence of `Game.statusbarText` or of a
hint, whose length is said there as a par, and
SHALL offer a text rendering exactly when `Game.textFormat` is present and
returns one. The `Game` contract SHALL carry no flag restating any of these,
so a game cannot advertise a capability it has no method behind.

#### Scenario: A game without a status bar

- **WHEN** a game provides no `statusbarText` and no hint
- **THEN** its static properties report `wantsStatusbar` false

#### Scenario: A game whose solver cannot answer

- **WHEN** a game's `solve` returns a `SolveFailure`
- **THEN** Solve shows that failure's words and changes nothing
