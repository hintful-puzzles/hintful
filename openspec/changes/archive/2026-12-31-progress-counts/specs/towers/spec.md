## ADDED Requirements

### Requirement: Status bar: Towers counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers round the
edge not yet met. A number is met once what is filled of its line settles that
it sees that many towers. It SHALL say nothing once none is left or the board
is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4du://////3//3/2/////3/3` is opened
- **THEN** the status bar reads "Clues left: 5", then "Clues left: 4" once
  the first is met, and nothing of its own once the board is solved
