## ADDED Requirements

### Requirement: The walk names the regions a placed value may not repeat in

Where what a placed value rules out is a list of the board's regions, the walk SHALL word its
clean, its notes, its cull and a cell whose regions hold every other value in the engine's
words, reading the regions off the units, the parts a rule holds distinct and the partitions
a placing technique strikes from. Of one cell it SHALL name only the regions that cell is in.
A description that words one of these itself SHALL be refused.

#### Scenario: A cell on no diagonal

- **WHEN** a Solo board with X on has a cell with no notes that is on neither diagonal, and
  its row, column and block leave it one number
- **THEN** the hint says every other number is already in its row, column or block, and
  names no diagonal

#### Scenario: Nothing rules a value out

- **WHEN** a board's placed values rule nothing out of any other cell, and a step pencils in
  a cell with no notes
- **THEN** the hint says nothing rules a value out of it yet, or which are still possible

#### Scenario: A game words the clean itself

- **WHEN** a board's regions are its rows, columns and blocks, and its description words
  the walk's `clean`
- **THEN** the description does not compile

## MODIFIED Requirements

### Requirement: A born game with notes hints through the candidate walk

A born game with notes SHALL be hinted by the shared candidate walk, built
from its compiled module: the regions a value is unique in from the rules
that hold a unit or a part distinct, each ladder technique a rung, and each
step worded by the description's wording for its firing. The game SHALL
write no hint code.

#### Scenario: A note struck by the hint is struck on the board

- **WHEN** a born game with notes is hinted on a board whose notes the
  mistake check vouches for, and the step rules out a value from a cell
- **THEN** the step strikes that value's note from the cell, and the cell
  keeps its other notes

#### Scenario: A technique that places without reading notes leads

- **WHEN** a technique of the description's own places, strikes nothing and
  reads no note, and a board with no notes supports it
- **THEN** the hint's first step is its placement, before the notes are set
  up, under either reading; and a firing placing several cells is one
  journey, its later legs saying how they add to the first

#### Scenario: A step named by the arm that held

- **WHEN** a technique's steps are split by arms named for its rungs, and
  its steps say `shown: value`
- **THEN** each step strikes one value, and is recorded under the rung its
  arm names, which Check & save names a move by

#### Scenario: A board in areas is walked in its areas

- **WHEN** a born game with notes has no units, and a rule holds each part
  of a dealt partition distinct, and a value has one place left in a part
- **THEN** the hint places it there, naming the part by the partition's name
  and striping it, and a placed value's cull, auto-pencil and Mark-all's
  clean strike it from what the description's techniques run on placing
  strike

#### Scenario: A board in areas whose walk is unworded is refused

- **WHEN** a placed value is ruled out of cells that are no region of the
  board's (a neighbor, a cell within reach), or what a cell may hold differs
  from cell to cell, and the description words not every one of the walk's
  `clean`, `note`, `cull` and `regionsFull`
- **THEN** the description does not compile, and the message says which of
  the two it is

### Requirement: A born game with notes is walked over every unit it has

The candidate walk of a born game with notes SHALL read a value's places in
every unit of the board's space, rows, columns, diagonals and the blocks of
the partition among its units, beside the parts of each dealt partition a
rule holds distinct. A unit a modifier adds SHALL be a unit only of a board
the modifier is on. A partition among the units stated as `blocks(a, b)`
SHALL be cut by the engine from the board's sizes; a partition stated by
any other formula SHALL be refused.

#### Scenario: A single in a block or a diagonal

- **WHEN** a value has one place left in a block, or in a diagonal of a
  board with the diagonals' modifier on, and in no unit listed before it
- **THEN** the hint places it there, naming the block by its partition's
  name or the diagonal as a diagonal, and striping it whole

#### Scenario: A placed value's reach follows the modifier

- **WHEN** a value is placed with auto-pencil on, on a board in blocks with
  areas a rule holds distinct
- **THEN** it is struck from the notes of its row, column, block and area,
  and of its diagonal only where the diagonals' modifier is on, and the
  walk names those regions

#### Scenario: A board with no unit

- **WHEN** a born board with notes has no unit and no partition a rule
  holds distinct
- **THEN** the walk strikes a placed value from the notes its placing
  techniques strike it from, finds no hidden single, and finishes a board
  the ladder finishes
- **AND** its hint lists no hidden-single rung, which no step could take

#### Scenario: A partition by another formula is refused

- **WHEN** a description states a partition by a formula other than
  `blocks(a, b)` with each side a number or a size, or states one by
  formula that is not among its units
- **THEN** the description does not compile
