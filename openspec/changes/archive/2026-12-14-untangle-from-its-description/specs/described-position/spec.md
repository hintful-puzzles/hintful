## ADDED Requirements

### Requirement: A position game of points at coordinates is played from its description

Where a planning game's description draws `points`, holding each place's
coordinates in its position and the lines between places as a dealt relation,
the engine SHALL lay the start, deal, draw, take input for, solve and hint the
board from the description alone, and a move SHALL be the description's own. A
deal by `graph` SHALL be planar by construction and never dealt finished, and
the planner `untangles` SHALL plan the board's hints.

#### Scenario: A point is dragged to a new spot

- **WHEN** the player drags a point and lets go inside the board
- **THEN** the description's move places that point where it was let go, and
  the lines that then cross are drawn as crossed

#### Scenario: A hint's counts are the board's

- **WHEN** the planner's moves are followed from a dealt board
- **THEN** each step's crossings before and after it are the board's own
  counts, and the board ends with no crossing
