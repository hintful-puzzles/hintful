## ADDED Requirements

### Requirement: Status bar: Slant counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers not yet met.
A number is met once every square round it is filled and that many lines touch
it. It SHALL say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x5de:1a0a11a22a3b22b1a1g330a1b1a` is opened
- **THEN** the status bar reads "Clues left: 16", then "Clues left: 15" once
  the first is met, and nothing of its own once the board is solved
