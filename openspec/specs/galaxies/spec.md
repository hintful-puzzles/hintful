# galaxies Specification

## Purpose
Galaxies, the puzzle of dividing a grid along its edges into regions that each
have two-way rotational symmetry about the one dot they contain: uniquely
solvable boards at each difficulty, a two-way drag that assigns squares to
dots, mistake highlighting, and a deduction hint narrated in terms of which dot
a square belongs to. What every game does the same way (registration, pure
moves, the win flash, the hint's refusal on a mistaken board) is in `ts-engine`
and `engine-hints`, and is not restated here.

## Requirements

### Requirement: Rules: Galaxies reports solved from its edges

The game SHALL report `solved` when the set edges divide the board into regions
that are each symmetric about the one dot at their center, with no other dot on
them and no set edge inside them.

#### Scenario: Solving and completion

- **WHEN** the player completes the partition into a valid galaxy for every dot
- **THEN** the game status becomes `solved`

### Requirement: Rules: Galaxies detects mistakes against the unique solution

Check & Save SHALL compare the board with its one answer, found from the
dots alone. It SHALL flag every arrow that names a dot whose region in the
answer does not hold its square, and every line the player has drawn that
the answer lacks.

#### Scenario: A wrong association is flagged

- **WHEN** the player associates a square with a dot other than the one the
  answer gives it, and invokes Check & Save
- **THEN** that square's arrow is flagged, and its partner's if the player
  likewise mis-associated it

### Requirement: Rules: Mistake checking covers walls as well as associations

Mistake checking SHALL cover both ways the game is played. Wall detection SHALL
NOT be left out: Galaxies is commonly played by drawing region boundaries with
no association arrows at all, and a check blind to walls would let a wrong
wall-only board pass as clean.

#### Scenario: A wall inside a single region is flagged

- **WHEN** the player draws an interior wall between two tiles that the unique
  solution places in the same region, and invokes mistake checking
- **THEN** Galaxies flags that wall, even when the board has no association
  arrows at all

### Requirement: Rules: What is incomplete is not flagged

A tile the player has not associated and a wall the player has not drawn SHALL
NOT be flagged: they are incomplete, not mistaken.

#### Scenario: A correct partial board is clean

- **WHEN** every association the player has made matches the solution, though
  the board is not yet complete
- **THEN** Galaxies flags no cells and mistake checking reports zero

#### Scenario: A wall on a true region boundary is clean

- **WHEN** the player draws an interior wall that the unique solution also has
- **THEN** Galaxies does not flag it

### Requirement: Rules: A line cannot be drawn through a dot

An edge SHALL take no line where the line would cross a dot: an edge a dot
sits on, and an edge with a dot on the corner at either end. A click on such
an edge SHALL make no move, as SHALL Enter or Space on an edge that ends at a
dotted corner, and a wall drag SHALL pass such an edge by.

#### Scenario: A dot on a corner

- **WHEN** the player clicks one of the four edges that meet at a corner a dot
  sits on, or presses Enter with the cursor on one
- **THEN** no line is drawn and no history entry is added

### Requirement: Params: A Galaxies params string may leave out its height and its tier

Galaxies' params are a size and a tier of Easy or Unreasonable, declared on
`paramConfig` and encoded by the declared codec (`engine-params`, "A game
declares its params encoding once, and both codec halves are derived").
`decodeParams` SHALL read a bare size as a square board, and a string with no
`d` segment as Easy, so the short form, which is the size alone, does not keep
an Unreasonable tier.

#### Scenario: The lenient forms decode

- **WHEN** `"7"`, `"7x7"`, `"7x7dn"` and `"7x7du"` are decoded
- **THEN** each gives a 7×7 board, Easy for the first three and Unreasonable
  for the last
- **AND** encoding each result and decoding it again gives the same parameters

#### Scenario: An Unreasonable preset in the short form

- **WHEN** `7x7du` is decoded and encoded in the short form
- **THEN** the result is `7x7`, which decodes as a 7×7 board at Easy

### Requirement: Params: Galaxies refuses to deal a 3×3 at Unreasonable

When a board is to be dealt, `validateParams` SHALL refuse a 3×3 at
Unreasonable, saying `No 3x3 puzzle is Unreasonable.`, because no 3×3 board
needs that tier. It SHALL NOT refuse those params for a game ID that brings
its own description. The range of a width and a height is declared on
`paramConfig`, and the engine refuses a value outside it.

#### Scenario: A 3×4 has Unreasonable boards

- **WHEN** a 3×4 at Unreasonable is to be dealt
- **THEN** `validateParams` does not refuse it

### Requirement: Description: Galaxies descriptions run-length encode the dots

A Galaxies description SHALL list the dots over the places a dot can be: the
centers, edges and corners of the squares, inside the border, `2w−1` to a row
and `2h−1` rows, in reading order. `a` to `y` SHALL be a white dot after 0 to
24 empty places, `A` to `Y` a black dot likewise, and `z` 25 empty places. The
empty places after the last dot are not written. `newState` SHALL refuse any
other character, an empty description, a place past the last, and a final `z`.

#### Scenario: A dealt 7×7 board

- **WHEN** `kebizmfzgbfvfu` is opened under `7x7dn`
- **THEN** the board has twelve dots, all white
- **AND** `k` puts the first after ten empty places, in the center of the
  sixth square of the top row, and `e` puts the second after four more empty
  places, in the next row of places, on the edge between the second square of
  the top row and the square below it

#### Scenario: A capital letter

- **WHEN** the first letter of that description is changed from `k` to `K`
- **THEN** the board loads with its dots in the same places, the first of them
  black

#### Scenario: A description that ends in a run

- **WHEN** a `z` is added to the end of that description
- **THEN** it is refused as too long for its board

### Requirement: Generation: A Galaxies board is Easy where the deduction chain finishes it and Unreasonable where only recursion does

`newDesc` SHALL return only a board diagnosed, from the dots alone, at
exactly the tier asked for: Easy where the description's compiled ladder,
each technique checked sound, finishes the board, and Unreasonable where the
ladder does not and the engine's search finds one answer within its budget.
The hint SHALL run the same ladder.

#### Scenario: Generated boards are uniquely solvable at the right difficulty

- **WHEN** a Galaxies board is generated for any preset
- **THEN** the solver run at the requested difficulty completes the board
- **AND** the solver diagnosis is exactly the requested difficulty (neither
  lower, nor `Ambiguous`, nor `Impossible`)

### Requirement: Solver: The Galaxies solver grades by deduction, then bounded recursion

The Galaxies solver SHALL run its compiled ladder and, for `Unreasonable`,
the engine's search over it (`engine-difficulty`, "The engine counts a
searching game's answers up to two, within a budget of positions"), which
assumes an arrow before a line: it takes the square with the fewest dots
left that could own it and assumes each in turn (`described-fill-game`, "A
search assumes an arrow before a value").

#### Scenario: Unsolvable hand-entered position

- **WHEN** the solver runs on a position with no consistent association
- **THEN** it reports no answer rather than returning a move

### Requirement: Solver: Solve leaves the answer's walls and no arrow

Solve SHALL set the board's walls to the answer's and remove every arrow the
player set, so the solved board shows walls only.

#### Scenario: Solve on a board with arrows drawn

- **WHEN** the player has associated some cells with dots and asks for Solve
- **THEN** every wall of the answer is drawn and no arrow is left

### Requirement: Controls: The association drag runs from either button, the keyboard, and either end

The association drag SHALL be reachable from either mouse button and from the
keyboard, and SHALL run in either direction: from a dot out to a cell, or from
a cell back to the dot that owns it.

#### Scenario: The keyboard reaches both drag directions

- **WHEN** the player selects a plain tile with the cursor
- **THEN** a cell-to-dot drag begins, the cursor keys pick the dot by landing
  on it, and a second select commits the pair

#### Scenario: A right drag from a dot associates too

- **WHEN** the player presses the right button on a dot, drags to a tile it
  could own, and releases
- **THEN** the tile and its 180° partner associate to that dot

### Requirement: Controls: A left press is resolved by what follows it

Because the left button carries both a click and a drag, a left press SHALL be
resolved by what follows it: a release close to the press SHALL toggle the
nearest legal edge, and travel beyond a small slop SHALL start a drag from the
press point instead. That drag SHALL be the association drag, unless the press
landed on an edge's line with no dot under it.

#### Scenario: The left button distinguishes a click from a drag

- **WHEN** the player presses the left button and releases it without moving
- **THEN** the nearest legal edge toggles
- **AND WHEN** the player presses inside a tile, away from its edges, and then
  moves beyond the slop
- **THEN** an association drag begins from the press point and the release
  commits it, toggling no edge

### Requirement: Controls: A left drag from an edge's line draws walls

A left drag whose press landed on an edge's line with no dot under it SHALL
toggle every edge the pointer passes the middle of that held what the pressed
edge held, the pressed edge first, turning corners freely, as one step of Undo.
Its release SHALL toggle nothing more.

#### Scenario: A drag along the grid draws three walls

- **WHEN** the player presses on an edge's line and drags along the grid past
  the middles of two more edges with no line
- **THEN** all three edges gain a line, the release toggles nothing more, and
  one Undo removes all three

### Requirement: Controls: A press that ends far from where it began commits nothing

A press that did not become a drag and ends far from where it began SHALL
commit nothing at all: it SHALL NOT toggle an edge on the far side of the
board. A canceled press is the engine's (`engine-input`, "A canceled press
leaves the game as it was before the press"), and the game does not read a
drag off the board as one: an arrow dragged off any side of the board is
removed.

#### Scenario: A canceled press toggles no edge

- **WHEN** a left press is followed, with no drag between, by a release far
  from the press point
- **THEN** no edge toggles and no history entry is added

#### Scenario: A canceled press leaves the arrow under it

- **WHEN** a tile that carries an arrow is pressed with either button, or by a
  finger held past the touch hold, and the press is canceled, before the
  pointer moves or after
- **THEN** the arrow and its partner's stay, and no history entry is added

### Requirement: Controls: A drag's release commits the pair its preview showed

A release SHALL commit the snapped target the preview showed: the target tile
and its 180° partner associate to the dot as one move, and Undo reverses it as
one step. A release on the tile the drag started from SHALL change nothing. Any
other release where nothing can commit, off the board or on an uncommittable
tile, SHALL remove the dragged arrow if one existed, and otherwise SHALL add no
history entry.

#### Scenario: Drag-to-associate commits the previewed pair

- **WHEN** the player presses on or near a dot, or on a tile with an existing
  arrow, drags, and releases
- **THEN** the release commits the snapped target the preview showed, as one
  move that one Undo reverses

#### Scenario: An arrow dragged off the board is removed

- **WHEN** the player picks up a tile's arrow and releases it off the board
- **THEN** the arrow and its partner's are removed
- **AND WHEN** a drag from a dot is released off the board
- **THEN** no history entry is added

### Requirement: Controls: Only an association some galaxy could contain is offered

A drag SHALL make an arrow only where the square and its partner about the
dot are both on the board and under no other dot. The test SHALL depend on
the dot layout alone, so one mistaken arrow cannot veto a correct one
elsewhere, and SHALL NOT run the ladder, which would narrow the offer to an
answer.

#### Scenario: A wrong arrow elsewhere does not change the offer

- **WHEN** the player has associated a neighboring square with the wrong dot
  and then aims a drag at a (square, dot) pair
- **THEN** the pair is offered or not exactly as it was before that arrow

### Requirement: Controls: A drag from a cell finds its dot

A drag from a tile with no dot and no arrow SHALL hold the tile and let the
pointer pick the dot: it SHALL snap to the nearest dot within reach that a
release could legally associate the tile with, and to none when no such dot is
in reach. The release SHALL commit the tile and its 180° partner to the picked
dot as one move, or nothing if no dot was picked. A press on a tile that
already carries an arrow SHALL pick that arrow up and carry it elsewhere.

#### Scenario: The pointer picks the dot

- **WHEN** the player drags from a tile that has no dot and no arrow toward a
  dot it could join, and releases within reach of it
- **THEN** the tile and its 180° partner are committed to that dot as one move
- **AND WHEN** the release comes with no dot picked
- **THEN** nothing is committed

### Requirement: Controls: The keyboard cursor steps by half a square

The keyboard cursor SHALL move over the same places a dot can be, one place
an arrow press, so that it stands in turn on a square, an edge and a corner,
and SHALL stop at the last place inside the border. Enter or Space on an edge
that holds no dot SHALL toggle its line as a click does; on a corner with no
dot they SHALL do nothing.

#### Scenario: From a square to its edge

- **WHEN** the cursor is on a square and the player presses Right once
- **THEN** the cursor is on the edge between that square and the next, and
  Enter there toggles that edge's line where no dot is on it or at its ends

### Requirement: Controls: The keyboard picks up a Galaxies dot wherever it sits

With the cursor on a dot, Enter or Space SHALL begin the association drag
from that dot, whether the dot sits inside a square, on an edge between two
or on a corner between four. An edge that holds a dot takes no line, so the
key SHALL NOT be read there as a click on the edge.

#### Scenario: A dot on an edge

- **WHEN** the cursor is on a dot that sits on the edge between two squares,
  and Enter is pressed
- **THEN** a drag from that dot begins, the arrows steer its free end, and a
  second Enter on a square the dot could own associates the square

### Requirement: Preferences: Candidate dots are ringed during a cell-to-dot drag, by preference

While a cell-to-dot drag is in progress, every dot the cell could legally join
SHALL be ringed and the picked one emphasized. Under the key `galaxies-show-drag-candidates`, on by default, the rings SHALL be subject to a
preference, because they are a solving aid. The gesture SHALL NOT be gated by
that preference.

#### Scenario: Candidate dots are ringed, and can be switched off

- **WHEN** a cell-to-dot drag is in progress
- **THEN** exactly the dots a release could legally commit to are ringed, the
  picked one more heavily, and the rings are erased when the drag ends
- **AND WHEN** the candidate preference is off
- **THEN** no rings are drawn, and the drag and its commit preview are
  unaffected

### Requirement: Hint: A hint step's action is a move the game already has

A step's action SHALL be a move the game already has: an arrow, or a line
the board forces. A step that gives a square to a dot SHALL give its partner
in the same move, as the drag does. The help's hints paragraph SHALL say why
the two travel together: the partner is the square opposite the dot, and
the same drag brings it along. No step SHALL put an arrow in a square of a
finished galaxy, which takes none: the board shows the square as its dot's.

#### Scenario: A finished galaxy takes no arrow

- **WHEN** the lines close a galaxy round its dot, by the player's hand or
  by the steps of the plan being followed, and its squares show no arrows
- **THEN** no later step asks for an arrow in any of its squares, and every
  step's move can be made by its gesture

#### Scenario: The partner comes in the same step

- **WHEN** a hint step settles a square whose partner is a different square
- **THEN** the step's one move gives both an arrow, both are ringed, and no
  later step is spent on the partner

#### Scenario: A step that brings a partner

- **WHEN** a step's sentence names a square and its partner together
- **THEN** the sentence does not explain the symmetry, and the help's hints
  paragraph does

### Requirement: Hint: The hint plan finishes the board with walls

Because associations alone never complete a board and only walls do, the plan
SHALL carry the deduction through to the walls it justifies.

#### Scenario: The plan finishes the board, not just the notation

- **WHEN** hints are followed one at a time from a fresh board
- **THEN** the plan draws the walls its associations justify and reaches a
  solved board

### Requirement: Hint: A stored plan survives the player working ahead

A stored plan SHALL survive the player working ahead: a step whose tile the
player has meanwhile associated SHALL be refreshed away, and the plan SHALL
advance.

#### Scenario: The plan survives the player committing ahead

- **WHEN** a hint journey is displayed and the player directly commits the
  association it was leading to
- **THEN** the resolved step is dropped without being shown as stale and the
  plan advances, recomputing only if it drains

### Requirement: Hint: The Galaxies hint stops where its deductions do

The hint has no step that tries a square's dot and follows it until something
breaks. An Easy board SHALL be carried all the way to solved by deduction
alone, so the hint's refusal that deduction has run out SHALL be reached on an
Unreasonable board only.

#### Scenario: Deduction running out is said plainly, not guessed past

- **WHEN** the remaining progress can only be found by trying a cell's dot and
  following it until something breaks
- **THEN** the hint refuses, saying that nothing further follows by deduction
  and that the position can be tried from a saved checkpoint
- **AND** it does not report the survivor of a search as though it were a
  technique

### Requirement: Hint: The hint gives a dot the squares it sits on and the squares walled in with it

The hint SHALL give a dot every square it sits on that shows no arrow,
saying it sits on the side between two squares or at the corner of four. A
square the dot is in the middle of is its own already, and no step is shown
for it. It SHALL give a free square to a galaxy when every way out of the
square leads into that galaxy, outlining the ways out and striping the
galaxy.

#### Scenario: A dot on an edge

- **WHEN** a dot sits on the side between two squares and neither shows an
  arrow
- **THEN** the step reads that the outlined dot sits on the side between two
  squares, so both ringed squares must belong to its galaxy, and its one
  move puts an arrow in each

### Requirement: Hint: The hint takes a cut-off piece back to its dot through its one free square

Where squares pointing at a dot form a piece that does not hold the dot and
has exactly one free square beside it, the hint SHALL give that square to
the dot, striping the piece, outlining the dot and ringing the square and
its partner.

#### Scenario: One arrow with one way on

- **WHEN** a single square points at a dot it does not touch, and the board's
  edge and squares already settled leave one free square beside it
- **THEN** the step says the striped square can reach the outlined dot only
  through the ringed square, so it and its partner must be the dot's too

### Requirement: Hint: The hint draws a wall between two galaxies and mirrors a wall through a dot

The hint SHALL ask for the line between two neighboring squares settled on
different dots, outlining both squares and both dots. It SHALL ask for the
line that mirrors, through a square's dot, a line or a stretch of the
board's edge beside that square, outlining the two partner squares, the dot
and the line mirrored, and ringing the line to draw. A square its dot is in
the middle of is its own partner.

#### Scenario: The wall to match is the board's edge

- **WHEN** a square settled on a dot lies against the board's edge and its
  partner's matching side has no line
- **THEN** the step says the outlined squares are partners about the
  outlined dot, so the ringed edge must be a line, like the border opposite

### Requirement: Hint: The Galaxies hint tries its deductions in one order

At each step the hint SHALL take the first of these that applies: a dot's own
squares; a wall between two squares of different dots; a square walled in
with one galaxy; a square only one dot can own; a square only one galaxy
reaches; a square a cut-off piece must pass through; a wall mirrored through a
dot. The mirrored wall is last, so that it is shown only where no plainer
deduction moves the board on. The order SHALL decide which explanation is
offered and nothing about what can be deduced.

#### Scenario: A wall is asked for before a further arrow

- **WHEN** two neighboring squares already point at different dots with no
  wall between them, and elsewhere a square can be given to its only dot
- **THEN** the next step asks for the wall

### Requirement: Hint: The hint settles a square no other dot's galaxy can stretch to

The hint SHALL settle a square when exactly one dot passes the test a drag
from the square rings its dots by, outlining that dot and marking none that
fail. It SHALL settle a square only one galaxy can still stretch to, striping
that galaxy's reach. Each step SHALL ring the square and its partner.

#### Scenario: A drag from the square would ring one dot

- **WHEN** a drag from an empty square would ring exactly one dot, and no
  earlier deduction applies
- **THEN** the step says no galaxy but the outlined dot's can stretch to this
  pair of squares, so both ringed squares must belong to that dot

#### Scenario: A dot dropped for reach alone

- **WHEN** another dot's mirror of the square is on the board and on no dot,
  and other dots' squares cut the square off from it
- **THEN** the step's sentence is still true of that dot

#### Scenario: Only one galaxy reaches a square

- **WHEN** one galaxy alone can still stretch to an empty square, and no
  earlier deduction applies
- **THEN** the step says only the outlined dot's galaxy can still reach this
  pair of squares, so both ringed squares must join its striped reach

### Requirement: Hint: A Galaxies hint names a dot by its outline

A hint's words SHALL name a dot by the mark drawn on it, and a square or a
line by its outline or its ring. A rule-out SHALL NOT be demanded of the
player as a move, and where it is shown it SHALL be shown as evidence.

#### Scenario: A dot is named by its mark

- **WHEN** a step's narration names a dot
- **THEN** it calls it the outlined dot, and the dot is drawn with an outline

### Requirement: Status bar: Galaxies counts the galaxies left

The status bar SHALL read `Galaxies left: {n}`, n being the dots whose galaxy
is not yet drawn. A galaxy is drawn once lines close off a region the same
turned half a turn about its one dot. It SHALL say nothing once none is left
or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4x4:idxD` is opened
- **THEN** the status bar reads "Galaxies left: 4", then "Galaxies left: 3" once
  the first is placed, and nothing of its own once the board is solved

### Requirement: Look: Galaxies renders its board through GameDrawing

Galaxies SHALL draw the grid, the white and black dots, the lines and
crosses the player sets, an arrow from each associated square to its dot,
and the keyboard cursor. A region the lines close round one dot, turned half
a turn about it, SHALL be filled: in the collection's finished-region shade
round a white dot, and dark round a black one. An arrow SHALL NOT color a
square.

#### Scenario: An arrow does not fill its tile

- **WHEN** a square away from its dot is associated with it and its region is
  not yet closed
- **THEN** the square shows its arrow on the plain cell surface

#### Scenario: A black dot's finished region is dark

- **WHEN** the lines close a region round a black dot, turned half a turn
  about it
- **THEN** its squares are filled dark, and a finished region round a white
  dot is not

### Requirement: Look: Galaxies has a plain-text format

The game SHALL provide a plain-text format of the board.

#### Scenario: The board is copied as text

- **WHEN** the board is asked for as text
- **THEN** each white dot is an `o` and each black one an `O`, where it sits;
  each line is a `|` or a run of `-`, and each edge marked as no line an `x`
- **AND** an edge with neither, and a square, are spaces

### Requirement: Look: An association drag previews discretely

An in-progress association drag SHALL preview discretely: the pointer's snapped
drop-target tile and its 180° partner about the drag dot, exactly the pair a
release would commit, SHALL each show an arrow toward the dot in a transient
color distinct from committed arrows, and the drop target SHALL additionally be
outlined. A target where a release would not commit SHALL show no preview.

#### Scenario: The drag preview tracks discretely

- **WHEN** the player drags from a dot across several tiles
- **THEN** at each snapped target the preview shows the target's arrow, with
  the tile outlined, and its 180° partner's arrow in the transient color

#### Scenario: An uncommittable target previews nothing

- **WHEN** the drag's snapped target is a tile where a release would not commit
  (a dot tile, a tile whose 180° partner is off the board, or a tile inside a
  locally valid region)
- **THEN** no preview is drawn: the absence is the feedback

### Requirement: Look: A transient overlay is clipped to a tile and erased by its repaint

Every pixel a transient overlay paints, the drag preview and the keyboard
cursor alike, SHALL be clipped to a tile and erased by that tile's own repaint
when the overlay moves on. There SHALL be no paint outside the board, no stale
frame, and no full-board update per pointer move.

#### Scenario: The drag preview cleans up after itself

- **WHEN** the player drags from a dot across several tiles and releases
- **THEN** the tiles the preview vacates repaint clean, and after the release
  no preview paint remains anywhere, including outside the board, where nothing
  repaints

#### Scenario: The keyboard cursor cleans up after itself too

- **WHEN** the player walks the cursor across vertices and edges
- **THEN** each cell it leaves repaints clean, and hiding the cursor leaves no
  mark anywhere on the board

#### Scenario: Nothing is painted undeclared

- **WHEN** Galaxies is played through the app
- **THEN** no pixel is painted outside what Galaxies' `redraw` declares

### Requirement: Look: The transient affordances use authored colors

The drag preview and the keyboard cursor SHALL both use authored colors, not
colors derived from the board, because a color derived from the board is by
construction not prominent against it, in either scheme.

#### Scenario: The host background does not tint them

- **WHEN** the host supplies a different default background
- **THEN** the colors of the drag preview and of the cursor are not derived
  from it

### Requirement: Look: Galaxies highlights the mistakes it finds

Galaxies SHALL render the flagged tiles and walls with a distinct mistake
highlight.

#### Scenario: A flagged tile and a flagged wall are lit

- **WHEN** mistake checking has flagged a tile and a wall
- **THEN** the renderer highlights the tile, and draws the wall in the mistake
  color

### Requirement: Look: Galaxies draws its cells on the collection's quiet surface

`redraw` SHALL draw a cell that belongs to no finished region as the
collection's cell surface, with the collection's surface grid line between
cells. The edges the player draws and the border of the board SHALL keep their
weight and their ink: they are the content, and the grid is not.

#### Scenario: Edges are stronger than the grid

- **WHEN** the player draws an edge
- **THEN** it is drawn in ink, heavier than the grid line beside it

### Requirement: Look: The dots keep their white and their black in both schemes

A white dot SHALL be drawn in a white and a black dot in a black that are the
same in both schemes, as a hint's words name them, each with a rim in ink.

#### Scenario: The dots read on a fresh dark board

- **WHEN** a fresh board is drawn in the dark scheme
- **THEN** each white dot is a white disc on its dark cells

### Requirement: Look: A lit cell of a black dot's region is drawn as a white dot's is

A cell of a black dot's region that the win flash lights SHALL be filled as
one of a white dot's region is, and its grid lines SHALL be the quiet ones a
white region's cell has, in place of the ink a black fill needs.

#### Scenario: A cell in a black dot's region

- **WHEN** the flash is on a cell of a black dot's finished region
- **THEN** the cell is a flash color, and its grid lines are the quiet ones
  a white region's cell has, not the ink a black fill needs
