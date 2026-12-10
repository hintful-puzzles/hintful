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

#### Scenario: A key into a piece pushes it

- **WHEN** an arrow key is pressed, the mover's step that way is not legal,
  and the move its keys make `otherwise` is legal from the mover's square
  toward that neighbor
- **THEN** that move is made: Sokoban's man pushes the barrel he steps into

#### Scenario: A drag pushes a run

- **WHEN** a press on a piece a legal move drags is dragged along its line
  `n` squares and let go
- **THEN** the move is made from each square the piece reaches, at most `n`
  times and while each is legal, as one move of the player's, and while the
  pointer is down an arrow and an outline show where the piece will stop
