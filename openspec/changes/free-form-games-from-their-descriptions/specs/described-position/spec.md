## ADDED Requirements

### Requirement: A position game whose places are not a grid is played from its description

Where a planning game's description names places that no rule reads as a
rectangle, the board SHALL draw, deal, play and hint it from the description
alone, and a move SHALL be the description's own. Task 1.1 of the change
refines this with the gap lists.

#### Scenario: A list board's params name no width or height

- **WHEN** a description's cells are a size and not a grid, and it states
  `play`
- **THEN** the params write that size only where a setting gives it, a board
  of a fixed length is named by its settings alone, and the board is never
  turned on its side

#### Scenario: A move on places without a grid is made

- **WHEN** the player picks the places and the move a legal move binds
- **THEN** that move is made and the board shows its result
