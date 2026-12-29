## MODIFIED Requirements

### Requirement: Params: Adjacent's parameters and their encoding

Params SHALL be the size `w` and the tier Easy, Normal, Tricky, Hard or
Unreasonable, encoded `{w}` with a `d{c}` suffix for the tier when full, `c`
being upstream's `t`, `e`, `k`, `x` or `r` in that order, with no mode
letter. A string with no `d` SHALL decode as Normal, and the default board
SHALL be 5×5 at Normal, upstream's. The form an
earlier build wrote, Unequal's Adjacent mode with an `a` after the size,
SHALL be read as the same params, and the `a` SHALL never be written.

#### Scenario: Params round-trip

- **WHEN** the params `5dk` are read
- **THEN** they are 5×5 at Tricky, written `5dk` in full and `5` in brief

#### Scenario: Upstream's params string

- **WHEN** `5adk` is read
- **THEN** it is 5×5 at Tricky, written `5dk` in full
