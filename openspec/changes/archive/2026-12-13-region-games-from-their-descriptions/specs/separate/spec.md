## MODIFIED Requirements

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

### Requirement: Status bar: Separate's status bar says how many letters a region holds

The status bar SHALL read "`k` letters per region" (`play.status`) for a
board of `k` letters, the same at every point of play; a letter counts
nothing, so no count of clues follows it.

#### Scenario: A board of four letters

- **WHEN** the 4×4 board `ABAADBBDCADCCDCB` is opened
- **THEN** the status bar reads "4 letters per region"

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

## REMOVED Requirements

### Requirement: Rules: A new Separate board holds its letters and only the rim walls

**Reason**: Separate is its description: a fresh board on the edges is the
engine's, every edge undecided and the rim drawn as a wall.

**Migration**: None.

### Requirement: Rules: The grid rim cannot be edited

**Reason**: The rim holds no edge of the answer, so no move reaches it
(`described-fill-game`).

**Migration**: None.

### Requirement: Rules: Separate is solved when every region is a one-of-each k-omino

**Reason**: The answer check is the one the description's rules compile to,
with every open edge read as none (`play.blank`), as every born game's is.

**Migration**: None.

### Requirement: Rules: A letter repeated in a completed region is drawn as an error

**Reason**: The live errors are the rules' (`described-fill-game`), read
with a closed group's open edges as none (`play.closed`); a broken number,
the letter, is drawn red.

**Migration**: None.

### Requirement: Rules: Separate's mistake check flags an edge decided against the one partition

**Reason**: The engine's mistake check against the search's one answer, as
every born game with a search tier has.

**Migration**: None.

### Requirement: Params: Separate refuses no size of up to seven letters

**Reason**: The sizes are the description's, `w` and `h` up to 255; a player
can stop a deal, and the params refuse no size for the time it takes.

**Migration**: None.

### Requirement: Generation: Every generated Separate board is solved by its own solver

**Reason**: The deal is the engine's (`division.trees`, `deal.onceEach`),
which keeps a board only where the ladder finishes it at Easy
(`described-fill-game`).

**Migration**: None.

### Requirement: Solver: The ladder's three techniques wall and join

**Reason**: The techniques are the description's, checked sound by the
technique check, their words stated with them.

**Migration**: None.

### Requirement: Solver: Separate's search tries the region with the fewest squares to grow into

**Reason**: The search is the engine's, which branches on an undecided edge
open or a wall. Measured 2026-12-11: of 100 boards the hand-written
generator dealt at each tier of each menu size, the engine's search proved
one answer in every one within its 2,000 positions, and all but one within
100; each opened at the tier it was dealt at (design.md § "Decisions" 4).

**Migration**: None.

### Requirement: Solver: Separate's solver run says when a position is impossible

**Reason**: The engine's search stops where the rules already break on the
held values (`described-fill-game`).

**Migration**: None.

### Requirement: Controls: Separate takes its buttons, drag and cursor from the border grid

**Reason**: The input is the fill engine's answer on the edges, as every
born game on the edges has.

**Migration**: None.

### Requirement: Hint: Separate's solver is the ladder its description states, which its hint shares

**Reason**: Every born game's hint walks its compiled ladder.

**Migration**: None.

### Requirement: Hint: The plan starts from the player's no-wall marks and walls

**Reason**: Every born game's hint starts from the player's marks.

**Migration**: None.

### Requirement: Hint: Separate's marks and its keep-track verdict are the border grid's

**Reason**: The marks and the keep-track verdict are the fill engine's.

**Migration**: None.
