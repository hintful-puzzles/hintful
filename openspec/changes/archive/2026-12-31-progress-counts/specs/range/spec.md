## ADDED Requirements

### Requirement: Status bar: Range counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers not yet met.
A number is met while it sees that many squares, every square not shaded read
as clear. It SHALL say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `9x6:9a9g2c7k12_5k3c5g4a6` is opened
- **THEN** the status bar reads "Clues left: 10", then "Clues left: 9" once
  the first is met, and nothing of its own once the board is solved
