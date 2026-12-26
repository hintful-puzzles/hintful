## ADDED Requirements

### Requirement: A board of borders may have its outline dealt

`space.grid.outline` MAY have the shape `dealt`, on an answer on the edges alone. Its `off`
kind SHALL then be a clue as any other: derived by what it means of the answer, written
where `id` names it, and dealt by the rulesets that say so. A square holding it SHALL be
drawn as the ground round the board, print as nothing, and take no mark, no letter and no
laid shape; a shape held near the outline SHALL go to the nearest place it fits. Such a
board SHALL turn on its side as a whole grid does.

#### Scenario: The shaping fixture's outline

- **WHEN** a Jagged board of the `shaping` fixture is dealt
- **THEN** every square off it has a wall on every side, and its ID reads back to it

#### Scenario: An answer in the squares

- **WHEN** a description whose answer is on the cells states a `dealt` outline
- **THEN** it does not compile

### Requirement: A division into pentominoes may be cut to a jagged board

A division into `pentominoes` MAY name the variation or ruleset under which it is `cut`:
every region that repeats a shape taken off the board, what is left joined round no hole
and reaching all four sides, or the draw refused. The outline SHALL then be `dealt`, and
one stated without the other SHALL not compile. The bound of sixty squares that `once`
sets SHALL not hold of a board that is cut.

#### Scenario: The shaping fixture cut

- **WHEN** a 6×10 Jagged board of the `shaping` fixture is dealt
- **THEN** no two of its regions are of one shape, and its squares are one group

### Requirement: A run-letter stream may write one marker's runs alone

A stream entry of `id` SHALL be able to hold `capitals` and neither `digits` nor `codes`: runs of a
one-valued kind in capitals between runs without it in lowercase.

#### Scenario: The squares off a board, then its letters

- **WHEN** `id` lists a stream of `capitals` ended by a comma and then one of `digits`
- **THEN** the desc is the runs, the comma and the letters

## MODIFIED Requirements

### Requirement: A born board's outline may be shaped by a setting

`space.grid.outline` SHALL name the one-valued clue kind of every square of the
stored grid off the board, and the board's shape: `square`, `sheared`,
`hexagonal` (as wide as its middle row, two corners trimmed), `dealt`, or the one
a setting's choice gives. A variation it names as its `rim` SHALL ring the store
with squares off the board. A board SHALL turn on its side where its outline is
`square` or `dealt`, and nowhere else.

#### Scenario: A framed board

- **WHEN** the `winding` fixture deals a Framed board
- **THEN** its store is two wider and two taller, and the ring is off the board
