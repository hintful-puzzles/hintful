## MODIFIED Requirements

### Requirement: Status bar: Sokoban's status bar counts moves

Sokoban's `statusbarText` SHALL give the pushes made, one for each square a barrel is
pushed, and no walk: a tap walks any distance and a key one square, so a count of walks
would say which the player used. The words that open the bar on a finished board, or
after Solve, are the engine's and the same in every game.

#### Scenario: A walk and a push

- **WHEN** the player walks to a square and then pushes a barrel
- **THEN** the status bar counts one push, as `Pushes: 1`
