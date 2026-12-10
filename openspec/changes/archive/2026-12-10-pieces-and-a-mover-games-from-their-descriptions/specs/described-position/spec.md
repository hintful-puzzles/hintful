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

### Requirement: A board of pushes is dealt by unplaying them

Where a description's deal is `unplay`, the engine SHALL deal a level by
playing the hint's `pushes` planner's move backward from a finished board
carved out of rock, and SHALL keep a level only where the planner's search
finishes it within the deal's budget, up to a number of tries that grows with
the board's area, after which the last level is kept.

#### Scenario: A dealt level can be finished by the hint from the start

- **WHEN** a board is dealt and the planner's search finishes one of the
  levels tried
- **THEN** the board dealt is such a level: walled round, its open ground one
  region, as many pieces as goals, and the hint offers a push from its
  opening

