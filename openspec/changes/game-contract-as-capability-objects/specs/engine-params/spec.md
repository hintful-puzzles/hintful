## MODIFIED Requirements

### Requirement: An untiered game says whether deduction finishes a board

A game's deal SHALL be held to its solver through exactly one of two arms of a union in its type: a difficulty contract, or `finishesByDeduction`. A description of a game with the second SHALL load exactly when `finishesByDeduction` answers yes for the board's opening state, and SHALL otherwise be refused with `DESC_NOT_DEDUCIBLE`.

#### Scenario: An untiered game's board that needs a guess

- **WHEN** a Mines game ID names a layout and first click from which the
  numbers do not determine every square
- **THEN** it is refused with `DESC_NOT_DEDUCIBLE`, as is a save of that board

#### Scenario: A board with no clues

- **WHEN** the Palisade game ID `5x5n5:a`, a board with no clues, is opened
- **THEN** it is refused with `DESC_NOT_DEDUCIBLE`, and no hint is asked of it

#### Scenario: A game that does not answer

- **WHEN** a builder writes a game with neither a difficulty contract nor
  `finishesByDeduction`
- **THEN** it does not type-check

### Requirement: A tiered game does not answer a second time

A game with a difficulty contract SHALL NOT carry `finishesByDeduction`, which its type SHALL make impossible: its boards are held to its tiers, and nothing would read the second answer.

#### Scenario: A tiered game with both

- **WHEN** a builder writes a game with a difficulty contract and a
  `finishesByDeduction`
- **THEN** it does not type-check
