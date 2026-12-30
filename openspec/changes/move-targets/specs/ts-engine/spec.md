## ADDED Requirements

### Requirement: A board solved by moves has a move target

Every game that counts the player's moves SHALL have `moveTarget`, and the
midend SHALL say a target beside the moves made on every unfinished board that
can be finished: `min` where no line is shorter, `par` where none is proved the
shortest. It SHALL be one number, never padded, and passing it SHALL
change nothing on the board. No best count SHALL be kept between boards.

#### Scenario: A player goes over par

- **WHEN** a player makes more moves than the target
- **THEN** the board plays on, and the moves are counted beside the target

#### Scenario: Solve finishes the board

- **WHEN** the player asks for the solution
- **THEN** no target is said, since the count is not theirs

### Requirement: No player waits for a move target

A board dealt ahead SHALL carry its target; any other board's SHALL be worked
out once the board is on screen.

#### Scenario: A board opened by its ID

- **WHEN** a board of a game with a target is opened by its ID
- **THEN** it is drawn and can be played, and its target is said soon after

### Requirement: The move target is a preference of the games that have one

The midend SHALL offer a `show-target` boolean preference ("Show move target")
in exactly those games, on by default, and SHALL look for no target while it is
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
