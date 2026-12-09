## ADDED Requirements

### Requirement: A mover that runs or pushes is played from its description

Where a planning game's description names one mover that moves by direction,
the player SHALL move it by the arrow keys or a tap on a square it can reach,
and the move SHALL be the description's own, whether it runs until blocked
or pushes what is in its way. Task 1.1 of the change refines this with the
gap lists.

#### Scenario: An arrow key makes the move

- **WHEN** an arrow key is pressed and the mover's move in that direction is
  legal
- **THEN** that move is made and the board shows its result
