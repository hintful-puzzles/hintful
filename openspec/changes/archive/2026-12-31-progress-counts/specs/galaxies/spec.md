## ADDED Requirements

### Requirement: Status bar: Galaxies counts the galaxies left

The status bar SHALL read `Galaxies left: {n}`, n being the dots whose galaxy
is not yet drawn. A galaxy is drawn once lines close off a region the same
turned half a turn about its one dot. It SHALL say nothing once none is left
or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4x4:idxD` is opened
- **THEN** the status bar reads "Galaxies left: 4", then "Galaxies left: 3" once
  the first is placed, and nothing of its own once the board is solved
