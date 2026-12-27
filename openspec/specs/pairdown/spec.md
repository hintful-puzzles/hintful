# pairdown Specification

## Purpose
Pair Down, the puzzle of dropping a number on an equal one beside it, the two becoming
their sum, until one number is left. This spec holds the merge, the params and the tiers
that a size lacks, what a deal promises, what the hint says is wrong with the other way to
merge, and what is said of a board that can no longer be finished.

## Requirements

### Requirement: Rules: Two equal numbers side by side merge

A move SHALL drop a number on an equal one beside it, up, down, left or right: their sum
SHALL stand on the square dropped on, and the square left SHALL be empty for good, with
nothing to land on it or cross it. The board SHALL be solved when one number is left.

#### Scenario: A merge

- **WHEN** on `3x2de:1,1,2,0,0,4` the first 1 is dropped on the second
- **THEN** the second square holds 2 and the first is empty

### Requirement: Rules: A merge is never a mistake

Pair Down SHALL mark no mistakes, and SHALL NOT say that a merge has lost the board until
Hint or Check & save is asked. Check & save SHALL then refuse a board that can no longer
be finished, in the hint's words, and SHALL say of any other that it is solvable.

#### Scenario: A merge that loses the board

- **WHEN** on `3x2de:1,1,2,0,0,4` the second 1 is dropped on the first
- **THEN** nothing is said until Check & save is pressed, which refuses the board and
  outlines the 2 above the 4

### Requirement: Params: A size and a tier

The params SHALL be `WxH`, 2 to 6 a side, then `d` and the first letter of the tier in
the full form. A missing tier SHALL read as Easy. A tier that no board of a size has SHALL
be refused there, as every board up to 2x6 and 3x4 was graded to find: Normal at 2x2 and
2x3; Tricky at those, 2x4 and 3x3; Hard at a side of 2.

#### Scenario: A tier too hard for its size

- **WHEN** a 3x3 Tricky board is asked for
- **THEN** it is refused with "No 3x3 puzzle is Tricky."

### Requirement: Description: The numbers in reading order

A description SHALL be each square's number in reading order, split by commas, 0 for an
empty one. It SHALL be refused where no merges leave one number.

#### Scenario: A board nothing finishes

- **WHEN** `2x2de:2,0,0,2` is opened
- **THEN** it is refused as having no solution

### Requirement: Generation: One way to finish, at its tier

The deal SHALL be the engine's split (`described-position`, "A start may be split from
one number"), no number past 512. The tiers SHALL be how often a merge has to be looked
ahead for, and how far: at Easy at most 2 times and by one merge, at Normal 4 and by two,
at Tricky 7 and by three, and at Hard more or further.

#### Scenario: A preset is dealt

- **WHEN** any preset is dealt
- **THEN** the board is full and has one way to finish, the order of the merges and which
  way the last one goes aside

### Requirement: Solver: Solve merges on from the player's board

Solve SHALL play the line of the engine's `merges` planner from the player's board, or
from the deal where that board is lost.

#### Scenario: Solve from a board played on

- **WHEN** Solve is chosen after a merge that can still finish
- **THEN** the board is solved from there

### Requirement: Controls: A number is carried onto its equal

The controls SHALL be those of a carried move (`play.gestures`, `carry`): a drag, two
taps, or the cursor with Enter and an arrow key, with no departure.

#### Scenario: Two taps

- **WHEN** a number is tapped and then an equal one beside it
- **THEN** the first is dropped on the second

### Requirement: Hint: The two that must merge, and what the other way round would break

The hint SHALL ring the two smallest numbers to merge, say which way to merge them (to the
right, to the left, upward or downward), and say what the other way breaks: their sum or
another number has only larger numbers beside it, or numbers are cut off. It SHALL
outline one number so left, or the smaller side of a board cut in two.

#### Scenario: The sum has no equal

- **WHEN** a hint is asked on `3x3de:16,8,8,8,2,4,16,1,1`
- **THEN** it rings the two 1s and says that to the right their 2 would have only larger
  numbers beside it, so they merge to the left

### Requirement: Hint: A dead end that comes later is explained where one merge does it

Where the other way breaks nothing at once, the hint SHALL say that it leads to a dead end.
Where a merge that cannot be avoided then loses the board either way round, it SHALL draw
that merge as an arrow and stripe what it strands: one number, or the smaller side of a
board cut in two. Else it SHALL draw none and say no more, which it never does at Easy.

#### Scenario: No one merge explains it

- **WHEN** a hint is asked on `3x3dn:1,1,32,1,2,16,1,2,8`
- **THEN** it says that merging the ringed 1s to the left leads to a dead end, and draws no
  arrow

### Requirement: Hint: A lost board is refused

On a board that can no longer be finished the hint SHALL ask the player to undo, with the
numbers that have only larger ones beside them or are cut off outlined where there are any yet.

#### Scenario: A board cut in two

- **WHEN** on `6x2de:1,1,2,4,4,4,0,0,0,0,0,0` the second 4 is dropped on the first, and a
  hint is asked
- **THEN** the last 4 is outlined and said to be cut off from the rest

### Requirement: Status bar: The merges made

The status bar SHALL count the merges made as `Moves: `, with no words of the game's own.

#### Scenario: One merge

- **WHEN** one merge is made
- **THEN** the status bar reads `Moves: 1`

### Requirement: Look: A color a number

The numbers SHALL be drawn as numbered discs in the engine's colors (`described-position`,
"Numbered discs show their values"), with no departure.

#### Scenario: Two equal numbers

- **WHEN** a board holds two equal numbers
- **THEN** their discs are one color
