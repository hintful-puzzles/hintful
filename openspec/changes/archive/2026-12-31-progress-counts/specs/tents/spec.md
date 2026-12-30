## ADDED Requirements

### Requirement: Status bar: Tents counts the tents left

The status bar SHALL read `Tents left: {n}`, n being the trees less the tents
placed, right or wrong. It SHALL say nothing once none is left or the board is
solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4x4de:cdcc,1,1,1,0,1,1,0,1` is opened
- **THEN** the status bar reads "Tents left: 3", then "Tents left: 2" once
  the first is placed, and nothing of its own once the board is solved
