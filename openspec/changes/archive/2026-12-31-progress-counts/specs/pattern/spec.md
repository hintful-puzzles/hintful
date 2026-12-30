## ADDED Requirements

### Requirement: Status bar: Pattern counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the rows and columns
whose runs are not yet met. One is met while its shaded squares make exactly
its runs, every open square read as clear. It SHALL say nothing once none is
left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x5:4/2.2/2/1/2/2/2/1/3.1/4` is opened
- **THEN** the status bar reads "Clues left: 10", then "Clues left: 9" once
  the first is met, and nothing of its own once the board is solved
