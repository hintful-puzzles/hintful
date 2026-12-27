## ADDED Requirements

### Requirement: Functions of the tetrominoes

The five tetrominoes SHALL be numbered from 0 in the order of their letters, `ILOST`, a
shape and its mirror image one. `tetrominoes_in(S)` is the places on the grid one can lie
within the cells `S`, a sort of their own, with `cells(p)`. `tetromino(x)` is the number
of the one a place `x` is of, or the cells `x` are, and `none` where they are none.

#### Scenario: Four squares not joined

- **WHEN** `tetromino(S)` is read of four squares in two pieces, or of five
- **THEN** it is `none`

#### Scenario: Five squares

- **WHEN** `S` is the four squares of a row's start and the square under the third
- **THEN** `tetrominoes_in(S)` is an I and two others, each leaving out one square of `S`
