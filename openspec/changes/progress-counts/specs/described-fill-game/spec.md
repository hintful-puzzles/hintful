## ADDED Requirements

### Requirement: The status bar counts what is left where the board does not show it

A fill game whose player places a known set of pieces SHALL say how many are
left, by the game's name for them, and one with number clues SHALL say how many
are not yet met. A game whose player fills every square SHALL say neither. The
engine SHALL do the counting, and a count SHALL NOT say whether a piece is right.

#### Scenario: A piece put in the wrong place

- **WHEN** a Dominosa player places a domino where the answer has none
- **THEN** the count of dominoes left goes down by one all the same
