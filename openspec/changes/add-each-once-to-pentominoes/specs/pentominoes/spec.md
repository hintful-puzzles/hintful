## ADDED Requirements

### Requirement: Hint: With each shape once, all of one letter is one region

On a board with Each shape once on, the hint SHALL take all the squares with one letter
as in one region, however far apart, and no step SHALL only say so. An Easy step MAY
rest on that: no shape of the letter holds them all with a further square; or on a shape
another region has. A Normal step MAY count the one or two ways left to lie over them
all, of at most eight on a bare grid.

#### Scenario: Two letters apart

- **WHEN** two squares with a P lie apart, and no P on a bare grid holds both and a
  square beside one of them
- **THEN** a step walls that square off, marking both P squares as what it rests on

#### Scenario: The modifier off

- **WHEN** the same squares are on a board without the modifier
- **THEN** no step reads the two together

### Requirement: Controls: A used shape is faint on its key

On a board with Each shape once on, the key of a shape that a finished region has SHALL
be faint, and still be picked and dragged. On any other board no key SHALL be faint.

#### Scenario: The region is taken down

- **WHEN** a finished region's wall is removed
- **THEN** its shape's key is no longer faint

## MODIFIED Requirements

### Requirement: Rules: A board is divided into pentominoes, no two alike side by side

The player SHALL draw walls along the grid's edges to divide the grid into
connected regions of five squares, no two of one shape sharing a side. A shape
turned or mirrored is the same shape. A square with a letter SHALL be in a region
of the shape the letter names. With the modifier Each shape once on, no two regions
SHALL have the same shape, wherever they lie.

#### Scenario: Two of one shape at a corner

- **WHEN** two regions of one shape touch at a corner and share no side
- **THEN** no rule is broken, unless Each shape once is on

#### Scenario: A region with no letter

- **WHEN** a finished region holds no letter and is of the shape of a region it
  shares a side with
- **THEN** the board is not solved

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid, the modifier Each shape once (`o`) and the tier, with no
departure from the codec grammar: a lone size is both sides, an absent tier Easy, and
an absent `o` the modifier off. They SHALL refuse a
side under five squares, since no smaller square holds every shape, and, of a board
to be dealt, an area that is no multiple of five; and, with the modifier on, one over
sixty, which the twelve shapes cover.

#### Scenario: A board five does not divide

- **WHEN** `6x6` is asked for
- **THEN** it is refused as "The number of squares, 36, must be a multiple of 5."

#### Scenario: More squares than twelve shapes cover

- **WHEN** `5x13o` is asked for
- **THEN** it is refused, and `5x13` is not
