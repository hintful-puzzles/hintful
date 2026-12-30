## MODIFIED Requirements

### Requirement: Description: Pucks, target, walls and fewest moves

A description SHALL be the column and row of each puck, the marked one first, then the
target's, all split by commas, then a comma and a digit a square in reading order, 1 for
a wall on its right and 2 more for one below it. A comma and a number after them, the
fewest moves older IDs state, SHALL be read, change nothing and never be written. It
SHALL be refused where no slides bring the marked puck to the target.

#### Scenario: A board with no count

- **WHEN** a description ends after its walls, or with a number after them
- **THEN** it opens as the same board, and the status bar says the fewest moves the
  engine finds

### Requirement: Status bar: Moves beside the fewest

The game's own words SHALL be `Moves: ` and the slides made, with the fewest that solve
the board after them, which the engine finds. How a player compares SHALL NOT be
kept.

#### Scenario: One slide on a dealt board

- **WHEN** one slide is made on a board of three moves
- **THEN** the status bar reads `Moves: 1 (min 3)`
