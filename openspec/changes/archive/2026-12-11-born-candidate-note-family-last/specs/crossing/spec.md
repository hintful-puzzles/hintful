## MODIFIED Requirements

### Requirement: Rules: A full run that reads as no clue number is flagged live

Crossing SHALL show in the error color, as soon as its digits make it
certain and with no mistake check asked for (`Game.rules`), every digit of
a run that can no longer read any listed number: one with a digit that
every number of its length disagrees with, full or not, wherever in the run
that digit stands. A listed number written into two runs, or with no run
left that could read it, SHALL be drawn in the error color in the number
list and shown in conflict in the Numbers panel.

#### Scenario: A run filled with an unlisted number is framed at once

- **WHEN** the last empty cell of a run is filled so that the run reads as a
  number the list does not hold
- **THEN** every digit of the run is drawn in the error color without Check &
  Save being invoked

#### Scenario: A run is framed before it is full

- **WHEN** a digit is written into the middle square of a three-square run,
  whose first square is empty, that no listed three-digit number has in that
  square
- **THEN** that digit and every other digit of the run are drawn in the
  error color

#### Scenario: A number written twice is red in the list

- **WHEN** one listed number is written into two runs
- **THEN** that number is drawn in the error color in the list under the board

### Requirement: Params: Crossing refuses a board with no side of 4

`validateParams` SHALL refuse a board whose width and height are both below
4, and a board with a side below 2, whether it is to be dealt or comes with
its description.

#### Scenario: Both sides below the minimum

- **WHEN** parameters are validated with both width and height below 4
- **THEN** `validateParams` refuses them with "Width or height must be at
  least 4."

#### Scenario: A side of one square

- **WHEN** a 1x9 board is validated
- **THEN** it is refused with "Width must be at least 2."

### Requirement: Description: A Crossing description is validated against its board

Reading a description SHALL reject a character its place cannot hold, in the
wall section or in a clue number, whose digits are `1` to `9`. It SHALL reject
wall data that covers more cells than the board holds or fewer, a duplicate
clue number, and a clue list that the board's runs cannot read one for one,
a number too long for any run included. It SHALL reject a board with more
than one answer. An open square in no run, which upstream dealt, SHALL be
read as a wall.

#### Scenario: Upstream's open square in no run loads as a wall

- **WHEN** upstream's `4x4de:1a2a2a2a1a3,12,16,55,65,66,528,846`, whose top
  left square is open with a wall right of it and below it, is loaded
- **THEN** it loads, that square is drawn as a wall, and the board is
  finished without a digit there

#### Scenario: A description with an unknown wall character is rejected

- **WHEN** a description whose wall section contains a character outside the
  digit and `a` to `z` runs is validated
- **THEN** it is rejected as containing an invalid character

#### Scenario: A description with a duplicate clue number is rejected

- **WHEN** a description whose clue list repeats a number is validated
- **THEN** it is rejected as clues that contradict each other

#### Scenario: A description cut short is rejected

- **WHEN** a description ends before its wall section has covered the board
- **THEN** it is rejected as too short

#### Scenario: Two runs that read either number

- **WHEN** `4x3:4d4,1234,5678`, two four-square runs and two four-digit
  numbers, is read
- **THEN** it is refused as having more than one solution

### Requirement: Generation: Crossing's generator deals only uniquely solvable boards

A dealt board SHALL have one answer, and an Easy one SHALL be finished by the
description's techniques alone. On a dealt board no 2×2 block SHALL be fully
closed, the open cells SHALL be connected, and every open cell SHALL lie in a
run of two squares or more. Symmetric walls SHALL be the same turned half
round.

#### Scenario: A generated board is valid and connected

- **WHEN** an Easy board is generated
- **THEN** the description's techniques finish it, no 2×2 block of it is
  fully closed, and its open cells are connected

### Requirement: Hint: The hint names the technique, not the candidate elimination

The hint SHALL say the named technique of each step: that only one listed
number still fits the run, that a listed number still fits one run only,
that every still-fitting number agrees on a digit in this position, or that
the across and down numbers crossing in a square have only one digit in
common there. A note struck from a square SHALL be said as the digits no
still-fitting number of its run puts there.

#### Scenario: A positional deduction names what the fitting numbers agree on

- **WHEN** every listed number that still fits a run carries the same digit at
  one position
- **THEN** that cell is offered as that digit, and the explanation states that
  every number still fitting the run has it there

#### Scenario: Two crossing numbers agreeing on one digit is offered as its own deduction

- **WHEN** the numbers that can still go in a square's across run and those
  that can still go in its down run share exactly one digit there
- **THEN** that square is offered as that digit, and the explanation says the
  across and down numbers have only that digit in common

#### Scenario: A run determined by a single remaining number is offered whole

- **WHEN** exactly one unplaced listed number matches a run's length and agrees
  with the digits and notes already in it
- **THEN** the hint offers that number as a single placement filling the whole
  run, and the explanation states that only one number still fits

#### Scenario: A number with one run left is offered whole

- **WHEN** a listed number not yet written in still fits exactly one run as the
  board shows it, and that run still fits other numbers
- **THEN** the hint offers that number as a single placement filling the run,
  and the explanation states that it still fits only that run

### Requirement: Hint: A displayed hint owns the board's coloring

While a hint is displayed, the wash that marks the runs through the selected
square SHALL be suppressed, so that a washed square never means two things at
once. The selected square SHALL still be shown, on a square the hint marks
and off it.

#### Scenario: Clicking into the hint keeps it, and shows where the cursor is

- **WHEN** a hint is displayed and the player selects a square, one it marks
  or another
- **THEN** the hint stays displayed, the selected square shows its cue, and
  the runs through it are not washed until the hint is put away

### Requirement: Hint: Crossing's hint looks for a whole run first and a note last

Each step SHALL be the first the board shows of: a run only one listed number
still fits; a number that still fits only one run; a square all of a run's
still-fitting numbers agree on; a square whose across and down numbers share
one digit; and a strike of the digits no still-fitting number of a run puts
in one of its squares, its notes written first where the square has none.

#### Scenario: A whole run before a single square

- **WHEN** the board shows both a run that only one number still fits and, in
  another run, a square every still-fitting number agrees on
- **THEN** the plan's first step writes the number into its run

#### Scenario: A note nothing supports, where deduction has run out

- **WHEN** no placement follows on an Unreasonable board, and a square's notes
  hold a digit that no number still fitting its across run has in that place
- **THEN** the hint's step strikes that digit from the square's notes

### Requirement: Look: The completion flash lights the squares holding digits and never a wall

The completion flash SHALL sweep the squares holding digits, and a wall SHALL
never be lit.

#### Scenario: A wall takes no part in the flash

- **WHEN** the completion flash runs
- **THEN** squares holding digits are lit in turn, and each wall keeps its fill

## ADDED Requirements

### Requirement: Hint: A number written whole is one step

A single deduction that forces several cells SHALL be presented as one hint and
not as one hint per cell, most importantly a whole run determined by the
single remaining number that fits it. The step SHALL stay on track while the
player types the number in a digit at a time.

#### Scenario: A run filled by one deduction is a single hint

- **WHEN** a deduction determines every cell of a run at once
- **THEN** one hint is presented covering the whole run, not one hint per cell

#### Scenario: A whole number typed by hand

- **WHEN** the hint offers a five-digit number for a run and the player types
  its digits along the run one at a time
- **THEN** the step stays displayed with its remaining squares ringed, and
  the last digit completes it

### Requirement: Look: Crossing's squares are flat, a digit told by its ink

`redraw` SHALL draw the board without a bevel: nothing on it is a thing the
player moves. An open square SHALL be the collection's cell surface, a digit
on it in the entry ink, and a wall SHALL be one flat, strong fill that is told
from the surface in both schemes.

#### Scenario: Nothing on the board is beveled

- **WHEN** a board holding walls and digits is drawn
- **THEN** each wall is one flat fill and each open square one flat fill of
  the cell surface
- **AND** no filled polygon is drawn

### Requirement: Params: A symmetric size with no board is refused

A symmetric-walls size with no joined layout that has one answer SHALL be
refused, for a deal and in the Custom dialog, with a sentence naming it: a
board two squares wide and an even number long, either way round, and 4×4.
The same sizes without symmetric walls SHALL be dealt.

#### Scenario: The sizes with no symmetric board

- **WHEN** `2x6Sde`, `8x2Sde` and `4x4Sde` are validated
- **THEN** each is refused, "No 2x6 puzzle has symmetric walls." for the
  first
- **AND** `2x6de`, `4x4de` and `2x7Sde` are accepted

### Requirement: Solver: Crossing's techniques are its description's

Crossing's solver and hint SHALL run the techniques its description states,
each checked sound by the soundness check with a planted defect it finds:
a run only one number fits, a number only one run fits, a digit every fitting
number shares, crossing runs, the digits a run's numbers allow, and the two
checks that make the marks inconsistent, a full run that reads no number and
a number read twice. A check that only finds the marks inconsistent SHALL
never be a hint step.

#### Scenario: The soundness of each technique

- **WHEN** the soundness check runs on Crossing
- **THEN** each of its seven techniques is sound, and each planted defect is
  found unsound

## REMOVED Requirements

### Requirement: Generation: Crossing never generates a cell no clue can reach

**Reason**: Folded into "Generation: Crossing's generator deals only uniquely
solvable boards": the description's deal opens its walls until every open
square is joined, and deals again a board with a square no run passes
through.

**Migration**: None.

### Requirement: Generation: An Unreasonable Crossing board keeps the shape an Easy one has

**Reason**: Unreasonable is the search tier every born game deals, from the
same opening as Easy; the shape it keeps is the deal's, which one requirement
states.

**Migration**: None.

### Requirement: Generation: A Crossing board is Easy where the solver and the hint both finish it

**Reason**: The solver and the hint walk the same description's techniques,
so a board one finishes the other does; stated in "Generation: Crossing's
generator deals only uniquely solvable boards".

**Migration**: None.

### Requirement: Solver: Crossing's solver propagates what the fitting numbers allow

**Reason**: Replaced by "Solver: Crossing's techniques are its
description's".

**Migration**: None.

### Requirement: Solver: Crossing's search assumes each candidate digit of an empty cell in turn

**Reason**: The search under a born game's ladder is the engine's, with its
own budget, for every game.

**Migration**: None.

### Requirement: Solver: Crossing's solver says when a cell is left with no digit

**Reason**: The engine's ladder reports a cell with no candidate left as
contradictory for every born game.

**Migration**: None.

### Requirement: Hint: A placement the board does not yet support waits for its notes

**Reason**: The candidate walk reads an unmarked square as holding every
digit and writes a square's notes only where a step strikes from it
(`play.hintNotes: implicit`); a placement is offered only once the board
shows it, which "Hint: A number still fits a run only as the board shows
it" states.

**Migration**: None.

### Requirement: Hint: A displayed hint gives the board back as soon as the player acts

**Reason**: A born hint keeps or puts away its step by the engine's rules for
every game: a press that makes no move leaves it displayed, and a move off
its plan puts it away. The hook the hand-written game answered,
`hint.uiUpdateClears`, had no other user and is retired.

**Migration**: None.

### Requirement: Hint: One deduction is one hint

**Reason**: Replaced by "Hint: A number written whole is one step": a strike
of notes in several squares of a run is a step a square, as on every board
of notes, and the hand-written journey across them is not kept.

**Migration**: None.

### Requirement: Look: Crossing draws flat squares on a quiet surface

**Reason**: Replaced by "Look: Crossing's squares are flat, a digit told by
its ink": a born board of numbers draws an entered digit in its entry ink on
the cell surface, and does not lift the square under it.

**Migration**: None.
