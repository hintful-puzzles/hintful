## ADDED Requirements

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

### Requirement: Description: A Jagged ID begins with the squares off the board

The desc of a Jagged board SHALL begin with its squares in reading order, runs of up to 26
off the board as capitals and runs on it as lowercase letters, up to a comma, and go on as
any other board's. A Rectangle's desc SHALL be as it was without the ruleset.

#### Scenario: A board read back

- **WHEN** a Jagged board's ID is opened
- **THEN** the same squares are off the board and the same letters are shown

### Requirement: Generation: A Jagged board is a division with second copies taken off

The deal SHALL divide the grid into pentominoes as a Rectangle's, and take the regions
that repeat a shape off the board at random, one at a time, each only where the rest stays
joined round no hole, until each shape is there once at most. A division that cannot be cut
so, that has no region to take off, or whose board does not reach the grid's four sides, SHALL be thrown away.

#### Scenario: Any Jagged board

- **WHEN** a Jagged board is dealt at any size and tier
- **THEN** it holds a multiple of five squares, in one piece, and its answer no shape twice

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

### Requirement: Look: A Jagged board is seen as its outline

The squares off a Jagged board SHALL be drawn as the ground round the board, with no grid
lines, and its outline as the grid's own rim is on a Rectangle.

#### Scenario: A board as it is dealt

- **WHEN** a Jagged board is opened
- **THEN** a heavy line runs once round its squares, and nothing is drawn past it
