## ADDED Requirements

### Requirement: Status bar: Kakurasu counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the rows and columns
whose number is not yet met. One is met while its shaded squares add up to its
number. It SHALL say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4x4:4,9,1,4,4,2,3,6` is opened
- **THEN** the status bar reads "Clues left: 8", then "Clues left: 7" once
  the first is met, and nothing of its own once the board is solved
