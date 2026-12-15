## ADDED Requirements

### Requirement: Every clue kind a born game deals has a place its breach is drawn

A born game SHALL decide, when it is built, where a broken clue of each
kind it deals is drawn, and building SHALL fail for a kind with no such
place. A redraw SHALL NOT fail on a broken clue of any dealt kind.

#### Scenario: A list of lengths drawn as boxes

- **WHEN** every edge of a Word Trail board is decided and its pieces hold
  no word of either length its list has
- **THEN** the redraw completes, and the boxes of both lengths are drawn in
  error

#### Scenario: A kind with no place

- **WHEN** a born game deals a clue kind that no part of its look draws and
  that sits at neither its cells nor its answer's edges
- **THEN** building the game fails, naming the kind
