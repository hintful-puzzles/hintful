## ADDED Requirements

### Requirement: Hint: A Galaxies hint names a dot by its outline

A hint's words SHALL name a dot by the mark drawn on it, and a square or a
line by its outline or its ring. A rule-out SHALL NOT be demanded of the
player as a move, and where it is shown it SHALL be shown as evidence.

#### Scenario: A dot is named by its mark

- **WHEN** a step's narration names a dot
- **THEN** it calls it the outlined dot, and the dot is drawn with an outline

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Controls: A bare right click on an empty cell does nothing

**Reason**: The right button marks the nearest edge as no line, a cross, as
on every board of lines the collection describes; a right press on a dot
still starts its drag.

**Migration**: None. A player who right-clicked a square by mistake undoes
the cross.

### Requirement: Hint: The deduced cell is ringed twice and its partner once

**Reason**: The engine rings every square a step decides alike, and the
sentence names them together: "both ringed squares", or "this pair of
squares".

**Migration**: None.

### Requirement: Status bar: Galaxies reports its difficulty in the status bar

**Reason**: No other game states, in play, the tier its board grades at.
Galaxies is made consistent with them; the tier the board was dealt at is
in its params.

**Migration**: None.

### Requirement: Look: A white dot's finished region is the lifted surface

**Reason**: A finished region takes the collection's finished-region shade,
as on every board of lines the collection describes.

**Migration**: None.

### Requirement: Hint: Hint marks name what the player can see

**Reason**: Replaced by "Hint: A Galaxies hint names a dot by its outline":
a step names a dot by the outline drawn on it, as every described game names
what it marks, and no longer by its color.

**Migration**: None.
