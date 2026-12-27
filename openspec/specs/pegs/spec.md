# pegs Specification

## Purpose
Pegs (peg solitaire), the puzzle of jumping pegs over one another, removing each
peg jumped, until one remains. This spec holds the rules and what a Random
board promises, the drag and the keyboard jump, what the hint and Solve do and
say, and how the board is drawn.

## Requirements

### Requirement: Rules: Pegs is won when one peg remains

A jump SHALL move a peg two cells along a row or column, over a peg beside it
into the empty hole beyond, and SHALL remove the peg jumped. The game SHALL be
complete when exactly one peg remains. The board SHALL be one of three types:
Cross, Octagon or Random. A Random board SHALL be built by playing jumps
backwards from a single peg, so it can always be finished, and SHALL touch all
four edges of its grid.

#### Scenario: Cross board generation and play

- **WHEN** a new Cross game is created at 7×7
- **THEN** the board has a cross-shaped layout with a central hole and pegs elsewhere inside the cross
- **AND** a valid jump move (drag peg over adjacent peg into hole) removes the jumped peg and places the jumping peg at the target
- **AND** when exactly one peg remains, `status` returns completed

#### Scenario: Random board generation

- **WHEN** a new Random game is created
- **THEN** the generator builds the board by reverse-moves from a single peg
- **AND** the resulting board touches all four edges of the grid
- **AND** the board is guaranteed soluble (every move is reversible)

### Requirement: Params: Pegs params are a size and a board-type word

Params SHALL encode as `{w}x{h}` followed, in the full form only, by the board
type as a lowercase word: `cross`, `octagon` or `random`. Decoding SHALL read a
string with nothing after the size as a Cross board, and SHALL refuse any
other text there.

#### Scenario: The three words

- **WHEN** `5x7cross`, `7x7octagon` and `5x5random` are decoded
- **THEN** they are a 5×7 Cross, a 7×7 Octagon and a 5×5 Random board, and
  their short forms are `5x7`, `7x7` and `5x5`

#### Scenario: A string with no word

- **WHEN** `5x7` is decoded
- **THEN** the board is a Cross, and its full encoding is `5x7cross`

### Requirement: Params: Pegs refuses a board its type cannot make

When a board is to be dealt, and only then, `validateParams` SHALL refuse a
width or a height of 3 or less, a Cross board unless each side is 5, 7 or 9
and they are not both 5, and an Octagon board unless it is 7×7. A grid of more
than 10,000 cells SHALL be refused whether it is to be dealt or arrives with
its description.

#### Scenario: A Cross with both sides 5

- **WHEN** `5x5random` is changed to `5x5cross` and checked for dealing
- **THEN** it is refused with "This board type needs each side to be 5, 7 or
  9, and not both 5."
- **AND** the same params are not refused for a board that arrives with its
  description

#### Scenario: An Octagon of another size

- **WHEN** `7x7octagon` is changed to `7x9octagon` and checked for dealing
- **THEN** it is refused with "This board type is only supported at 7×7."

### Requirement: Params: The menu and the copied text are the engine's

Pegs' board menu SHALL group the boards by type, each titled by its type and
size, and its copied text SHALL be the value of each square a character, `2`
for a square the board lacks.

#### Scenario: A preset's title

- **WHEN** the Type menu is opened
- **THEN** the Cross boards are offered under Cross, as `Cross: 7x7`

### Requirement: Description: Pegs descriptions are one letter for each cell

A Pegs description SHALL hold one letter for each cell of the `w` × `h` grid in
reading order: `P` a peg, `H` an empty hole, `O` a cell that is not part of
the board. `newState` SHALL refuse any other character, and a description
longer or shorter than the grid. It SHALL refuse a board with fewer than two
pegs, on which no peg could ever jump, and a board with no empty hole, each in
a sentence of the game's own.

#### Scenario: The dealt 5×7 Cross

- **WHEN** `OPPPOOPPPOPPPPPPPHPPPPPPPOPPPOOPPPO` is read as a `5x7cross` board
- **THEN** its first two rows and its last two are each three pegs between two
  cells off the board, its three middle rows are five cells wide, and its one
  hole is the middle cell of the fourth row

#### Scenario: A board with no hole

- **WHEN** the `H` of that description is changed to `P`
- **THEN** the board is refused with "This game ID has no empty hole for a peg
  to jump into."

### Requirement: Description: Pegs is played from its description alone

Pegs SHALL be played from its description (`described-position`): its
directory holds the description, its plants and its cases, and the position
engine plays the jump, the deal, the hint and the drawing. A jump SHALL be
made by a carry (`play.gestures`), and the keyboard's cursor SHALL start on,
and stay on, the squares the board has.

#### Scenario: The cursor keeps to the board

- **WHEN** a Cross board is dealt and the player presses an arrow key toward
  a corner the board does not have
- **THEN** the cursor is shown on the first square the board has, and stays
  there

### Requirement: Description: A board with no jump to make is refused

A described board with no hole and more than one peg, or with no peg, SHALL be
refused as having no solution, as one with a peg cut off for good is.

#### Scenario: No hole

- **WHEN** the ID `2x1cross:PP` is opened
- **THEN** it is refused with no solution

### Requirement: Solver: Pegs' Solve move leaves one peg where the search's line of jumps ends

Pegs' Solve move SHALL leave one peg on the square where the line of jumps
that Solve's search found ends.

#### Scenario: A lost position

- **WHEN** the player's position cannot finish and the dealt board can
- **THEN** Solve leaves the one peg where a line of jumps from the dealt board ends

### Requirement: Controls: A peg jumps by a drag, or from the keyboard

Pressing on a peg SHALL pick it up, the peg SHALL follow the pointer, and
releasing it SHALL make the jump where it is released on a legal landing and
otherwise SHALL end the drag with no move. From the keyboard, select on a peg
under the cursor SHALL arm a jump; an arrow SHALL then jump that way where a
peg and then a hole lie in its direction, moving the cursor to the landing;
select again SHALL disarm it.

#### Scenario: Drag input

- **WHEN** the player presses LEFT_BUTTON on a peg
- **THEN** the drag starts and the peg is visually lifted from its source cell
- **WHEN** the player drags (LEFT_DRAG)
- **THEN** the peg follows the mouse position
- **WHEN** the player releases (LEFT_RELEASE) on a valid jump target
- **THEN** the jump move is executed
- **WHEN** the player releases on an invalid target
- **THEN** the drag is canceled with no move

#### Scenario: Keyboard cursor with jump-select

- **WHEN** the cursor is on a peg and the player presses CURSOR_SELECT
- **THEN** the cursor enters jumping mode
- **WHEN** an arrow key is pressed while in jumping mode
- **THEN** if the direction has a peg then a hole, the jump is executed and the cursor moves to the target
- **WHEN** CURSOR_SELECT is pressed again while jumping
- **THEN** jumping mode is canceled

### Requirement: Controls: Pegs disarms a keyboard jump when the board changes under it
Pegs SHALL disarm its armed keyboard jump whenever the midend replaces the game
state, so that a selected jump cannot act on a board that no longer holds the
peg it was aimed at.

#### Scenario: an undo disarms a selected jump

- **GIVEN** a keyboard jump armed on a peg with the cursor over it
- **WHEN** the player undoes the move that placed that peg, and then presses an
  arrow key
- **THEN** the press starts no jump and moves the cursor as usual
- **AND** no error reaches the player

### Requirement: Controls: Pegs' cursor keeps to the board's cells

The keyboard cursor SHALL start on the board's first cell in reading order,
and an arrow SHALL NOT move it onto a cell that is not part of the board. With
a jump armed, an arrow whose direction does not hold a peg and then a hole
SHALL disarm the jump and leave the cursor where it is. Select on a hidden
cursor SHALL only show it, and select on an empty hole SHALL arm nothing. A
pointer press on a peg SHALL hide the cursor and disarm an armed jump.

#### Scenario: An arrow toward a cut corner

- **WHEN** the cursor is on the first peg of a Cross board's top row and the
  left arrow is pressed
- **THEN** the cursor stays on that peg

#### Scenario: An armed jump with nowhere to land

- **WHEN** a jump is armed on a peg of a fresh Cross board's top row and the up
  arrow is pressed
- **THEN** no jump is made and the cursor does not move
- **AND** the next arrow is a cursor move and makes no jump

### Requirement: Hint: Pegs' hint offers the first jump of a line that leaves one peg

Pegs' hint SHALL search for a line of jumps leaving one peg and offer its
first jump.
It SHALL judge the other jumps from the same position within a work allowance
per request, and a step SHALL say about those jumps only what the hint checked.
A step SHALL be completed by its own jump alone, the same peg into the same
hole, and any other jump SHALL drop the plan.

#### Scenario: Following the hint from the dealt board

- **WHEN** the player follows every step from a dealt board of any preset
- **THEN** the board ends with one peg

### Requirement: Hint: Pegs' hint shows a jump that would cut a peg off

Where a jump other than the one offered would leave a peg that no peg can ever
arrive beside, at once or after any jump that follows it, the step SHALL stripe
that jump and outline that peg.

#### Scenario: A jump that would cut a peg off

- **WHEN** some jump other than the one offered would leave a peg that no peg can ever arrive beside
- **THEN** the step stripes that jump, outlines that peg, and says the striped jump would cut it off

### Requirement: Hint: Pegs' hint clears a shape as one journey

Where no other jump would cut a peg off, and the line opens with three or six
jumps that empty a line of three or a two-by-three block and leave every other
peg where it began, the hint SHALL offer those jumps as one journey with the
shape striped.

#### Scenario: A line of three cleared

- **WHEN** no other jump would cut a peg off, and the line opens with three jumps that empty a row of three pegs and leave every other peg where it began
- **THEN** the hint offers the three jumps as one journey, each step striping the row

### Requirement: Hint: Pegs' hint claims about the other jumps only what the search settled

Where the step shows neither a jump that cuts a peg off nor a shape to clear,
it SHALL stripe the other jumps proved unable to finish, and draw an arrow
along each where they are several. Where every other jump was settled and
those that avoid a dead end are fewer, it SHALL draw an arrow on each of those
instead and say only they do. A step SHALL say every jump avoids a dead end
only where a finish was found after each one.

#### Scenario: The only jump that can finish

- **WHEN** every jump but one from the position leaves a board no line of jumps finishes from
- **THEN** the step for the remaining jump says every other jump leads to a dead end

#### Scenario: A jump the search could not settle

- **WHEN** some other jump was proved to lose and another was neither found to finish nor proved to lose within the allowance
- **THEN** the step stripes only the jump proved to lose, and does not say that every other one avoids a dead end

### Requirement: Hint: Pegs' hint calls a peg stranded only where no peg is beside it

Where nothing about the other jumps is settled, a step SHALL call a peg
stranded only where no peg is beside it: either now, with the offered jump
landing beside it, or after another jump that the step stripes, with a peg
still beside it after the offered jump. The step SHALL NOT say that such a
jump loses.

#### Scenario: A stranded peg

- **WHEN** nothing about the other jumps is settled, a peg has no peg beside it, and the offered jump lands beside it
- **THEN** the step outlines that peg, calls it stranded, and asks the player to go back for it

### Requirement: Hint: Pegs' hint refuses, outlining them, where pegs are cut off for good

Where the board holds pegs no jump can ever involve again and more than one peg
is left, the hint SHALL refuse, outlining those pegs, with a sentence that says
they are cut off and asks the player to undo.

#### Scenario: A peg cut off

- **WHEN** a peg has no peg beside it and no peg can ever arrive beside it, and another peg remains
- **THEN** the hint refuses, outlines the peg, says it is cut off, and asks the player to undo

### Requirement: Hint: Pegs' hint says the last jump finishes, and otherwise may name the jump alone

Where one jump leaves one peg, the step SHALL say that the jump finishes with
one peg and SHALL say nothing of any other jump. Where a step has nothing else
to show (no jump that cuts a peg off, no shape to clear, nothing settled about
the other jumps, and no stranded peg), it SHALL name the jump alone, by the
peg and the hole it rings.

#### Scenario: Two pegs left

- **WHEN** two pegs sit side by side with an empty hole beyond one of them, and
  no other peg is on the board
- **THEN** the step rings the far peg and that hole and says the jump finishes
  with one peg

### Requirement: Hint: Pegs' hint gives the first reason that holds

A step SHALL give the first of these that holds: the jump finishes; another
jump would cut a peg off at once; another jump would cut one off whatever is
jumped next; the line opens by clearing a shape; something is settled about
the other jumps; a stranded peg the jump lands beside; another jump that would
strand a peg. Of several jumps that cut a peg off alike, it SHALL show the one
whose peg starts nearest the offered jump's.

#### Scenario: A cut-off comes before a shape

- **WHEN** another jump would cut a peg off, and the line also opens with
  three jumps that clear a row and leave every other peg where it began
- **THEN** the hint is one step that stripes the other jump and outlines the
  peg, and not a journey of three

### Requirement: Status bar: Pegs counts the jumps made

The game's own words in the status bar SHALL be `Moves: ` and the number of
jumps made on the board.

#### Scenario: One jump

- **WHEN** the player makes one jump
- **THEN** the status bar reads `Moves: 1`

### Requirement: Look: Pegs draws its pegs as pieces on a quiet board

The board SHALL be drawn as pieces on a quiet surface, with no bevel: it is
not a thing the player moves. Every playable cell SHALL be the plain cell
surface, with the surface's grid line between two cells and round the board's
outline, whatever its shape. A peg SHALL be the collection's disc piece, inset
on its cell, in a color no mark drawn on the board uses. An empty hole SHALL
be a ring on that surface, never a fill of its own, so no state is a step of
gray.

#### Scenario: A peg and a hole on one surface

- **WHEN** a board holding pegs and one empty hole is drawn
- **THEN** every playable cell is the same cell surface
- **AND** each peg is a disc in the peg's color and the hole is an unfilled ring

### Requirement: Look: Pegs' marks sit beside the peg and never recolor it

The keyboard cursor SHALL be drawn at the corners of its cell, beside the peg
or the hole, and SHALL NOT recolor either. A peg picked up from the keyboard
SHALL keep its own color inside a ring in the held color. A hint's rings and
outline SHALL be drawn in the margin beside the peg. A hint's arrow SHALL be
laid over the pegs, from the edge of the peg that jumps, across the peg it
jumps, toward the hole.

#### Scenario: The cursor is beside the peg

- **WHEN** the keyboard cursor is on a peg
- **THEN** the peg is drawn in the peg's color
- **AND** the cursor's mark is at the corners of the cell

#### Scenario: A held peg wears a ring

- **WHEN** a peg is picked up from the keyboard
- **THEN** it is drawn in its own color inside a ring in the held color
- **AND** the cursor's corner mark is not drawn on that cell

#### Scenario: An arrow crosses the peg it jumps

- **WHEN** a hint draws an arrow on a jump
- **THEN** the arrow's line is drawn after the jumped peg and over it, and the
  peg keeps its color on either side of the line

### Requirement: Look: The Pegs win flash lights a playable cell

The win flash SHALL sweep the board's playable cells from the bottom left to
the top right, and a lit cell SHALL be filled with a flash color. A square
that is off the board SHALL never be lit.

#### Scenario: A lit cell

- **WHEN** the win flash's highlight is on a playable cell
- **THEN** the cell is a flash color, its peg or hole drawn on it as usual
