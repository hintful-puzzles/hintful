## ADDED Requirements

### Requirement: Every clue kind a born game deals has a place its breach is drawn

A born game SHALL decide, when it is built, where a broken clue of each
kind it deals is drawn, and building SHALL fail for a kind with no such
place. A redraw SHALL NOT fail on a broken clue of any dealt kind.

#### Scenario: Two kinds kept at the board

- **WHEN** a Word Trail trail and its list of lengths are both broken on the
  default board
- **THEN** the redraw completes, and both are drawn in error
