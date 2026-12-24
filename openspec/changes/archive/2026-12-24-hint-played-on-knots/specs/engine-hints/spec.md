## MODIFIED Requirements

### Requirement: Pressing Hint over and over finishes any board

From any position a player can reach, pressing Hint repeatedly, each refusal applied for its way forward, SHALL finish the board, in every game. A refusal with a way forward SHALL say what applying it does, and the Hint control SHALL offer to apply it. The exception is a board with no one answer (`PUZZLE_NOT_REASONABLE`, `SOLUTION_UNKNOWN`), which has nothing to be led to.

#### Scenario: A wrong board is finished by the hint alone

- **WHEN** a dealt board is played by random input, and Hint is pressed and applied until the board's status stops changing
- **THEN** the board's status is solved

#### Scenario: Past a search's reach

- **WHEN** a hint that searches refuses past its reach, and found a way from an
  earlier position of this board
- **THEN** applying it undoes the moves since the last such position, which Redo
  puts back
