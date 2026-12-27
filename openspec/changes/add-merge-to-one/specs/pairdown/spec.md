## ADDED Requirements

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
be finished, in the hint's words.

#### Scenario: A merge that loses the board

- **WHEN** on `3x2de:1,1,2,0,0,4` the second 1 is dropped on the first
- **THEN** nothing is said until Check & save is pressed, which refuses the board and
  outlines the two 2s

### Requirement: Params: A size and a tier

The params SHALL be `WxH`, 2 to 6 a side, then `d` and the first letter of the tier in
the full form. A missing tier SHALL read as Easy. A tier that no board of a size has SHALL
be refused there, as every board up to 2x6 and 3x4 was graded to find: Normal at 2x2 and
2x3; Tricky at 3x3 and at a side of 2; Hard at those and 3x4.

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
one number"), no number past 512. The tiers SHALL be the merges to be looked ahead for:
at most 2 at Easy, 5 at Normal and 9 at Tricky, and more at Hard.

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

The hint SHALL ring the two smallest numbers to merge, tell them apart by their side, left
and right or upper and lower, and say what dropping them the other way round breaks: it
makes a number with no equal beside it, leaves another so, or cuts numbers off. It SHALL
outline the numbers harmed other than the two, and of a cut board the smaller side.

#### Scenario: The sum has no equal

- **WHEN** a hint is asked on `3x3de:16,8,8,8,2,4,16,1,1`
- **THEN** it rings the two 1s and says that dropping the left on the right makes a 2 with
  no 2 beside it

### Requirement: Hint: A dead end that comes later is shown by arrows

Where the other way round breaks nothing at once, the hint SHALL draw merges that lead
from it to a dead end as arrows, and stripe the numbers stranded after them. It SHALL NOT
say that those are the only merges.

#### Scenario: Two merges on

- **WHEN** a hint is asked on `3x3de:2,2,4,1,1,2,2,1,1`
- **THEN** it outlines two arrows and says that the striped numbers are stranded after them

### Requirement: Hint: A lost board is refused

On a board that can no longer be finished the hint SHALL ask the player to undo, with the
numbers that have no equal or are cut off outlined where there are any yet.

#### Scenario: A board cut in two

- **WHEN** on `6x2de:1,1,2,4,4,4,0,0,0,0,0,0` the first 4 is dropped on the second, and a
  hint is asked
- **THEN** the 8 and the last 4 are outlined and said to be cut off from the rest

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
