## MODIFIED Requirements

### Requirement: A described status line states a size

A fill game's description SHALL be able to state its status line as text
naming the board's sizes, each replaced by the board's own (Palisade's
`Region size: {k}`), shown before the count of clues left where the board
has one.

#### Scenario: A board's status line names its region size

- **WHEN** a board of regions of five is played, eight of its numbers not
  yet met
- **THEN** its status line says `Region size: 5   Clues left: 8`
