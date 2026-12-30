## MODIFIED Requirements

### Requirement: Status bar: The Mines status bar counts flags against mines

The status bar SHALL read `Marked: {flags} / {mines}`. Where one to nine safe
squares are still covered it SHALL say how many remain, a dead board SHALL say
`DEAD!`, and once the player has died it SHALL count the deaths. A won board SHALL leave the win's words to the engine.

#### Scenario: Before and after a death

- **WHEN** the player opens a mine on a ten-mine board with no flag down, and
  then undoes
- **THEN** the status bar reads "Marked: 0 / 10   DEAD!   Deaths: 1" on the
  dead board and "Marked: 0 / 10   Deaths: 1" after the undo
