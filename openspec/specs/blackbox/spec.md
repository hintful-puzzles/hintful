# blackbox Specification

## Purpose
Black Box, the puzzle of locating balls hidden in a rectangular arena by firing
lasers in from its edge and reading whether each one hits a ball, is reflected
back, or emerges, and where. Every reveal and every verdict on the player's
guess rests on its deterministic laser tracing.

## Requirements

### Requirement: Rules: A laser's entry is judged before it moves

For a beam entering at a range cell in a given direction, the laser engine
SHALL return an **instant hit** when a ball sits directly ahead of the entry
cell, and an **instant reflection** when a ball sits diagonally ahead-left or
ahead-right of the entry cell. A hit SHALL be prioritized over a reflection.

#### Scenario: A head-on ball produces a hit

- **WHEN** a laser is fired directly at a ball with no earlier deflection
- **THEN** the result is a hit (the entry cell shows `H`)

#### Scenario: An adjacent ball reflects the beam at entry

- **WHEN** a laser enters a cell with a ball diagonally ahead of the entry point
- **THEN** the result is an instant reflection (the entry cell shows `R`)

### Requirement: Rules: Black Box traces lasers through the arena deterministically

A beam that is neither an instant hit nor an instant reflection SHALL step
forward, turning clockwise when a ball is ahead-left and anticlockwise when a
ball is ahead-right. The laser engine SHALL return **hit** when a ball is
directly ahead, **reflect** when the beam exits its own entry cell, and
otherwise the exit range index.

#### Scenario: A clear beam exits the far side

- **WHEN** a laser is fired across an arena with no ball in its path
- **THEN** it exits at the opposite range cell

### Requirement: Rules: A laser that exits numbers both its ends

A fired laser that neither hits nor reflects SHALL number its entry and exit
cells with a shared incrementing laser number.

#### Scenario: A clear beam pairs its endpoints

- **WHEN** a laser is fired across an arena with no ball in its path
- **THEN** both the entry and exit cells carry the same laser number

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

### Requirement: Rules: A wrong verify is counted for the session

A wrong verify SHALL increment a session error counter shown in the status
bar.

#### Scenario: A wrong verify is counted

- **WHEN** the player verifies a guess that a fired laser contradicts
- **THEN** the session error counter increments and the status bar shows it

### Requirement: Rules: Black Box checks marks against its answer

Black Box SHALL implement `findMistakes`, reporting every ball on a square
with none and every crossed square that holds one.

#### Scenario: Right marks pass

- **WHEN** every ball marked is on a ball and every cross on an empty square
- **THEN** `findMistakes` reports nothing

### Requirement: Params: Black Box params are a size and a ball range

Params SHALL be `w`, `h`, `minballs` and `maxballs`, encoded
`w{w}h{h}m{minballs}M{maxballs}`. Decoding SHALL read the four letters in any
order, a letter left out keeping its default, and SHALL refuse any other
character.

#### Scenario: Params round-trip and lenient decode

- **WHEN** params `{ w: 8, h: 8, minballs: 3, maxballs: 6 }` are encoded
- **THEN** the result is `w8h8m3M6`
- **AND** decoding `w8h8m3M6` round-trips those params

### Requirement: Params: The type summary names the size and the ball count

The preset and custom type summary SHALL read `{w}x{h}, {n} balls` for a fixed
count, `{w}x{h}, {min}-{max} balls` for a range, and `ball` in the singular for
a count of exactly one. Its ball count SHALL be the label of the params field
whose keyword is `no-of-balls`, so the summary and the Custom dialog read one
declaration.

#### Scenario: The ball-count type summary reflects a range

- **WHEN** params `w8h8m3M6` are described for the type summary
- **THEN** the `no-of-balls` field reads `3-6` and the summary is
  `8x8, 3-6 balls`
- **AND** for `w8h8m5M5` the field reads `5` and the summary is `8x8, 5 balls`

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

### Requirement: Description: A damaged Black Box description is refused

The verdict on a desc SHALL reject one of wrong length, one whose de-obfuscated
header mismatches `w` or `h`, and one whose ball coordinates fall outside the
arena.

#### Scenario: A corrupted description is rejected

- **WHEN** a desc of the wrong length is validated, or one that de-obfuscates
  to a ball outside the arena
- **THEN** the verdict is a non-null error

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

### Requirement: Solver: A board with several answers does not load

`solve` SHALL say `MULTIPLE_SOLUTIONS` for a board the count proves has several
answers, so that such a board does not load.

#### Scenario: Four corners hide the middle

- **WHEN** a 3×3 game ID with balls on its four corners is opened under a count
  of 4 to 5 balls
- **THEN** it is refused as having more than one solution, and under a count of
  exactly 4 it loads

### Requirement: Solver: A count past its budget settles nothing

A count of answers that runs past its budget SHALL settle nothing: the
generator builds again, and a loaded board loads.

#### Scenario: A loaded board the count cannot finish

- **WHEN** a game ID is opened whose answer count runs past its budget
- **THEN** `solve` does not say `MULTIPLE_SOLUTIONS` and the board loads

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

### Requirement: Controls: A secondary press crosses a square out, or a line from its rim

A secondary press on an empty square of the box SHALL cross it out, and either
press on a filled square SHALL empty it. A secondary press on a rim slot SHALL
cross every open square of the line it looks into, or where none is open, take
the line's crosses off.

#### Scenario: A column crossed from above

- **WHEN** the player right-clicks the slot above a column with open squares
- **THEN** each open square is crossed out and each ball stays

### Requirement: Hint: Black Box's hint SHALL reason only from the lasers fired

Black Box SHALL provide a `hint` that reads only what the player can see: the
lasers fired, where they went and the marks on the box. It SHALL NOT read the
hidden balls, so two boards whose balls send every fired laser the same way get
the same plan.

#### Scenario: The hint gives nothing away

- **WHEN** a hidden ball is moved to another square and every fired laser still goes where it
  went
- **THEN** the hint's plan is unchanged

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

### Requirement: Hint: When nothing more settles, the hint asks for a laser

When no fired laser settles another square, the hint SHALL ask for a laser
whose path still depends on unsettled squares.

#### Scenario: Nothing settles

- **WHEN** no fired laser settles a square and some laser's path still runs through unsettled
  squares
- **THEN** the step rings one such laser and asks the player to fire it

### Requirement: Hint: With every laser fired, the hint offers a layout it searched for

When no laser settles a square on its own and no laser left to fire would tell
more, the hint SHALL offer balls that send every laser where it went, found by
a bounded search that keeps the player's marks. Past the search's budget it
SHALL refuse with `SEARCH_OUT_OF_REACH`.

#### Scenario: A search past its budget

- **WHEN** the search runs past its budget
- **THEN** the hint refuses with `SEARCH_OUT_OF_REACH`

### Requirement: Hint: The hint ends by placing unreached balls and asking for a check

Once every laser's path is settled by the balls on the board, the hint SHALL
put any balls the count still requires on squares no laser reaches, and then
ask the player to check the answer.

#### Scenario: Following the hint wins

- **WHEN** the player follows every step from a dealt board of any preset
- **THEN** the answer is checked and accepted

### Requirement: Status bar: Black Box's status bar counts the balls marked and says when to check

The status bar SHALL read "Balls marked: N / M", or "N / min-max" for a board
with a range, followed by "Press the button to check." while the
button shows, or "Wrong! Guess again." after a check that failed, and by
"Errors: N" once a check has failed.

#### Scenario: Guessing up to the count and past it

- **WHEN** one ball, then three, are marked on a 5×5 board of three balls
- **THEN** the bar reads "Balls marked: 1 / 3", then "Balls marked: 3 / 3" and
  "Press the button to check." after it

### Requirement: Look: A mistake is framed in the error color

A mistake SHALL be drawn as a frame in the error color inside the square.

#### Scenario: Check & Save with a wrong guess

- **WHEN** the player runs Check & Save with a ball guessed on an empty square
- **THEN** that square is framed as a mistake and the board is not saved

### Requirement: Look: Black Box draws its balls as pieces and lifts what is settled

`redraw` SHALL draw the board as pieces on a quiet surface, with no bevel. A
square of the box SHALL be the plain cell surface, and the line between two
squares SHALL be the surface's grid line, which each square carries on all four
sides so the board needs no frame.

#### Scenario: A covered box is the cell surface

- **WHEN** a new board is drawn, before any move
- **THEN** every square of the box is the plain cell surface
- **AND** no square is the lifted surface

### Requirement: Look: A guessed ball is the disc piece

A guessed ball SHALL be the collection's disc piece, inset on its square, in a
color that none of the marks drawn on the board uses.

#### Scenario: A ball is a piece

- **WHEN** the player puts a ball on a square
- **THEN** the square holds a disc in the ball's color, inset on its surface

### Requirement: Look: The cursor and the marks keep clear of a ball

The keyboard cursor SHALL be drawn at the corners of its square, beside a ball,
and SHALL NOT recolor it. A hint's ring and outline and a mistake's frame SHALL
sit at the edge of the square's surface.

#### Scenario: The cursor on a ball

- **WHEN** the keyboard cursor is on a square that holds a guessed ball
- **THEN** the cursor is drawn at the square's corners and the disc keeps the
  ball's color

### Requirement: Look: Black Box swaps no palette for the dark scheme and names no hue for a ball

The game SHALL declare no palette swap for the dark scheme, and its hint
sentences and help page SHALL name no hue for a ball.

#### Scenario: A hint about a ball

- **WHEN** a hint step puts a ball on a square
- **THEN** its sentence says "a ball" and names no color
