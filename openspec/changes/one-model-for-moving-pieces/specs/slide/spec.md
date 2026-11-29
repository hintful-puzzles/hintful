## ADDED Requirements

### Requirement: Rules: Under Lengthwise a block moves only along its length

Slide SHALL have two rulesets, "Any direction" and "Lengthwise", each with
boards of its own in the menu. Under Lengthwise a block SHALL move only along
the longer side of the rectangle that bounds it, the key block included, and
one whose bounding rectangle has equal sides SHALL NOT move.

#### Scenario: A block is dragged across its length

- **WHEN** a block one square tall and three wide, with empty squares above
  it, is held under Lengthwise
- **THEN** no square above it is one it can reach

#### Scenario: A block with equal sides

- **WHEN** a board typed by hand holds a block of two squares by two under
  Lengthwise
- **THEN** the board loads, and that block cannot be moved

### Requirement: Params: A Lengthwise board's params end in L

A Lengthwise params string SHALL end in `L`, in the short form and the full.
An "Any direction" one SHALL write nothing for its ruleset, so a game ID from
before Slide had rulesets SHALL load unchanged and play as it did.

#### Scenario: A Lengthwise board's params

- **WHEN** `8x7L` is decoded
- **THEN** it is an 8 by 7 Lengthwise board with a limit of 40, written back
  as `8x7m40L`
- **AND** `6x7m25` is an "Any direction" board, written back as `6x7m25`

### Requirement: Generation: A Lengthwise board needs its rule

Under Lengthwise, the generator SHALL deal only boards whose shortest
solution would be strictly shorter in any direction, SHALL start each from a
position furthest from the finish of those its blocks can reach, or furthest
within the solution-length limit, and SHALL deal no block that the rule keeps
from ever moving. It SHALL deal bent blocks and slabs as well as bars, and
SHALL deal no block lying along the exit's row but the key block.

#### Scenario: A board the rule makes no harder

- **WHEN** a candidate board's shortest solution takes as many moves in any
  direction as it does under Lengthwise
- **THEN** the generator does not deal it

#### Scenario: A board with no Lengthwise deal

- **WHEN** `6x6L` is to be dealt, where none of 10,000 boards drawn could be
  used
- **THEN** it is refused as having fewer than 42 squares

## RENAMED Requirements

- FROM: `### Requirement: Params: A Slide board of more than 48 squares is refused, dealt or loaded`
- TO: `### Requirement: Params: A Slide board too large to search is refused, dealt or loaded`

## MODIFIED Requirements

### Requirement: Params: A solution-length limit of zero is refused

Slide SHALL refuse a solution-length limit of zero, which asks for a board
that starts finished and which the generator provably cannot satisfy.

#### Scenario: A limit of zero is refused

- **WHEN** parameters with a solution-length limit of zero are validated
- **THEN** they are rejected with a message the custom-parameters dialog can show
- **AND** a limit of one and a negative limit are both accepted

### Requirement: Params: Slide's params write the limit as m and a number, or u

A Slide params string SHALL be `{w}x{h}` and then `m{n}` for a solution-length
limit of `n`, or `u` for no limit, which any negative limit means, the same in
the short form and the full. A bare number SHALL be read as a square board,
and a string with neither `m` nor `u` as a limit of 40. The board dealt where
none is chosen SHALL be `6x7m25`, the first of the menu's.

#### Scenario: The two preset forms

- **WHEN** `6x7m25` and `6x7u` are decoded
- **THEN** the first is a 6 by 7 board with a limit of 25, and the second the
  same board with no limit

#### Scenario: A string that names no limit

- **WHEN** `7x6` is decoded
- **THEN** the board is 7 by 6 with a limit of 40
- **AND** `6u` is a 6 by 6 board with no limit

### Requirement: Params: A Slide board too large to search is refused, dealt or loaded

Slide SHALL refuse a board of more than 48 squares in any direction, or 63
under Lengthwise, whether it is to be dealt or arrives with its description:
its search is an exhaustive breadth-first one
whose memory grows explosively with board area and, past the bound, exhausts
the heap rather than merely running slowly. The measurements that set the
bound SHALL be recorded with it.

#### Scenario: A board too large to generate is rejected with a reason

- **WHEN** parameters whose cell count exceeds the documented bound are validated
- **THEN** they are rejected with a message the custom-parameters dialog can show,
  rather than being accepted and then exhausting memory during generation

#### Scenario: A 7 by 7 board is refused with its description in hand

- **WHEN** a game ID opens with `7x7m25`, which is `6x7m25` one column wider,
  and carries a description
- **THEN** it is refused with "Any direction: the number of squares must be
  at most 48."

### Requirement: Params: A Slide board's name gives the limit on its shortest solution

The solution-length limit a board's name gives SHALL be a limit on the
shortest solution the board was dealt with, and SHALL NOT bound the player,
whose move count may pass it. The name SHALL leave out a limit of 40, the
setting's default, and SHALL say where there is none.

#### Scenario: A player takes more moves than the name gives

- **WHEN** a player on the board named "Any direction: 6x7, max 25 moves"
  makes a 26th
  counted move without bringing the key block out
- **THEN** the move is made and the status bar reads "Moves: 26 (min 25)"

#### Scenario: A limit of 40 and no limit

- **WHEN** `6x7m40` and `6x7u` are named
- **THEN** the first is "Any direction: 6x7" and the second "Any direction:
  6x7, no move limit"

### Requirement: Description: Slide refuses a count below 2, a forcefield block square and a target off the board

Slide SHALL refuse a description in which a letter is followed by a count of 0
or 1, in which `f` comes before `d`, in which a target coordinate is not a
column or row of the board, or in which anything follows the minimum move
count.

#### Scenario: A count of one

- **WHEN** the description of the dealt 6 by 7 board is loaded with its
  first `efew` written `efew1`
- **THEN** it is refused as holding a number out of range for its board

#### Scenario: A target outside the board

- **WHEN** the same description is loaded with its `,4,4,25` written
  `,6,4,25`
- **THEN** it is refused as holding a number out of range for its board
