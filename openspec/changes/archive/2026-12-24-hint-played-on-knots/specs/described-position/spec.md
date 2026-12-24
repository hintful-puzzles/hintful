## MODIFIED Requirements

### Requirement: A carry's piece may be taken away by a tap on it

Where a carry states a move that takes its piece away (`takes`), a tap on a
source SHALL make that move where it is legal, in place of picking the piece
up, and so SHALL Enter or Space at the cursor. On a board drawn as ropes a
press anywhere along a rope SHALL hold that rope, the top one where two cross,
its pegs ringed, and letting go on it SHALL make the move. A hint's step of that move SHALL be a
tap.

#### Scenario: A tap along a rope

- **WHEN** the player taps a free rope between its pegs
- **THEN** the rope is taken out

### Requirement: A board of hooked ropes shows which rope lies over at each crossing

Where a planning game draws `ropes`, each rope SHALL be drawn along the line
the rules hold it by, a loop at each bend, and where two cross the one on top
SHALL be painted over the other. A rope across the peg of a rope it lies over
wherever they cross SHALL be painted over that peg. Where three or more lie over
and under each other in a ring, a rope SHALL end at the very edge of the one
over it, however near the crossings are.

#### Scenario: Two ropes hooked

- **WHEN** two ropes are hooked once
- **THEN** each bends through the other, and they cross twice, each over the
  other once

#### Scenario: Three ropes in a ring, close together

- **WHEN** a rope lies over a second, the second over a third and the third over
  the first, within a rope's width or two
- **THEN** each is seen to pass under the next, and none ends on top of another

### Requirement: A board of hooked ropes is dealt plain to read

Every board a deal's carries come to SHALL be plain to read: both ropes of a
hook bent at it, no bend sharp or at a peg, no rope across a peg or itself, and
no two crossings within 0.2 of a hole,
or, where a rope goes over at one and under at the other, within the length the
ropes overlap along it. Of the boards a step picks from, one
whose ropes crowd one spot SHALL count for less.

#### Scenario: A carry that would put a hook on a peg

- **WHEN** a carry of the deal would leave a hook at a peg
- **THEN** another carry is made instead

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as its carry or its take-out
(`takes`), with facts of what it does: a take-out, the line's moves of an
end, the ropes it frees, the hook it lets go, the turn it unwinds, the ropes the next move unhooks and whether it needs
the hole left. It SHALL refuse a game not drawn as ropes, or whose
moves are not those two, each binding `from` and `to`.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile

### Requirement: A carry that lands anywhere is walked to by the cursor

Where a carry's target is any of the board's cells, read apart from its
source, the arrow keys SHALL walk the cursor while a piece is lifted, and
Enter or Space SHALL put it down where the cursor is, or put it back where
no move goes there. A piece dragged and let go of between squares SHALL land on
the nearest one it may go to, within a square and a quarter; let go of on the
middle of a square it may not go to, or back in its own, it SHALL go back.

#### Scenario: An end carried by the keyboard

- **WHEN** the player lifts a rope's end at the cursor, walks the cursor
  past an empty hole to another, and presses Enter
- **THEN** the end is carried to the hole the cursor is on

#### Scenario: An end let go of beside a taken hole

- **WHEN** a dragged end is let go of nearest a taken hole, off its middle, with
  a free hole beside it
- **THEN** the end lands in the free hole
