## ADDED Requirements

### Requirement: A value is compared only to one the domain has

`value(x) = n` and `value(x) != n`, of a number `n` outside the ends of the answer's
domain where those are written as numbers, SHALL be refused, naming `not known(x)`.

#### Scenario: An open edge asked for as 0

- **WHEN** a description whose domain is `range(1, 2)` says `value(e) = 0`
- **THEN** it does not compile, since an edge not marked holds `none`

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
