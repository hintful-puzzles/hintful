## MODIFIED Requirements

### Requirement: Rules: executeMove places vertices and refuses a malformed move

`executeMove` SHALL apply the description's placement of one vertex and the
crossings SHALL be recomputed. It SHALL throw on a malformed move, a
non-integer coordinate and a denominator that is not positive included: the
exact crossing test depends on whole numbers.

#### Scenario: A fractional coordinate is refused

- **WHEN** `executeMove` receives a move with a non-integer coordinate
- **THEN** it throws

### Requirement: Params: Untangle's params are a vertex count

Params SHALL be the vertex count, encoded as the integer. A string with no
number SHALL read as the default, 10 points.

#### Scenario: A string with no number

- **WHEN** an empty params string is decoded
- **THEN** it reads as 10 points

#### Scenario: Params round-trip

- **WHEN** params of 10 points are encoded and decoded
- **THEN** the round-trip yields 10 points

### Requirement: Solver: Solve untangles any planar board, with or without aux

`solve` SHALL place every vertex on a crossing-free layout as one step of the
history, choosing among the eight dihedral symmetries of that layout the one
with the most vertices already in place and then the least motion. `solve`
SHALL refuse only a graph that is not planar. The solve SHALL animate.

#### Scenario: Solve from a fresh game lands crossing-free

- **WHEN** the player invokes Solve on a freshly generated game
- **THEN** every vertex moves to a position where no edges cross, the move
  animates, and one Undo takes it back

#### Scenario: Solve works on a loaded game

- **WHEN** the player invokes Solve on a game restored from a save (no `aux`)
- **THEN** the board is solved

#### Scenario: Solve refuses a non-planar graph

- **WHEN** Solve is invoked on a hand-typed description of K5
- **THEN** it reports that no solution exists and leaves the board unchanged

## ADDED Requirements

### Requirement: Status bar: Untangle counts the moves made

The status line SHALL count the moves made, a solution counting one for each
vertex it places.

#### Scenario: One drag

- **WHEN** the player drags one vertex on a fresh board and lets go
- **THEN** the status line says one move
