## ADDED Requirements

### Requirement: Status bar: Tracks counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the rows and columns
whose number is not yet met. One is met while track runs through that many of
its squares. It SHALL say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6de:f6pCkC,2,3,3,2,3,S3,3,S3,3,3,2,2` is opened
- **THEN** the status bar reads "Clues left: 9", then "Clues left: 8" once
  the first is met, and nothing of its own once the board is solved
