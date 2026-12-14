## REMOVED Requirements

### Requirement: Rules: A ball toggle updates the guess count, and a locked cell takes none

**Reason**: A square holds a ball, a cross or neither, as on every board of two
values; there is no lock apart from the cross.
**Migration**: The secondary press crosses a square out; a press on a filled
square empties it.

### Requirement: Rules: A line lock follows the majority of its cells

**Reason**: The line mark fills the open squares of the line.
**Migration**: "Controls: A secondary press crosses a square out, or a line
from its rim".

### Requirement: Controls: A secondary press marks a square known, or its whole row or column from the edge

**Reason**: Replaced by the cross.
**Migration**: "Controls: A secondary press crosses a square out, or a line
from its rim".

### Requirement: Controls: Black Box takes its presses, its cursor and its select keys from its target verbs

**Reason**: The fill board's input is every fill game's.
**Migration**: `described-fill-game`.

### Requirement: Controls: A Black Box drag repeats a ball or a mark inside the box and fires nothing

**Reason**: The fill board's sweep is every fill game's.
**Migration**: `described-fill-game`.

### Requirement: Look: What is settled sits on the lifted surface

**Reason**: A rim slot shows a small box until its laser is fired and its
result after; a crossed square is told by its cross.
**Migration**: none.

### Requirement: Look: A known square with no ball holds the ruled-out cross

**Reason**: The cross is the mark itself.
**Migration**: "Controls: A secondary press crosses a square out, or a line
from its rim".

### Requirement: Look: Black Box's win flash lights the squares of the box and never a laser square

**Reason**: The win effect is the fill board's.
**Migration**: `described-fill-game`.

## ADDED Requirements

### Requirement: Controls: A secondary press crosses a square out, or a line from its rim

A secondary press on an empty square of the box SHALL cross it out, and either
press on a filled square SHALL empty it. A secondary press on a rim slot SHALL
cross every open square of the line it looks into, or where none is open, take
the line's crosses off.

#### Scenario: A column crossed from above

- **WHEN** the player right-clicks the slot above a column with open squares
- **THEN** each open square is crossed out and each ball stays

## MODIFIED Requirements

### Requirement: Rules: A laser is fired once

A press on a slot whose laser is fired SHALL make no move and change nothing
on the board.

#### Scenario: Firing a laser records its result

- **WHEN** the player fires a laser
- **THEN** its result is written at its slot, and at the slot it came out at
- **AND** a second press there makes no move

### Requirement: Rules: A reveal is gated on the ball count

The check button SHALL show only while the balls marked number from `minballs`
to `maxballs`. More balls than `maxballs` SHALL be flagged live on the balls.

#### Scenario: Reveal is gated on the ball count

- **WHEN** fewer balls than `minballs` are marked
- **THEN** there is no button to press

### Requirement: Rules: A verify shows one laser that tells the guess from the answer

A check of balls that do not send every laser where the hidden ones do SHALL
show one such laser in the error color, deterministically chosen, firing it
where it was not fired, and leave the board unsolved.

#### Scenario: An inconsistent verify shows one error and does not reveal

- **WHEN** the player checks balls that a fired laser contradicts
- **THEN** exactly one laser is shown wrong, and no ball is revealed

### Requirement: Rules: A guess no laser tells from the answer is accepted

A check of balls that send every laser, fired or not, where the hidden ones do
SHALL solve the board.

#### Scenario: A correct reveal is solved

- **WHEN** the marked balls are the hidden ones and the player checks them
- **THEN** `status` returns `"solved"`

### Requirement: Rules: Black Box verifies guesses, and a reveal is a win

`status` SHALL return `"solved"` once a check is accepted and `"ongoing"`
otherwise. A Black Box board SHALL never be lost.

#### Scenario: The status text after a win

- **WHEN** the marked balls are the hidden ones and no check is made
- **THEN** `status` returns `"ongoing"`

### Requirement: Rules: Black Box checks marks against its answer

Black Box SHALL implement `findMistakes`, reporting every ball on a square
with none and every crossed square that holds one.

#### Scenario: Right marks pass

- **WHEN** every ball marked is on a ball and every cross on an empty square
- **THEN** `findMistakes` reports nothing

### Requirement: Params: Black Box refuses params that cannot be played

The params SHALL be refused where `minballs < 1`, where `minballs` is more
than `maxballs`, and where the balls do not leave a square empty: the most of
them for a board to be dealt, the fewest for an ID's board to load.

#### Scenario: Invalid params are rejected

- **WHEN** a board is asked for with `minballs: 0`, with
  `minballs > maxballs`, or with `maxballs >= w*h`
- **THEN** it is refused as "No. of balls must be at least 1.", "No. of balls
  may not have a minimum greater than its maximum." or "No. of balls must be
  less than the number of squares, N."

### Requirement: Description: Black Box descriptions are obfuscated ball-layout bitmaps

A desc SHALL encode `[w, h, ball1x, ball1y, …]` as a byte-per-value bitmap,
apply the shared `obfuscateBitmap` SHA-1 masking, and hex-encode the result.
The balls SHALL be read in any order.

#### Scenario: A description round-trips through obfuscation

- **WHEN** a dealt desc is opened
- **THEN** the hidden balls are the ones dealt, as many as the params allow

### Requirement: Description: A Black Box description holds each ball once, and as many as the params allow

A description SHALL be lowercase hex digits alone, four for the board's size
and four for each ball. One cut off part-way SHALL be refused as too short,
one that puts two balls on one square as repeating a number, and one holding
fewer balls than `minballs` or more than `maxballs` as contradicting itself.

#### Scenario: A dealt board of three balls

- **WHEN** a desc of four balls is opened under `w5h5m3M3`
- **THEN** it is refused

### Requirement: Generation: A dealt board has one answer across its whole ball range

A board SHALL be dealt only with one answer, judged against the params' whole
range of ball counts.

#### Scenario: A dealt board

- **WHEN** a board is dealt for any preset
- **THEN** its answer count is one

### Requirement: Solver: Solve guesses the real balls and reveals

Solve SHALL mark exactly the hidden balls, cross every other square and pass
the check.

#### Scenario: Solve replaces the guesses with the answer

- **WHEN** the player invokes Solve with some balls marked wrongly
- **THEN** the balls marked are exactly the hidden ones and `status` returns
  `"solved"`

### Requirement: Solver: Black Box plays only boards with one answer

A Black Box board's answers SHALL be the layouts, within the params' ball
count, that send every laser, fired or not, where its hidden balls do.

#### Scenario: A count against every layout

- **WHEN** a board's answers are counted
- **THEN** every laser's result is a clue of the count, fired or not

### Requirement: Controls: A primary press on the edge fires a laser, or shows again one already fired

A primary press on a rim slot SHALL fire the laser that enters there. A fired
laser's two slots, or its one, SHALL be lit while the pointer holds either or
the keyboard cursor rests on one.

#### Scenario: A laser that hit is pressed again

- **WHEN** the player holds the button on a slot showing `H`
- **THEN** no move is made, and the slot is lit until the button is let go

### Requirement: Controls: The corner button checks the guess while the ball count allows it

The top-left corner SHALL hold the check button while the marks break no rule
and the last move was not a check that failed, and a primary press or Enter
there SHALL make the check.

#### Scenario: The button comes and goes with the count

- **WHEN** the third ball is marked on a 5×5 board of three balls
- **THEN** the button shows
- **AND** after a check that fails it is gone until another move is made

### Requirement: Hint: The hint's steps only add marks

The hint's steps SHALL only ever add marks or fire lasers, and the last SHALL
press the check.

#### Scenario: A board with marks on it

- **WHEN** the hint is asked about a board with balls and crosses that the
  check passes
- **THEN** no step takes a ball or a cross off

### Requirement: Hint: A fired laser settles the first unsettled square on its path

The hint SHALL settle a square by following a fired laser through the squares
already settled to the first one nothing has settled, and concluding that the
square holds what does not send the laser somewhere it did not go. A laser
that came out SHALL be followed from either end.

#### Scenario: A square a laser settles

- **WHEN** a fired laser came out at its other numbered end, and a ball on the
  first unsettled square along its path would keep any ray from running
  between those ends
- **THEN** the step rings that square, outlines both slots, says the square
  must be empty, and crosses it out

### Requirement: Hint: A settled square is shown by a mark, in one step

A settled empty square SHALL be shown by crossing it out and a settled ball by
marking it, in one step.

#### Scenario: A settled ball

- **WHEN** a fired laser settles that a square holds a ball
- **THEN** one step marks a ball there, ringing the square and outlining the
  slots of that laser

### Requirement: Hint: With every laser fired, the hint offers a layout it searched for

When no laser settles a square on its own and no laser left to fire would tell
more, the hint SHALL offer balls that send every laser where it went, found by
a bounded search that keeps the player's marks. Past the search's budget it
SHALL refuse with `SEARCH_OUT_OF_REACH`.

#### Scenario: A search past its budget

- **WHEN** the search runs past its budget
- **THEN** the hint refuses with `SEARCH_OUT_OF_REACH`

### Requirement: Status bar: Black Box's status bar counts the balls marked and says when to check

The status bar SHALL read "Balls marked: N / M", or "N / min-max" for a board
with a range, followed after " · " by "Press the button to check." while the
button shows, or "Wrong! Guess again." after a check that failed, and by
"Errors: N" once a check has failed.

#### Scenario: Guessing up to the count and past it

- **WHEN** one ball, then three, are marked on a 5×5 board of three balls
- **THEN** the bar reads "Balls marked: 1 / 3", then "Balls marked: 3 / 3 ·
  Press the button to check."
