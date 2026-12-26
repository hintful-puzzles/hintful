## MODIFIED Requirements

### Requirement: An answer of walls may be dealt as pentominoes

A deal's `sample.walls` MAY divide the board into `pentominoes`, no two of one shape,
turned or mirrored, side by side. The params SHALL then refuse, of a board to be
dealt, an area that is no multiple of five. It MAY name a variation (`once`) with which
no two pieces are of one shape, side by side or not; with it on, the params SHALL refuse
more than the sixty squares twelve shapes cover.

#### Scenario: The shaping fixture's deal

- **WHEN** a 10×6 board of the `shaping` fixture is dealt
- **THEN** it is in twelve regions, each a pentomino and none beside one of its shape

#### Scenario: The shaping fixture's variation

- **WHEN** a 6×10 board of the `shaping` fixture is dealt with `Each once` on
- **THEN** its twelve regions are of the twelve shapes

## ADDED Requirements

### Requirement: A hint's outline leaves the walls of a board of borders in sight

On a board whose answer is walls on its edges, a hint's outline of a region SHALL run
inside the walls drawn round it, and cover none.

#### Scenario: A step that reasons from a wall

- **WHEN** a step says that a wall already separates an outlined region from another
- **THEN** that wall is drawn whole, with the outline beside it

### Requirement: A key of a shape used once is faint

On a board of shapes with the variation its division's `once` names on, the key of each
shape a finished region has SHALL be faint, and be said to be used.

#### Scenario: The shaping fixture solved

- **WHEN** a 5×5 board of the `shaping` fixture with `Each once` on is solved
- **THEN** five keys are faint, and with it off none is
