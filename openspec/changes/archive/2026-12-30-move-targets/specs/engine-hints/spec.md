## MODIFIED Requirements

### Requirement: The midend does not refuse a hint on a lost board

The midend SHALL NOT refuse a hint on a lost status, because what a lost board
has to say is its game's: the hint refuses there in the game's own words, or in
the engine's for a game that has none.

#### Scenario: A hint is asked past Flood's move limit

- **WHEN** a hint is requested on a Flood board past its par
- **THEN** the midend asks the game's `hint`, which leads home
