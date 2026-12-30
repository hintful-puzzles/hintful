## ADDED Requirements

### Requirement: Status bar: Dominosa counts the dominoes left

The status bar SHALL read `Dominoes left: {n}`, n being the dominoes of the
set not yet placed, right or wrong. It SHALL say nothing once none is left or
the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4dt:401110342210234030414234130223` is opened
- **THEN** the status bar reads "Dominoes left: 15", then "Dominoes left: 14" once
  the first is placed, and nothing of its own once the board is solved

#### Scenario: A domino in the wrong place

- **WHEN** a player places a domino where the answer has none
- **THEN** the count goes down by one all the same
