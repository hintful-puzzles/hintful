## ADDED Requirements

### Requirement: Status bar: Bypass counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the arrows not yet met.
An arrow is met while it points at that many squares the loop leaves out,
every open edge read as no line. It SHALL say nothing once none is left or the
board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6dt:D1R1nD1dU0mU2` is opened
- **THEN** the status bar reads "Clues left: 5", then "Clues left: 4" once
  the first is met, and nothing of its own once the board is solved
