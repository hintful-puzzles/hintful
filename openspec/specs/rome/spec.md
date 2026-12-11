# rome Specification

## Purpose
Rome, the puzzle of filling empty cells with arrows so that no outlined area
repeats an arrow and following the arrows from anywhere leads to a goal, with
pencil marks and a mistake check that also reports an arrow which breaks no
rule but contradicts the unique solution.

## Requirements

### Requirement: Rules: Rome is complete when every arrow leads to a goal

Completing the board SHALL report the game solved, and a board is complete
when every square is filled and the rules its description states hold of it:
following the arrows from any square leads to a goal, and no outlined area
holds an arrow twice.

#### Scenario: Completing the grid wins

- **WHEN** the final arrow is placed so every square leads to a goal with no loop
  and no duplicate arrow in any region
- **THEN** the game is reported solved

### Requirement: Rules: Mistake-checking reports the rule violations the board shows

Mistake-checking SHALL report the rule violations the board already shows as
the player works, read from its rules (`Game.rules`): an arrow pointing off
the grid, an arrow duplicated inside an outlined region, and each square of a
loop. A square whose arrows lead into a loop without being on it SHALL NOT be
reported for the loop.

#### Scenario: A duplicate arrow in a region is flagged as a mistake

- **WHEN** two squares in the same outlined region hold the same arrow direction
- **THEN** `findMistakes` flags both squares and Check & Save is hard-blocked

#### Scenario: A loop is flagged, and the square leading into it is not

- **WHEN** four squares' arrows go round in a loop, and a fifth square points
  into it
- **THEN** `findMistakes` flags the four squares of the loop, and not the fifth

### Requirement: Rules: Rome mistake-checking covers arrows and marks that break no rule

Separately from the rule violations, mistake-checking SHALL make the
collection's check of entries and notes (`ts-engine`, "A mistake check
compares with the one answer, hidden or not" and "A candidate note that
excludes the answer is a mistake"), against the solution Rome's solver derives
from the fixed clues alone. A square already reported for a rule violation
SHALL NOT be reported a second time by this check.

#### Scenario: A legal-looking arrow that contradicts the solution is flagged

- **WHEN** an arrow is placed that breaks no rule but differs from the unique
  solution's arrow for that square
- **THEN** it is reported as a mistake and Check & Save is hard-blocked

### Requirement: Rules: A replayed off-grid mark leaves no note

Executing a pencil move SHALL leave no mark pointing off the grid, so a move
log that holds such a mark replays without one.

#### Scenario: A replayed off-grid mark leaves no note

- **WHEN** a pencil move for an arrow pointing off the grid is executed
- **THEN** the square's marks are unchanged by it

#### Scenario: The hint survives a move log ending in an off-grid mark

- **WHEN** the hint is asked on a board after a move log that ends in a pencil
  mark pointing off the grid
- **THEN** the hint answers instead of throwing

### Requirement: Rules: An arrow placed pointing off the grid stays a move

No control SHALL place an arrow that points off the grid: a key, an
on-screen key and a drag off the edge each make no such move. An arrow a
move log places pointing off the grid SHALL remain a move, which the board
flags as an error at that square alone.

#### Scenario: A left arrow typed on the left edge

- **WHEN** the cursor shows on an empty square of the first column and `4`
  is typed
- **THEN** no move is made

#### Scenario: An up arrow in the top row is placed and flagged

- **WHEN** a move log's up arrow in a top-row square is executed
- **THEN** the arrow is placed, and that square alone is flagged as an error

### Requirement: Params: A Rome params string is its declared codec's, and one with no difficulty letter is Easy

Rome's params (a width, a height and a difficulty), their bounds and their
encoding SHALL be those its `paramConfig` and its declared codec give
(`engine-params`, "A game declares its params encoding once, and both codec
halves are derived"), with no departure from the codec grammar and no refusal
of the game's own. Decoding a string with no `d` SHALL give Easy.

#### Scenario: A string with no letter

- **WHEN** `4x4` is decoded
- **THEN** the board is Easy, and its full encoding is `4x4de`

### Requirement: Description: Rome rejects a description that breaks its shape

Reading a description SHALL refuse one that uses invalid clue characters,
that contains a region larger than four cells, or that places a goal in a
region whose size is not exactly one. Since no such board has an answer,
the refusal SHALL be that deduction cannot finish it.

#### Scenario: A goal in an oversized region is rejected

- **WHEN** a description placing a goal in a region larger than a single
  cell is read
- **THEN** it is refused as a board deduction cannot finish

#### Scenario: An area of more than four squares

- **WHEN** a description whose goal is alone and whose other eight squares
  are one area is read as a 3×3 board
- **THEN** it is refused as a board deduction cannot finish

### Requirement: Description: A Rome description is the walls, a comma, then the clues

A Rome description SHALL be its outlined areas as the engine's wall list
(`engine-params`, "The engine provides the wall-list description grammar"), a
`,`, and then the clue grid in reading order, in which `a`–`z` is a run of 1
to 26 empty squares and `U`, `D`, `L`, `R` and `X` are a fixed up, down, left
and right arrow and a goal. A missing comma, and a clue grid running past its
count, SHALL be refused.

#### Scenario: A generated description round-trips

- **WHEN** a description is generated and then decoded into a board and
  re-encoded
- **THEN** the resulting description is identical

#### Scenario: A dealt 4×4 board

- **WHEN** `9a1aba2b,cLeRDXcL` is read as a 4×4 board
- **THEN** the first nine borders within the rows are walls and the tenth is
  open, so the bottom row's first two squares share an area
- **AND** the clues are a left arrow ending the top row, a right arrow, a down
  arrow and a goal ending the third row, and a left arrow ending the bottom
  row

#### Scenario: The comma left out

- **WHEN** the `,` of that description is taken out
- **THEN** the board is refused, naming the `c` as a character the game ID
  cannot have there

### Requirement: Generation: Rome's rules are met in one order, Easy first

The solver SHALL try its rules in this order, each only where those before it
find nothing, and the hint SHALL offer them in that order: a square down to
one arrow, an arrow its area already holds, and an arrow that would close a
loop, at Easy; the squares an area's arrows must go in, a pair, and the one
mark that leads to a goal, at Normal; and an arrow into a square that could
only point back, at Tricky.

#### Scenario: A Tricky rule on an Easy board

- **WHEN** the hint is followed from the dealt position of a board dealt at
  Easy
- **THEN** no step is a Normal or a Tricky rule: none keeps an area's arrows
  to their squares, names a pair, keeps the one mark that leads to a goal, or
  rules out an arrow into a square that could only point back

### Requirement: Solver: Rome's solver is the ladder its description states, and never guesses

Rome SHALL provide a solver that runs the ladder `rome.description.yaml`
states, compiled, in its order, to a fixpoint, and fills the grid by it, or
reports that the board is invalid or incomplete. The ladder SHALL be gated by
difficulty: the Easy techniques, then the additional Normal ones, then the
additional Tricky one. No technique SHALL suppose anything, at any
difficulty.

#### Scenario: The solver completes a soluble board without guessing

- **WHEN** a soluble board is solved at its difficulty
- **THEN** every square is filled by deduction and the result reaches a goal from
  every square with no loops and no duplicate arrows in any region

### Requirement: Controls: Rome places an arrow or a mark by drag or by keyboard cursor

Rome SHALL be played by grabbing a square and dragging a direction to place an
arrow, by right-dragging or using the pencil key to toggle a pencil mark, or by
moving a keyboard cursor and placing an arrow or a mark.

#### Scenario: Dragging a direction places an arrow

- **WHEN** a non-fixed square is grabbed and a direction is dragged and released
- **THEN** an arrow in that direction is placed in the square

### Requirement: Controls: Rome fills and cleans candidate marks in one press

Rome SHALL answer the Mark-all press. The set of arrows a square can legally
hold SHALL be per square: all four less any that would point off the grid. It
SHALL be the set the Mark-all fill writes, the solver seeds its candidates
with and the hint's populate step fills. The cleanup SHALL strike from each
empty square every arrow already placed in that square's own outlined region.

#### Scenario: The first press fills only what the grid's edges allow

- **WHEN** Mark-all is pressed on a board with unmarked empty squares
- **THEN** every such square gains the arrows it could legally hold, and a
  top-row square gains no up arrow

#### Scenario: A later press strikes within the outlined region

- **WHEN** Mark-all is pressed on a board whose empty squares are all marked
- **THEN** each empty square loses the marks for arrows already placed in its
  own outlined region, and no other mark

### Requirement: Controls: Rome offers one key per arrow, and a Clear key

Rome SHALL offer an on-screen key for each of the four arrows, and a Clear key.
Pressing an arrow key SHALL place that arrow in the selected square, or toggle
it as a mark while notes mode is on; Clear SHALL empty whichever of the two the
mode is entering. Dragging a direction out of a square SHALL keep working as it
does without the keys: the keys are a second way in and SHALL NOT replace the
drag.

#### Scenario: A square is entered without dragging

- **WHEN** an empty, non-fixed square is tapped and an arrow key is pressed
- **THEN** that arrow is placed in it

#### Scenario: The same key marks while notes mode is on

- **WHEN** notes mode is armed, a square is tapped, and an arrow key is pressed
- **THEN** that arrow is toggled as a pencil mark rather than placed, and Clear
  empties the square's marks rather than its arrow

### Requirement: Controls: A tap that commits no move selects the square

A press and release on one square that commits no move SHALL act on the
selection as a press does in every note-taking game, in both modes
(`engine-notes`, "A game whose press starts a drag joins the note-taking cell
through its tap"). A player without a keyboard has no other way to place the
cursor Rome's keys act at. A tap that does commit a move SHALL NOT select:
with notes mode off, a tap on a square holding the player's arrow clears that
arrow.

#### Scenario: A tap that commits nothing still selects

- **WHEN** a press and release land on the same empty square, in either mode
- **THEN** no move is made and the cursor is left on that square

#### Scenario: A tap on the player's own arrow

- **WHEN** notes mode is off and a press and release land on a square holding
  an arrow the player placed
- **THEN** the arrow is cleared and no square is left shown as selected

#### Scenario: A notes-mode tap on a square holding an arrow

- **WHEN** notes mode is on and a square holding an arrow is tapped
- **THEN** no move is made, and the cursor moves to that square without being
  shown, since a square holding an arrow takes no marks

### Requirement: Controls: Rome refuses a pencil mark pointing off the grid

Rome SHALL refuse a pencil mark for an arrow that points off the grid, on every
way into notes: the armed keyboard cursor, a typed or on-screen arrow key in
notes mode, and a pencil drag. Such a drag SHALL preview no mark, and its
release SHALL select the square as a drag that commits nothing does. Mark-all
never offers that mark and the solver never considers that arrow, so a hint
meeting one would have no strike to teach.

#### Scenario: Each way into notes refuses an off-grid mark

- **WHEN** the player, in notes mode on a top-row square, presses up with the
  armed cursor, presses the up arrow key, or pencil-drags off the top edge
- **THEN** no move is made, and the drag previews no mark

### Requirement: Controls: A Rome press on a fixed clue or outside the grid grabs nothing

A press on a fixed clue or a press outside the grid SHALL produce no state
change and no history entry. The line round the grid belongs to the square it
bounds, and the margin beyond that line is outside the grid, for a press and
for the release that ends it alike.

#### Scenario: A fixed clue cannot be grabbed

- **WHEN** a square holding a fixed arrow is pressed
- **THEN** no move is made and the board is unchanged

#### Scenario: A tap in the margin beside the first column

- **WHEN** a press and release land left of the grid's outline, level with a
  row whose first square is empty
- **THEN** nothing is grabbed, and no arrow is placed in that square

### Requirement: Controls: Rome's Enter and Space arm the cursor for one arrow key

Enter on a square that is not fixed SHALL show the cursor and arm it to
place: the next arrow key SHALL place that arrow and disarm, Enter again SHALL
disarm, and Space SHALL clear the square's arrow and disarm. Space on an empty
square SHALL arm the cursor to mark: the next arrow key SHALL toggle that mark
and disarm, and Space again SHALL disarm. While the cursor is armed the arrow
keys SHALL NOT move it. An arrow the square already holds SHALL make no move.

#### Scenario: Enter, then an arrow

- **WHEN** Enter and then the up arrow are pressed with the cursor on an empty
  square below the top row
- **THEN** an up arrow is placed in that square, and the next up arrow moves
  the cursor

#### Scenario: Space while placing

- **WHEN** Enter and then Space are pressed on a square holding the player's
  arrow
- **THEN** the arrow is cleared and the cursor is no longer armed

### Requirement: Controls: Rome's digits 8, 2, 4 and 6 type the arrows

With the cursor showing on a square that is not fixed, the characters `8`,
`2`, `4` and `6` SHALL enter the up, down, left and right arrow, from the
number row and the numeric keypad alike, and Backspace or Delete SHALL clear.
Each SHALL act as the on-screen key does, which sends the same character: an
arrow is placed, or toggled as a mark while the cursor is armed to mark or
notes mode is on.

#### Scenario: A digit on the selected square

- **WHEN** the cursor shows on an empty square and `6` is typed
- **THEN** a right arrow is placed in it

### Requirement: Preferences: Rome's two highlight preferences

Rome SHALL offer two highlight preferences: one highlighting the squares whose
arrows reach a goal, on by default, under the key `goal`, and one highlighting
the squares of a loop, off by default, under the key `loop`.

#### Scenario: A new game starts with the defaults

- **WHEN** a game is started with no stored preference
- **THEN** the squares whose arrows reach a goal are highlighted and the
  squares of a loop are not

### Requirement: Hint: Rome's hint is the candidate walk's, started on the implicit reading

Rome's hint SHALL be a plan of the shared candidate walk
(`engine-candidate-hints`, "A shared candidate-elimination hint plan"), its
marks those of its legend (`hint.marks`) and its sentences in Rome's own
vocabulary of arrows, squares and areas. Rome SHALL start it on the implicit
reading, under which a square with no marks holds every arrow its area has
not used that does not point off the grid.

#### Scenario: A board with no marks and no stored preference

- **WHEN** the hint is followed from the dealt position of a board with no
  preference stored
- **THEN** no step is the Mark-all fill, and a step that needs a square's marks
  pencils in that square's alone

### Requirement: Hint: A walk in a Rome hint is outlined square by square

Where a firing's premise is a walk, an arrow chain that leads back to the
square being struck, the chain SHALL be shown as the collection shows a walk
(`engine-candidate-hints`, "A premise that asserts a walk is computed and
outlined"), with the arrows themselves giving its order.

#### Scenario: A deduction is narrated by its premise, not by its move

- **WHEN** the hint's next step strikes an arrow that would close a loop
- **THEN** the sentence states that following the arrows from the named
  neighboring square leads back to this one, and the arrow chain is outlined
  with no number on any of its squares

### Requirement: Hint: Rome's hint places an arrow for one of three reasons

A step that places an arrow SHALL say one of: every other arrow has been
ruled out in the square, where its marks are down to one; every other way
the square can point is already used in its area, where the square carries
no marks; or its area must hold the arrow and only this square can still
point that way, with the area striped and why it holds the arrow said. A
technique's strikes that leave a square with no marks one way SHALL say
their reason and conclude that the square must point it.

#### Scenario: A square with no marks

- **WHEN** a square with no marks is the last empty one of an area whose
  other three squares hold arrows
- **THEN** the step places the fourth arrow and says every other way the
  square can point is already used in its area

#### Scenario: An area of three on the board's edge

- **WHEN** only one square of a three-square area on the left edge can
  still point right
- **THEN** the step says the area's three squares can point only three ways
  between them, and only this square can still point right

### Requirement: Hint: Rome's hint strikes an arrow its area already holds

The leg that strikes a placed arrow from the rest of its area SHALL stripe the
area, outline the placed arrow, and say that the area now has that arrow, so no
other square in it can point that way.

#### Scenario: The leg after a placement

- **WHEN** a hint step places an up arrow in an area whose other squares still
  carry an up mark
- **THEN** the leg that follows strikes those marks and says the area now has
  its up arrow

### Requirement: Hint: Rome's hint keeps the squares an area's arrows must go in

In an area of four squares, where one square alone can still take some arrow,
a step SHALL strike that square's other marks and say the area must hold all
four arrows and only this square can still point that way. Where two squares
of an area must take the same two arrows between them, a step SHALL outline
the pair and strike those two arrows from the area's other squares.

#### Scenario: The one square that can still point up

- **WHEN** a square of a four-square area carries marks for up and for other
  arrows, and no other square of the area can still point up
- **THEN** the step says only this square can still point up, and that its
  other marks must go

### Requirement: Hint: Rome's hint keeps the one mark that leads to a goal

Where one mark alone, anywhere on the board, still points into the group of
squares that already lead to a goal, a step SHALL ring that mark, stripe the
group, and strike the other marks of the mark's square, saying every square
must reach a goal.

#### Scenario: The last way into a goal's group

- **WHEN** every square beside the squares leading to a goal has lost its mark
  pointing into them, but one
- **THEN** the step keeps that mark and strikes the rest of its square's marks

### Requirement: Hint: Rome's hint rules out an arrow into a square that could only point back

Where a square's marks are down to up and down, or to left and right, a step
SHALL strike, from each neighbor on that line that shares its area, the mark
pointing at it, saying an arrow into it would close a loop or be the area's
second arrow that way. Each neighbor's strike SHALL be a leg of its own, told
from that neighbor's square, and the two SHALL be one journey.

#### Scenario: A square that can only point up or down

- **WHEN** a square can only point up or down, and the square above it is in
  its area and still carries a down mark
- **THEN** the step strikes that down mark, outlines the two-way square as the
  struck square's lower neighbor, and says an arrow into it would close a loop
  or be the area's second down

### Requirement: Hint: Rome's hint teaches the solve the generator graded

The hint SHALL run the techniques of the ladder the solve runs, over the
player's notes, and the arrows it places SHALL be the arrows the solve
places.

#### Scenario: The recording places what the solve places

- **WHEN** a board's hint is followed from its dealt position until it stops
- **THEN** the arrows placed, with the clues, are the solved grid

### Requirement: Look: What Rome draws

Rendering SHALL draw the region outlines, arrows and goals, pencil marks on
the side of the square each points to, an optional highlight of squares
whose arrows reach a goal, an arrow pointing off the grid in the error
color, and a duplicate arrow the player placed in the error color.

#### Scenario: The player repeats a fixed arrow

- **WHEN** the player places an arrow that a fixed arrow of its area already
  shows
- **THEN** the player's arrow is drawn in the error color and the fixed one
  keeps its ink

### Requirement: Look: The selected square is drawn with the note-taking cell's picture

The selected square SHALL be drawn with the note-taking cell's picture. A
keyboard cursor armed to await a direction SHALL additionally show a `?` in the
ink of the arrow or the mark that direction will make, which is what tells an
armed cursor from a resting one.

#### Scenario: An armed cursor prompts for its direction

- **WHEN** the keyboard cursor is armed to place an arrow, or to place a mark
- **THEN** the square shows the entry wash or the notes triangle respectively,
  with a `?` in the ink the arrow or the mark will take

### Requirement: Look: Rome draws its squares on a quiet surface and keeps its outlines

`redraw` SHALL wash every square the player fills in its area's own pale
color, neighboring areas in different ones, and draw a square holding an
arrow the puzzle fixed, or a goal, on the collection's lifted surface of a
given, with the fixed arrow in ink and the player's in the entry color. The
line between two squares of one region SHALL be the collection's surface
grid line.

#### Scenario: A fixed arrow is told by the square under it

- **WHEN** the opening frame of a board is drawn
- **THEN** every square holding a fixed arrow is the lifted surface, and
  every empty square is its area's wash

### Requirement: Look: A region's outline is content

A region's outline, the frame round the board included, is content: it SHALL
stay in ink at its full width, and where two outlines turn round a square's
corner they SHALL meet in a solid corner.

#### Scenario: An outline is stronger than a grid line

- **WHEN** a board with a region of two or more squares is drawn
- **THEN** the line between two squares of that region is the surface's grid
  line
- **AND** the line between two regions is ink

### Requirement: Look: Rome's goal takes the color for where the player is going

A goal SHALL be a disc in the collection's color for where the player is going
(the theme pair's second member), and the tint of a square whose arrows reach
a goal SHALL be that color's wash, so the squares that are settled take the
goal's hue. That tint, the error tint and the selected square's wash SHALL
each replace the square's surface.

#### Scenario: A settled square takes the goal's hue

- **WHEN** a square whose arrows reach a goal is drawn with that highlight on
- **THEN** the square is filled with the goal color's wash in place of its
  surface

### Requirement: Look: Rome's completion flash sweeps the board

The win flash SHALL cross the board's squares by the collection's sweep
(`ts-engine`, "A game gives each element a position, and the route is which
position it gives"). The selected square's highlight SHALL not be drawn while
the win flash runs.

#### Scenario: The selection through the flash

- **WHEN** a square is selected for notes and the board is won
- **THEN** no frame of the flash shows the selection's wash or its `?`
