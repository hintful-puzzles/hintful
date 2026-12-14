## ADDED Requirements

### Requirement: A born game's answer may be held in its description

Where a fill game's clues do not give its answer, the description SHALL
carry it, masked, and status, mistake checking and Solve SHALL be judged
against it, while the ladder, the hint and live errors SHALL read only the
clues the player has revealed. A probe that reveals a clue SHALL be a move
that undo takes back.

#### Scenario: Undo takes back a revealed clue

- **WHEN** the player probes and then undoes
- **THEN** the clue the probe revealed is gone, from the board and from what
  the hint reads
