## ADDED Requirements

### Requirement: Rules: Under the one-axis ruleset a block moves only along its length

Slide SHALL have a ruleset, chosen by a parameter with presets of its own,
under which a block moves only along the longer side of the rectangle that
bounds it, the key block included. A block whose bounding rectangle has equal
sides SHALL NOT move. Boards without the ruleset SHALL play as they do today,
and their game IDs SHALL load unchanged.

#### Scenario: A block is dragged across its length

- **WHEN** a block one square tall and three wide, with empty squares above
  it, is held under the one-axis ruleset
- **THEN** no square above it is one it can reach

#### Scenario: A block with equal sides

- **WHEN** a board typed by hand holds a block of two squares by two under
  the one-axis ruleset
- **THEN** the board loads, and that block cannot be moved

### Requirement: Generation: A one-axis board needs its rule

Under the one-axis ruleset, the generator SHALL deal only boards whose
shortest solution would be strictly shorter if the blocks were free to move
both ways, and SHALL deal no block that the rule keeps from ever moving.

#### Scenario: A board the rule makes no harder

- **WHEN** a candidate board's shortest solution takes as many moves with its
  blocks free as it does under the rule
- **THEN** the generator does not deal it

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

### Requirement: Params: A Slide board of more than 48 squares is refused, dealt or loaded

Slide SHALL refuse a board of more than 48 squares whether it is to be dealt
or arrives with its description: its search is an exhaustive breadth-first one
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
- **THEN** it is refused with "Width times height must be at most 48."

### Requirement: Params: A Slide board's name gives the limit on its shortest solution

The solution-length limit a board's name gives SHALL be a limit on the
shortest solution the board was dealt with, and SHALL NOT bound the player,
whose move count may pass it. The name SHALL leave out a limit of 40, the
setting's default, and SHALL say where there is none.

#### Scenario: A player takes more moves than the name gives

- **WHEN** a player on the board named "6x7, max 25 moves" makes a 26th
  counted move without bringing the key block out
- **THEN** the move is made and the status bar reads "Moves: 26 (min 25)"

#### Scenario: A limit of 40 and no limit

- **WHEN** `6x7m40` and `6x7u` are named
- **THEN** the first is "6x7" and the second "6x7, no move limit"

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
