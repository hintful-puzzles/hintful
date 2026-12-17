## MODIFIED Requirements

### Requirement: An auto-pencil strike is decided when the placement is made

A game that offers `auto-pencil` SHALL put on each placement's move whether
the preference was on when it was made, and `executeMove` SHALL strike by the
move and never by the preference: it is handed no `Ui`, and a save holds no
preferences. Such a placement SHALL strike its value from the pencil marks of
the other cells of each no-repeat region its cell is in; a pencil entry or a
clear strikes nothing. Which regions is the game's to state.

#### Scenario: A saved game replayed with the preference changed

- **WHEN** a placement was made with auto-pencil on, the game is saved, and
  the save is opened with auto-pencil off
- **THEN** replaying the placement strikes the marks it struck when it was
  made

#### Scenario: Two games with different regions

- **WHEN** a value is placed with auto-pencil on in a game whose no-repeat
  regions are the row and the column, and in one that adds a block
- **THEN** the first strikes the value from the rest of the row and column,
  and the second from the rest of the block as well

#### Scenario: A hint's placement

- **WHEN** a candidate hint plans a placement while auto-pencil is on
- **THEN** the planned move carries the preference as the player's own would

## REMOVED Requirements

### Requirement: A move dialect writes the fill-all as well as reading it

**Reason**: Candidate notes have one producer, the fill board, so the shared
helpers build `FillMove` directly and there is no dialect to build a fill-all
through.

**Migration**: A family that keeps notes under another move shape converts at
its boundary.
