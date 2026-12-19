## ADDED Requirements

### Requirement: A save written by an earlier build opens in the current one

The repository SHALL hold, for every registered game, a save written by an
earlier build, and a guard SHALL open each in the current build and find the
position it was saved at. The guard's population SHALL be the registry's
games, so a game with no committed save fails it. A change to a move's shape
SHALL upgrade the moves an earlier save holds, through the save envelope,
rather than drop them.

#### Scenario: A move's shape changes

- **WHEN** a change renames a field of a move that a committed save holds
- **THEN** the guard fails until an upgrade of that move kind reads the old
  field
- **AND** the save then opens at the position it was saved at

#### Scenario: A game added with no save

- **WHEN** a game is registered and no save of it is committed
- **THEN** the guard names the game and the script that writes its save
