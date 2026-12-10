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

#### Scenario: A list board's numbers are drawn as cards

- **WHEN** a description draws a list board's layer as `cards`, with a
  target and carried layers beneath
- **THEN** each place is a card in its row showing its number and, where its
  carried layers are not all 0, the line they write beneath it; the target
  is shown above; and a move that empties one place and changes another
  shows the emptied card sliding onto the other

#### Scenario: Two places and a button pick a move

- **WHEN** a description's moves bind the same two places and its gesture
  is a `pick` with a button for each move
- **THEN** a place picked, a button chosen and the other place picked make
  that button's legal move on the two, in whichever order the places were
  picked; a button's key chooses it, picking the place at the cursor first;
  and while a button is chosen, the places no move of it joins with the
  picked one are dimmed

#### Scenario: A hint folds two places into one on a shortest line

- **WHEN** a description's planner is `folds`, naming a pick whose buttons
  are every move, each folding two places' values into one, and `finish`
  asks for a value on some place
- **THEN** the hint makes the first fold of a shortest line whose two values
  are on the board, the one on the biggest value, ringing the two places and
  the move's button, and says how many moves are left and how many folds
  start a line as short; Solve plays the whole line; and a board whose
  values can no longer make the value is proved to have no solution
