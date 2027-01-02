## ADDED Requirements

### Requirement: Hint: A square that joins a region is named as its piece

Where a step finds squares to be in a region whose letter is known, it SHALL say that
they are of that letter and pencil it on them, and SHALL NOT say that an edge can't be
a wall. Where the region has no letter, it SHALL say that they are in the same region.

#### Scenario: A lone letter with one way out

- **WHEN** a square with an L can grow over one edge alone
- **THEN** the step says that the square past it is an L, and applying it pencils L there

### Requirement: Hint: A shape with one way left is laid in one step

Where a region with a letter has one way left to lie, of at most eight on a bare grid, one
step SHALL say so and lay the whole shape, its squares and the walls round it. Check SHALL
say of the player's move that lays it that it is forced, and not that it takes more steps.

#### Scenario: A Z with one way left

- **WHEN** a Z of two squares has one way left to lie and the player asks for a hint
- **THEN** one step covers its other three squares, and applying it leaves the Z walled off

#### Scenario: The player lays it

- **WHEN** the player lays that Z there and presses Check & save
- **THEN** the verdict says it is forced, by one technique

### Requirement: Check & save: A shape laid whole is judged as one deduction

Check SHALL say of a shape laid whole that it is forced where deductions about its own
squares and the edges inside and round it settle it from the board, however many there are.
Where one rests on a fact from elsewhere on the board, it SHALL say that the move takes more
than one step.

#### Scenario: A dead end that only a Y can reach

- **WHEN** a Y of two squares is beside two blank squares that nothing else can reach, and
  the player lays the Y over them and the one square then left to it
- **THEN** the verdict says it is forced

#### Scenario: A shape settled by another region

- **WHEN** the player lays a shape that is settled only once a region elsewhere is worked out
- **THEN** the verdict says it takes more than one step

## MODIFIED Requirements

### Requirement: Hint: An Easy step counts no ways a shape can lie

Each step of an Easy board SHALL follow from five squares to a region, from a wall
that already stands, from one way left to grow, from a shape its letter does not have,
or from two like shapes side by side. No step SHALL only restate a rule: squares side
by side of one letter SHALL count as one region from the start and regions of two
letters as apart, and an edge inside a region SHALL not be a step.

#### Scenario: One letter on both sides of an edge

- **WHEN** two squares side by side hold the same letter and the edge between them is
  not marked
- **THEN** no step is about that edge, and a step about either square marks both as its
  region

#### Scenario: Two letters side by side

- **WHEN** a P and a U are side by side and neither region has five squares
- **THEN** no step is about the edge between them

#### Scenario: A region reaches five squares

- **WHEN** a region has five squares and an edge round it is not marked
- **THEN** one step walls off every such edge

#### Scenario: Two regions of one letter grow to touch

- **WHEN** two regions with the same letter share a side at a square with no letter
- **THEN** the next step about either marks both as its region, and no step says that no
  wall is between them
