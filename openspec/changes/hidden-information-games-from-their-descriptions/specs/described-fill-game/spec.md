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

### Requirement: A probed clue kind is revealed a clue at a time

A clue kind the description says is probed SHALL be dealt no clue and written
by no game ID. A press on a slot, by pointer or by the keyboard's cursor,
which SHALL walk the slots round the grid, SHALL reveal the clue the held
answer gives there, and where that names another slot, that slot's too.

#### Scenario: A beam that comes out elsewhere

- **WHEN** the player probes a slot whose clue names another slot
- **THEN** both slots are written with one number, counted in the order the
  pairs were revealed, and one undo takes both back
