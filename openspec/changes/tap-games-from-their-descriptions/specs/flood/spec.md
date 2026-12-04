## MODIFIED Requirements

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

### Requirement: Hint: Flood's hint refuses a grid flooded after the limit

A lost board has no fill left to make. The hint SHALL refuse it, saying the
game is over and to undo or start a new one.

#### Scenario: The grid is finished one move late

- **WHEN** the move count has reached the limit with the grid not one color,
  and the fill that would make it one color is tried, then a hint is asked
- **THEN** no fill is made, and the hint refuses, saying `This game is over.
  Undo to play on, or start a new one.`
