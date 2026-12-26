# pentominoes Specification

## Purpose
The rules, params, IDs, deal, controls, hint and look of Pentominoes, in which a grid is
divided into regions of five squares, no two of one shape side by side.

## Requirements

### Requirement: Rules: A board is divided into pentominoes, no two alike side by side

The player SHALL draw walls along the grid's edges to divide the grid into
connected regions of five squares, no two of one shape sharing a side. A shape
turned or mirrored is the same shape. A square with a letter SHALL be in a region
of the shape the letter names.

#### Scenario: Two of one shape at a corner

- **WHEN** two regions of one shape touch at a corner and share no side
- **THEN** no rule is broken

#### Scenario: A region with no letter

- **WHEN** a finished region holds no letter and is of the shape of a region it
  shares a side with
- **THEN** the board is not solved

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid and the tier, with no departure from the codec
grammar: a lone size is both sides, and an absent tier Easy. They SHALL refuse a
side under five squares, since no smaller square holds every shape, and, of a board
to be dealt, an area that is no multiple of five.

#### Scenario: A board five does not divide

- **WHEN** `6x6` is asked for
- **THEN** it is refused as "The number of squares, 36, must be a multiple of 5."

### Requirement: Description: An ID is the letters shown and the runs between

The desc SHALL be the engine's run-letter stream (`digits: letter`,
`lastRun: false`): each shown letter as itself, a capital, and a lowercase letter
for a run of squares without one, the last run left off. It SHALL refuse a capital
that names no pentomino.

#### Scenario: A letter that is no shape

- **WHEN** `5x5:A` is opened
- **THEN** it is refused, naming the `A`

### Requirement: Generation: A board shows only the letters its tier needs

The deal SHALL divide the grid at random into pentominoes, no two alike side by
side, and hide each square's letter while the ladder of the tier still finds the
one answer. No board SHALL need a search or a guess.

#### Scenario: A Normal board

- **WHEN** a board is dealt at Normal
- **THEN** Easy's techniques leave it unfinished, and Normal's finish it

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

### Requirement: Look: A finished region wears its shape's color

The board SHALL color a region its walls close off once it is complete and correct,
in its shape's own color, the same wherever that shape lies and that of its key.

#### Scenario: Two regions of one shape

- **WHEN** two regions of one shape are finished
- **THEN** they are the same color, and no other shape's region is
