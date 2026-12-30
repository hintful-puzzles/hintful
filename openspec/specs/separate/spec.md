# separate Specification

## Purpose
Separate: every cell of a `w × h` grid holds one of `k` letters, each letter
occurring `w·h/k` times, and the player draws walls along the edges to divide
the grid into connected regions of `k` cells that each hold one of each letter.
The game is its description (`separate.description.yaml`); this capability
states what its params refuse and what a short params string means, its
description, its deal's tiers, its status bar and look, and its hint's words.
What the board, its input, its live errors and its hint's walk do is
`described-fill-game`'s.

## Requirements

### Requirement: Rules: A Separate board is divided into regions of one of each letter

The player SHALL draw walls along the grid's edges to divide the grid into
connected regions that each hold exactly one of each of the `k` letters. The
board is solved when the walls make such a division.

#### Scenario: A letter twice in one region

- **WHEN** walls close off a region holding the same letter twice
- **THEN** the board is not solved, and the letter is shown in red

### Requirement: Params: A Separate params string may leave out its letter count and its difficulty

Separate's params and their encoding SHALL be those its description's
settings give: the grid, the letters `n` and the tier. A params string that
gives no letter count SHALL decode with as many letters `k` as the grid is
wide (`absent: w`), whether or not it gives a height, and a string with no
difficulty letter SHALL decode as Easy.

#### Scenario: A string that leaves a field out

- **WHEN** a bare `5` is decoded
- **THEN** it is written in full `5x5n5de`
- **AND** `6x6n4`, written before the game had tiers, decodes as Easy

#### Scenario: A preset without its letter count

- **WHEN** the `n4` is taken out of the preset `6x6n4de`, leaving `6x6de`
- **THEN** it decodes as a 6×6 board with six letters, whose full encoding is
  `6x6n6de`

### Requirement: Params: Separate refuses a letter count the grid cannot be divided by

The params SHALL refuse a `k` that does not divide `w·h`, a `k` equal to the
board's own squares (`under: area`), a `k` below 2 and a `k` above 26, the
letters of the alphabet.

#### Scenario: Invalid params are rejected

- **WHEN** `5x5n3` and `5x5n25` are checked
- **THEN** each is refused

#### Scenario: One letter, or more letters than the alphabet

- **WHEN** `5x5n1` and `2x27n27` are checked
- **THEN** each is refused

### Requirement: Params: Separate refuses Unreasonable where no board needs it

The params SHALL refuse, when a board is to be dealt, an Unreasonable board
one square wide or high (`play.bounds`), one with two letters (the size's
`tiers`), and a 3×2 board (the tier's `none`), which holds three letters at
most. No such board has one partition that the ladder does not reach.

#### Scenario: Such a board is not dealt at Unreasonable

- **WHEN** a 6×1 board with three letters, a 4×4 board with two and a 2×3
  board with three are asked for at Unreasonable
- **THEN** each is refused with the sentence that no puzzle of that kind is
  Unreasonable
- **AND** a 6×1 board with three letters is still dealt at Easy

#### Scenario: Every fill of a small such board is tried

- **WHEN** every fill of a strip, of a board with two letters up to 4×4 and
  of a 3×2 board with three letters was given to the ladder, and those it
  left unfinished were counted by laying whole regions down (the
  hand-written game's test, 2026-10)
- **THEN** none of them had exactly one partition
- **AND** a 3×3 board with three letters, `AABCBABCC`, has one partition the
  ladder leaves unfinished, and opens as Unreasonable

### Requirement: Description: Separate descriptions encode the letters grid

The desc SHALL be the `w·h` letters in row-major order, each the capital
`A + v` (the letter clue's `letters`, written by `cells`), as upstream's
generator wrote it. A desc of the wrong length, or holding a character that
is no capital or a letter past the board's `k`, SHALL be refused.

#### Scenario: A description round-trips

- **WHEN** `4x4n4:ABAADBBDCADCCDCB` is opened
- **THEN** its letters are A, B, A, A and on, and its desc is written back
  the same

#### Scenario: A malformed description is rejected

- **WHEN** a 5×5 board's desc of five letters, of twenty-six, all `F` at five
  letters, or with a lowercase letter, is opened
- **THEN** each is refused

### Requirement: Generation: An Unreasonable Separate board has one answer that the solver does not reach

At Unreasonable the deal SHALL swap letters inside a part of its division
while the engine's search still proves one partition, and SHALL keep the
board only where the ladder stops short on it (`deal.onceEach`).

#### Scenario: A dealt Unreasonable board needs search and has one answer

- **WHEN** Unreasonable boards are dealt on the `parting` fixture, Separate's
  rules and techniques, at 5×5 in fives and 6×6 in fours
- **THEN** the ladder leaves each unfinished
- **AND** the search proves one partition, the one the deal drew

#### Scenario: The smallest boards and the largest preset carry the tier

- **WHEN** an Unreasonable 4×2 board with four letters, 3×3 with three, 6×2
  with three, 9×9 with three, 8×8 with four and 6×6 with six is dealt
- **THEN** each is dealt, and the lowest difficulty that solves it is
  Unreasonable

### Requirement: Generation: A Separate board is Easy where the solver and the hint both finish it

A board SHALL count as Easy where the ladder finishes it, and as
Unreasonable where it has exactly one partition that the ladder does not
reach, whatever its ID says.

#### Scenario: A board that needs search opens as Unreasonable

- **WHEN** a 4×4 ID whose board has one partition the ladder does not reach
  is entered with no difficulty letter, with `de`, and with `du`
- **THEN** each opens, and the board's params read `4x4n4du`

#### Scenario: Several answers, or none

- **WHEN** a 4×4 board whose rows and whose 2×2 blocks each hold one of each
  letter, and one of sixteen As, are opened
- **THEN** the first is refused as having more than one answer, the second
  as having none

### Requirement: Controls: Separate marks each edge a wall or no wall

A click SHALL draw a wall on the nearest edge and a right click mark it as no
wall, and the keyboard's cursor SHALL move by half a square, so that it rests
on the edges between squares as well as on the squares.

#### Scenario: A right click marks no wall

- **WHEN** the player right-clicks an undecided edge
- **THEN** the edge is marked as no wall

### Requirement: Hint: A hint sentence rests on the player's own marks

Every hint sentence SHALL rest only on letters, walls and regions joined by the
player's own marks. A step citing two regions SHALL stripe one and outline the
other and name both marks, calling a lone square a square and never a region.
A `shared-letter` or `only-way` firing's first sentence SHALL instead name a
lone square by its letter, and two lone squares that share a letter SHALL both
be outlined.

#### Scenario: Two regions are named by their marks

- **WHEN** a displayed step cites two regions of more than one square each
- **THEN** one is striped and the other outlined, and the sentence names both
  marks

#### Scenario: A lone square is named by its letter

- **WHEN** the first step of a `shared-letter` firing cites a region and a lone
  square
- **THEN** the region is striped and the square outlined
- **AND** the sentence names the square by its letter, not as a region

#### Scenario: A lone square a wall separates keeps its mark

- **WHEN** a `walled-apart` step cites a lone square and a larger region
- **THEN** one is striped and the other outlined, either of which may be the
  lone one, and the sentence calls it a square: "A wall already separates the
  striped square and the outlined region" where the square is the striped one,
  and "the striped region and the outlined square" where it is the outlined

### Requirement: Hint: A Separate hint says why its edge is forced

The hint SHALL say, of two touching regions that hold the same letter, that
they can't join, so the edge between them must be a wall; of two regions a
wall already separates, that the edge between them must be a wall too; and of
a region short of its size with one square left to take, that the edge to
that square can't be a wall.

#### Scenario: Two lone squares with one letter

- **WHEN** two neighboring squares joined to nothing both hold an A
- **THEN** the step says "These two As can't share a region, so the edge
  between them must be a wall."

#### Scenario: A region and a lone square

- **WHEN** a region the player has joined holds an A and a lone A touches it
- **THEN** the step says "The striped region already holds an A, so the
  outlined A can't join it: the edge between them must be a wall."

#### Scenario: One square left to take

- **WHEN** a region of two squares on a board of four letters has one square
  left that it may take
- **THEN** the step says "The striped region has 2 of its 4 squares and one
  square left to grow into, so this edge can't be a wall."
- **AND** of a lone A in the same case it says "This A is walled in on every
  side but one, so this edge can't be a wall."

### Requirement: Status bar: Separate's status bar says how many letters a region holds

The status bar SHALL read "`k` letters per region" (`play.status`) for a board
of `k` letters, the same at every point of play, then `Regions left: {n}`, n
being the regions not yet closed off by walls at `k` squares, right or wrong.
The count SHALL be gone once none is left or the board is solved.

#### Scenario: A board of four letters

- **WHEN** the 4×4 board `ABAADBBDCADCCDCB` is opened
- **THEN** the status bar reads "4 letters per region   Regions left: 4"

### Requirement: Look: Separate shades completed correct regions

The board SHALL shade a group its walls close off once it is a finished
region: no larger than a region (`play.closed`), and no rule broken in it,
read with every edge it does not touch undecided. The untouched board SHALL
NOT be shaded.

#### Scenario: A completed region is shaded, the rest is not

- **WHEN** the player seals one region of the unique solution (its full
  boundary) while the rest of the grid is still undivided
- **THEN** exactly that region's `k` cells render with the finished-region
  fill
- **AND** the untouched remainder does not

#### Scenario: Breaking a region clears its fill

- **WHEN** the player adds a wall inside a filled region
- **THEN** the next frame draws that region's cells without the fill

### Requirement: Look: No Separate cell is lifted as a given

No square SHALL be lifted as a given: every square holds a letter the
puzzle fixed, so there is nothing to tell the clues from (the engine's rule
for a board of walls numbered everywhere). Each letter SHALL be drawn as the
capital, in ink, and red where its region holds it twice.

#### Scenario: Every cell is the same surface

- **WHEN** an untouched board is drawn
- **THEN** no square is lifted, and each square's letter is drawn
