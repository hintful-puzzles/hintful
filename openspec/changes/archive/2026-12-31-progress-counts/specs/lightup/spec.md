## ADDED Requirements

### Requirement: Status bar: Light Up counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbered walls not
yet met. A number is met while it has that many lights beside it, so a 0 is
met from the start. It SHALL say nothing once none is left or the board is
solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `7x7:c2mBc2a1a4aBc2m1c` is opened
- **THEN** the status bar reads "Clues left: 6", then "Clues left: 5" once
  the first is met, and nothing of its own once the board is solved
