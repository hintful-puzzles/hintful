## MODIFIED Requirements

### Requirement: A move a save holds keeps replaying

A save holds each move as its game made it, which a move is written to survive
(structured-clone-safe). A game that renames a move's
field, changes what a field means or stops making a kind of move SHALL keep
reading the earlier shape in `executeMove`, so a save
written before the change still loads. Ceasing to read one is a compatibility
decision that SHALL go to the owner beforehand, with its cost stated.

#### Scenario: A move's field is renamed

- **WHEN** a game renames a field its move carries, and a save written before
  the rename is loaded
- **THEN** the game reads the old name as the new one, and the save opens at
  the position it was saved at

#### Scenario: A kind of move the game no longer makes

- **WHEN** a game's input stops producing a kind of move that saves already
  hold
- **THEN** `executeMove` still plays that kind from a save
