## ADDED Requirements

### Requirement: Status bar: ABCD counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers not yet met,
one for each letter in each row and column. A number is met once its row or
column is filled and holds its letter that many times. It SHALL say nothing
once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4x4n4de:0,2,1,1,1,1,1,1,0,1,1,2,1,1,2,0,0,0,2,2,1,1,1,1,0,2,1,1,1,2,1,0,` is opened
- **THEN** the status bar reads "Clues left: 32", then "Clues left: 28" once
  the first row is filled, and nothing of its own once the board is solved
