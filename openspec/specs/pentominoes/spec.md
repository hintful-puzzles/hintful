# pentominoes Specification

## Purpose
The rules, params, IDs, deal, controls, hint and look of Pentominoes, in which a grid is
divided into regions of five squares, no two of one shape side by side.

## Requirements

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

### Requirement: Rules: A Jagged board is cut out of the grid

On the ruleset Jagged the board SHALL be a part of the grid, its squares joined, with no
hole in it, and reaching all four of the grid's sides. The player SHALL divide it, and
nothing else, into regions of five squares, no two of one shape wherever they lie. On the
ruleset Rectangle, the default, the board SHALL be the whole grid.

#### Scenario: A square off the board

- **WHEN** a player presses, pencils on or drags a shape over the squares off the board
- **THEN** no wall, letter or region is made there

#### Scenario: Two regions of one shape

- **WHEN** a Jagged board is divided with two regions of one shape that do not touch
- **THEN** it is not solved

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

### Requirement: Params: Jagged is a ruleset with each shape once

The params SHALL write Jagged as `j` after the size and Rectangle as nothing. A Jagged
board SHALL have the modifier Each shape once on, and be cut from a grid of at most a
hundred squares; the sixty that the twelve shapes cover SHALL bound a Rectangle alone.

#### Scenario: The modifier not said

- **WHEN** a board of `8x10jdn` is asked for
- **THEN** it has Each shape once on, as `8x10jodn` does

#### Scenario: A grid past sixty squares

- **WHEN** a board of `8x10jo` is asked for
- **THEN** it is dealt, and `8x10o` is refused

### Requirement: Description: An ID is the letters shown and the runs between

The desc SHALL be the engine's run-letter stream (`digits: letter`,
`lastRun: false`): each shown letter as itself, a capital, and a lowercase letter
for a run of squares without one, the last run left off. It SHALL refuse a capital
that names no pentomino.

#### Scenario: A letter that is no shape

- **WHEN** `5x5:A` is opened
- **THEN** it is refused, naming the `A`

### Requirement: Description: A Jagged ID begins with the squares off the board

The desc of a Jagged board SHALL begin with its squares in reading order, runs of up to 26
off the board as capitals and runs on it as lowercase letters, up to a comma, and go on as
any other board's. A Rectangle's desc SHALL be as it was without the ruleset.

#### Scenario: A board read back

- **WHEN** a Jagged board's ID is opened
- **THEN** the same squares are off the board and the same letters are shown

### Requirement: Generation: A board shows only the letters its tier needs

The deal SHALL divide the grid at random into pentominoes, no two alike side by
side, and hide each square's letter while the ladder of the tier still finds the
one answer. No board SHALL need a search or a guess.

#### Scenario: A Normal board

- **WHEN** a board is dealt at Normal
- **THEN** Easy's techniques leave it unfinished, and Normal's finish it

### Requirement: Generation: A Jagged board is a division with second copies taken off

The deal SHALL divide the grid into pentominoes as a Rectangle's, and take the regions
that repeat a shape off the board at random, one at a time, each only where the rest stays
joined round no hole, until each shape is there once at most. A division that cannot be cut
so, that has no region to take off, or whose board does not reach the grid's four sides, SHALL be thrown away.

#### Scenario: Any Jagged board

- **WHEN** a Jagged board is dealt at any size and tier
- **THEN** it holds a multiple of five squares, in one piece, and its answer no shape twice

### Requirement: Controls: Pentominoes is played with its shapes, or edge by edge

The twelve shapes SHALL be the game's keys, in view with no press, and a shape SHALL
be laid by dragging it from its key, or built by penciling its letter on squares. With
no shape picked, a click SHALL draw a wall on the nearest edge and a right click mark it
as no wall, and 1 and 2 SHALL do the same at the cursor, the letters being the shapes'.

#### Scenario: A phone

- **WHEN** the game is opened on a screen 390 pixels wide
- **THEN** all twelve shapes are in view under a board as wide as the screen allows

#### Scenario: A right click marks no wall

- **WHEN** the player right-clicks an undecided edge
- **THEN** the edge is marked as no wall

### Requirement: Controls: A used shape is faint on its key

On a board with Each shape once on, the key of a shape that a finished region has SHALL
be faint, and still be picked and dragged. On any other board no key SHALL be faint.

#### Scenario: The region is taken down

- **WHEN** a finished region's wall is removed
- **THEN** its shape's key is no longer faint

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
- **THEN** a step says that they touch and like shapes can't share a side, so no wall is
  between them

### Requirement: Hint: A Normal step counts at most two ways, with few to rule out

A Normal board's own steps SHALL say of one region with a letter that every way left
for it to lie covers some squares, or that none covers a square. The first SHALL be
offered only with one or two ways left, of at most eight on a bare grid; the second
only where at most six on a bare grid would cover both.

#### Scenario: A lone letter in the open

- **WHEN** a letter's region is one square with room on every side
- **THEN** no step counts the ways it can lie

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

### Requirement: Hint: Squares behind a region are counted in fives

On a Jagged board an Easy step SHALL be able to count the squares that one region alone
joins to the rest of the board, of at most fifteen: fewer than five are all in that region;
a multiple of five are in none of it; and of any other number some are, across the one way
in where there is one.

#### Scenario: A pocket of three squares

- **WHEN** three squares can be reached only through one region
- **THEN** a step says that they can't make a whole region, and opens every edge between
  them and it

#### Scenario: A Rectangle

- **WHEN** the same squares are closed in on a Rectangle
- **THEN** no step counts them

### Requirement: Status bar: Pentominoes counts the regions left

The status bar SHALL read `Regions left: {n}`, n being the regions of five
squares not yet walled off, whatever their shapes. It SHALL say nothing once
none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x5:FdLkW` is opened
- **THEN** the status bar reads "Regions left: 5", then "Regions left: 4" once
  the first is placed, and nothing of its own once the board is solved

### Requirement: Look: A finished region wears its shape's color

The board SHALL color a region its walls close off once it is complete and correct,
in its shape's own color, the same wherever that shape lies and that of its key.

#### Scenario: Two regions of one shape

- **WHEN** two regions of one shape are finished
- **THEN** they are the same color, and no other shape's region is

### Requirement: Look: A Jagged board is seen as its outline

The squares off a Jagged board SHALL be drawn as the ground round the board, with no grid
lines, and its outline as the grid's own rim is on a Rectangle.

#### Scenario: A board as it is dealt

- **WHEN** a Jagged board is opened
- **THEN** a heavy line runs once round its squares, and nothing is drawn past it
