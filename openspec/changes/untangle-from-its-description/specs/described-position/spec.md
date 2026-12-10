## ADDED Requirements

### Requirement: A position game of points at coordinates is played from its description

Where a planning game's description holds each place's coordinates in its
position and the lines between places as a dealt relation, the board SHALL
draw, deal, play and hint it from the description alone, and a move SHALL be
the description's own. Task 1.1 of the change refines this with the gap list.

#### Scenario: A point is dragged to a new spot

- **WHEN** the player drags a point and lets go inside the board
- **THEN** the description's move places that point where it was let go, and
  the lines that then cross are drawn as crossed
