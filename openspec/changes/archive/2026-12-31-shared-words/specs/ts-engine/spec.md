## ADDED Requirements

### Requirement: The status bar is put together by the engine

A game SHALL give what it alone has to say in the status bar as parts
(`Game.statusParts`), an empty one left out. The engine SHALL say the moves and
the target first, then the parts in their order, with the same gap between any
two. A game SHALL say no moves and no target.

#### Scenario: A game with two parts

- **WHEN** a board of regions of five opens with seven numbers unmet and a par
  of 27
- **THEN** the status bar reads `Moves: 0 (par 27)   Region size: 5   Clues left: 7`

## MODIFIED Requirements

### Requirement: Solve, the status bar and text export follow from the game's methods

Every game SHALL implement `Game.solve`, so every game offers Solve, and a
solver that cannot answer SHALL refuse with a `SolveFailure`. The `Midend`
SHALL derive `wantsStatusbar` from the presence of `Game.statusParts` or of a
hint, whose length is said there as a par, and
SHALL offer a text rendering exactly when `Game.textFormat` is present and
returns one. The `Game` contract SHALL carry no flag restating any of these,
so a game cannot advertise a capability it has no method behind.

#### Scenario: A game without a status bar

- **WHEN** a game provides no `statusParts` and no hint
- **THEN** its static properties report `wantsStatusbar` false

#### Scenario: A game whose solver cannot answer

- **WHEN** a game's `solve` returns a `SolveFailure`
- **THEN** Solve shows that failure's words and changes nothing

### Requirement: The status bar's completion words come from the engine

A status bar that says the board is finished, or that the solver was used,
SHALL take those words from the engine's one helper, which distinguishes four
states: neither; finished by the player; finished by the solver; and helped by
the solver but no longer finished. The midend SHALL prefix them to whatever else
the status bar says, from the board's status now and its own record
that the solver was used.

#### Scenario: A helped board the player has moved off

- **WHEN** a player uses Solve and then moves the board off its solution
- **THEN** the status bar says the solver was used, not that the board is
  solved

#### Scenario: Nothing follows the words

- **WHEN** a finished board's status bar has nothing else to say
- **THEN** it reads the completion words with no trailing space

### Requirement: The midend counts the moves of a game that does not

A game without `Game.moveTarget` SHALL have its moves counted by the midend,
one for each made since the board was dealt or restarted, and said only
with a target.

#### Scenario: A game with no status bar of its own

- **WHEN** a Lamps board is opened whose hint finishes it in nine moves
- **THEN** the status bar reads `Moves: 0 (par 9)`
