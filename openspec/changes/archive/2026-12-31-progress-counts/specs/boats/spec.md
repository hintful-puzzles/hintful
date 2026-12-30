## ADDED Requirements

### Requirement: Status bar: Boats counts the boats left

The status bar SHALL read `Boats left: {n}`, n being the boats of the fleet
not yet placed. A boat is placed once it is closed, as the list beneath the
board crosses it off, and one the fleet has no more of counts for nothing. It
SHALL say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6f3deS,3,2,1:0,4,0,3,1,2,-,1,0,3,-,3,uW` is opened
- **THEN** the status bar reads "Boats left: 6", then "Boats left: 5" once
  the first is placed, and nothing of its own once the board is solved

#### Scenario: Solved with no water marked

- **WHEN** every boat segment is placed and no water is marked, so that no boat
  is closed
- **THEN** the board is solved and the status bar counts no boats
