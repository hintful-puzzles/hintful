## MODIFIED Requirements

### Requirement: Params: Sokoban deals no level past the area its search can open

Sokoban SHALL refuse a board of more than 1200 squares, with a sentence that names the
limit, since past it a deal mostly runs its tries out on levels the search gives up on and
ends on a level the hint cannot open. It SHALL refuse a board under 4 squares a side, or
with no side of 5, since a pull needs a line of three inside the wall and a smaller board
deals an empty level. The refusals SHALL bind a game ID's params as well as a deal.

#### Scenario: A board past the limit is refused when dealing

- **WHEN** the Custom dialog, a type link or a game ID asks for a board whose width times
  height is more than 1200
- **THEN** no level is dealt or loaded and the refusal says the limit

#### Scenario: A board too small for a pull is refused

- **WHEN** `4x4` is asked for
- **THEN** it is refused with "Width or height must be at least 5."

## ADDED Requirements

### Requirement: Status bar: Sokoban's status bar counts moves

Sokoban's `statusbarText` SHALL give the moves made, a walk and a push each one move. The
words that open the bar on a finished board, or after Solve, are the engine's and the same
in every game.

#### Scenario: A walk and a push

- **WHEN** the player walks to a square and then pushes a barrel
- **THEN** the status bar reads `Moves: 2`
