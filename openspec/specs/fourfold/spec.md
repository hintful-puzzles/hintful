# fourfold Specification

## Purpose
The rules, params, IDs, deal, controls, hint and look of Fourfold, in which every region
holds one piece of four shaded squares, and all the pieces join.

## Requirements

### Requirement: Rules: Every region holds one piece, and all the pieces join

The player SHALL shade four squares joined side by side in every region: its piece. All
the shaded squares SHALL be one group, no two by two all shaded, and no two pieces of one
shape, turned or mirrored, side by side. Two finished pieces that break the last SHALL
turn red though the rest of their regions is unmarked.

#### Scenario: A fifth square

- **WHEN** a fifth square of a region is shaded
- **THEN** the region's shaded squares turn red

#### Scenario: Two like pieces

- **WHEN** two regions side by side hold four shaded squares each, both an L, that share
  a side, and no square is marked clear
- **THEN** the squares of both turn red

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid and the tier, with no departure from the codec grammar: a
lone size is both sides, and an absent tier Easy. Each side SHALL be from 5 to 20.

#### Scenario: A size alone

- **WHEN** `7` is read
- **THEN** it is a 7x7 board at Easy

### Requirement: Description: An ID is the regions' walls

The desc SHALL be the engine's run lengths between the regions' walls (`walls: region`),
with no departure from it. A desc with a region of fewer than four squares SHALL be
refused.

#### Scenario: A region of two squares

- **WHEN** a desc walls off a region of two squares
- **THEN** it is refused

### Requirement: Generation: Every board has one answer, which its tier's techniques find

The deal SHALL lay the pieces first and grow the regions round them, so a board shows no
clue but its regions. No board SHALL need a search or a guess.

#### Scenario: A Tricky board

- **WHEN** a board is dealt at Tricky
- **THEN** Normal's techniques leave it unfinished, and Tricky's finish it

### Requirement: Controls: The four shapes are laid, or squares marked

The controls SHALL be those `play` declares, with no departure from the engine's. The keys
are L, I, T and S, each a shape to lay, and Shade; with no shape picked a left click
shades, a right click marks clear, and each goes round both and empty. On the keyboard 1
shades and X marks clear, S being a shape's letter.

#### Scenario: A fourth shaded square with the preference on

- **WHEN** a region's fourth square is shaded and the preference to cross out what a
  piece rules out is on
- **THEN** the region's open squares are marked clear

#### Scenario: A piece laid with the preference on

- **WHEN** a shape is laid in a region and that preference is on
- **THEN** the rest of the region is marked clear

### Requirement: Hint: A step looks at a few ways one region's piece can lie

A way SHALL be four joined squares of the region that take in its shaded squares and no
clear one, make no two by two, touch no finished piece of their own shape, and could
still be joined to a square outside the region. The ways SHALL be read off the marked
squares, and no step SHALL rest on a way ruled out by an earlier one. A step that shades
a square SHALL have at most four ways left to look at, the region with the fewest first.

#### Scenario: A region with one way left

- **WHEN** a region has one way left, and no other has fewer
- **THEN** the step shades the squares of it, with the region striped

### Requirement: Hint: A Normal step reads what one square would do

A Normal board's own steps SHALL say that a square, shaded, leaves its region or one
beside it no way, or that one left clear would keep a region's piece from being joined to
a shaded square.

#### Scenario: A square beside a region with one way left

- **WHEN** shading a square would finish a two by two with that way
- **THEN** a step marks the square clear, with the other region striped

### Requirement: Hint: A Tricky step rules out one way for a region beside it

A Tricky board's own step SHALL outline the squares of one way for a region's piece that
would leave the striped region beside it no way, and decide one square by it: clear where
only that way takes it in, shaded where every other way does.

#### Scenario: A region with more than four ways

- **WHEN** either region has more than four ways left
- **THEN** no such step is offered of them

### Requirement: Status bar: Fourfold counts the pieces left

The status bar SHALL read `Pieces left: {n}`, n being the regions without four
shaded squares, whatever the piece's shape. It SHALL say nothing once none is
left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6dn:e1ababb1j5ia5a4` is opened
- **THEN** the status bar reads "Pieces left: 6", then "Pieces left: 5" once
  the first is placed, and nothing of its own once the board is solved

### Requirement: Look: A region's shaded squares are drawn as one piece

The board SHALL draw a region's shaded squares that lie side by side as one body, apart
from the next region's, so that a piece's shape is seen at a glance. A region's four
SHALL wear their shape's color, so that two like pieces side by side are too.

#### Scenario: Two regions' shaded squares side by side

- **WHEN** two shaded squares side by side lie in different regions
- **THEN** a gap is drawn between them
