# nurikabe Specification

## Purpose
Nurikabe, the puzzle of growing each number into an island of that many squares,
in a sea that is all joined. Born from its description: its rules, deal,
controls and hint.

## Requirements

### Requirement: Rules: Islands of their number's size stand in one sea

Each square SHALL be sea or island. Every island, squares joined along their
sides, SHALL hold exactly one number and have that many squares. The sea SHALL
be one group joined along sides, and SHALL cover no 2×2 block. An unmarked
square SHALL count as sea, so a board is solved once its islands are in place.

#### Scenario: A block of sea

- **WHEN** the player makes all four squares of a 2×2 block sea
- **THEN** the block is shown as an error, and the board is not solved

#### Scenario: The islands alone

- **WHEN** every square of the islands is land and no square is marked as sea
- **THEN** the board is solved

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid and the tier, with no departure from the codec
grammar: a lone size is both sides, and an absent tier Easy. Each side SHALL be
from 3 to 20.

#### Scenario: A size alone

- **WHEN** `7` is read
- **THEN** it is a 7x7 board at Easy

### Requirement: Description: An ID is the numbers

The desc SHALL be the engine's run-length numbers in reading order
(`digits: number`), `_` between two side by side, with no departure from it. A
number past the board's count of squares SHALL be refused.

#### Scenario: A number no island could have

- **WHEN** a 3x3 desc holds a 10
- **THEN** it is refused

### Requirement: Generation: Every board has one answer, which its tier's techniques find

The deal SHALL grow the islands first and put each number on a square of its
island at random. No island SHALL have more squares than the board is wide, and
at most three islands in ten SHALL be of one square, since a board of ones is
settled at a glance. No board SHALL need a search or a guess.

#### Scenario: A Tricky board

- **WHEN** a board is dealt at Tricky
- **THEN** Normal's techniques leave it unfinished, and Tricky's finish it

### Requirement: Controls: Nurikabe's controls are its description's

The controls SHALL be those `play` declares, with no departure from the
engine's: a left click places land, a right click marks sea, and each goes round
both and empty. A numbered square SHALL be dealt as land and fixed.

#### Scenario: A numbered square

- **WHEN** a numbered square is clicked
- **THEN** nothing changes

### Requirement: Hint: An Easy step reads one island or a few squares

An Easy board's steps SHALL each rest on one island and the squares round it, on
the squares beside the one it decides, on the distance from every number, or on
the sea staying joined. An island SHALL be read as far as the marks show it.

#### Scenario: A finished island

- **WHEN** a number's island has all its squares, with open squares beside it
- **THEN** a step rings those squares, outlines the island and says they must be
  sea

### Requirement: Hint: A Normal step reads where an island can go

A square SHALL count as within a number's reach where a way of squares not sea
leads to it from the number, each nearer the number than its island is large, and
none on or beside another number's island. A Normal board's own steps SHALL say
that a square is needed for an island to have room, that no number reaches it, or
that it is beside every square an island one short could take.

#### Scenario: An island with just enough room

- **WHEN** without one open square a number would reach fewer squares than its
  island has
- **THEN** a step makes that square land, with the number outlined

### Requirement: Hint: A Tricky step looks one square ahead, or at who can reach

A Tricky board's own steps SHALL say what one square, as land, would do at once: finish
an island whose sea fills a 2×2, or leave another number's island no room. Or they
SHALL say that one number alone can reach some land, or a 2×2 that has
to be broken, and that every way there takes in the ringed square.

#### Scenario: A last square that makes a block

- **WHEN** an island one square short could take a square after which the squares
  round it, and those already sea, cover a 2×2
- **THEN** a step marks that square as sea, with the 2×2 striped

### Requirement: Status bar: Nurikabe counts the numbers left

The status bar SHALL read `Clues left: {n}`, n being the numbers whose island has
not its count, every unmarked square read as sea. It SHALL say nothing once none
is left or the board is solved.

#### Scenario: A solved board

- **WHEN** the board is solved
- **THEN** the status bar says nothing of its own

### Requirement: Look: Land is solid, and sea is Boats' water

Land SHALL be drawn solid, since shading says that something is there and an island
is, as a boat is in Boats. Marked sea SHALL be drawn as Boats draws water the player
marked. No sentence of the game SHALL call a square shaded or clear.

#### Scenario: A solved board

- **WHEN** a board is solved with its sea marked
- **THEN** its islands are solid squares in a blue sea of crosses

### Requirement: Look: A number is plain on its land

A numbered square SHALL be drawn as land on the lifted surface of a given. The
number SHALL NOT turn faint once met, and a hint's outline SHALL take its square as
one of the island's and circle none (`play.plain`), since a number counts its island,
which is no block of squares.

#### Scenario: An island outlined

- **WHEN** a step outlines an island
- **THEN** the numbered square is within the outline, and no number is circled
