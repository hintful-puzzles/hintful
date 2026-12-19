## ADDED Requirements

### Requirement: A pair of the answer's pairing

`paired(a, b)` SHALL be whether the cells `a` and `b` are a pair of the
pairing the description's one `matched` rule asserts. It SHALL be read only
as the whole `means` of a mark naming a clue, and refused anywhere else.

#### Scenario: Beside another condition

- **WHEN** a `means` is `paired(at, at(v)) and value(at) = 1`
- **THEN** the description is refused
