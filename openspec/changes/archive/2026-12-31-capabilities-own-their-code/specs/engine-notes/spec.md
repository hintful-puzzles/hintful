## MODIFIED Requirements

### Requirement: Whether a game takes notes is derived from what the game is

Whether a game takes notes SHALL be read from its board in play: it does where
it has a mode to write them in. The reading SHALL be a required member of
`Game` (`atHand`), which each family's builder answers for all its games, so
that no game declares it and none can forget to. It SHALL have one definition,
read by the engine that offers the key and the guard that checks it. A game
with notes and no mode SHALL be named in that guard, with its reason.

#### Scenario: A game whose notes are not a pencil array

- **WHEN** a game's notes are edge or line states with no `pencil` array, and
  its `Ui` carries the pencil-mode flag
- **THEN** it takes notes, by the same definition for the engine and the guard

#### Scenario: A game with notes and no mode

- **WHEN** a game's board keeps notes, its `Ui` has no notes mode, and the
  guard does not name it
- **THEN** the guard fails and names the game
