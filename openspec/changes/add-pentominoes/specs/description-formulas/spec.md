## ADDED Requirements

### Requirement: Functions of the pentominoes

The twelve pentominoes SHALL be numbered from 0 in the order of their letters,
`FILNPTUVWXYZ`. `pentomino(S)` is the number of the one the cells `S` are, turned or
mirrored, and `none` where they are none. `pentominoes(c, n)` is the places on the
grid pentomino `n` can lie over cell `c`, a sort of their own, with `cells(p)` and the
edges `inner(p)` inside and `rim(p)` round one.

#### Scenario: Four squares

- **WHEN** `pentomino(S)` is read of four squares, or of five that are not joined
- **THEN** it is `none`

#### Scenario: A place at the rim

- **WHEN** a pentomino over a corner cell would run off the grid
- **THEN** that place is not among `pentominoes(c, n)`
