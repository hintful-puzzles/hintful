## ADDED Requirements

### Requirement: A board of hooked ropes lays a rope after the move that carries its peg

Where a planning game's id has a `ropes` segment, its position SHALL be a
layer of pegs a hole and a layer `over: tangle` of the ropes' contacts and
height order, which no formula reads and no move assigns. After the
description's move carries one peg from a hole to an empty hole, the
compiled rules SHALL lay that rope as the rope model lays a lifted end, and
take off every rope that then comes off, so that play, the hint, the deal
and Solve lay a rope one way.

#### Scenario: A move that frees both ropes

- **WHEN** one end of two hooked ropes is carried across the other, over
  the leg that holds the hook
- **THEN** the hook lets go, both ropes come off, and the board is finished

#### Scenario: A formula that reads the tangle

- **WHEN** a description's move reads the layer over tangle
- **THEN** the description does not compile

### Requirement: A board of hooked ropes shows which rope lies over at each crossing

Where a planning game draws `ropes`, each rope SHALL be drawn taut between
its pegs and the ropes it is caught on, and where two cross the one on top
SHALL be painted over the other: the higher of the pair, or at a hook the
leg that lies over there. A hook whose ropes bend SHALL show one leg of
each over the other, and a hook whose ropes run straight through it, or a
coil, SHALL be drawn as a knot of both ropes' colors, a coil's with its
turns.

#### Scenario: Two ropes hooked, each a V

- **WHEN** two ropes are hooked and each bends at the hook
- **THEN** each rope is drawn over the other at one crossing beside the hook
  and under it at the other

### Requirement: A carry that lands anywhere is walked to by the cursor

Where a carry's target is any of the board's cells, read apart from its
source, the arrow keys SHALL walk the cursor while a piece is lifted, and
Enter or Space SHALL put it down where the cursor is, or put it back where
no move goes there.

#### Scenario: An end carried by the keyboard

- **WHEN** the player lifts a rope's end at the cursor, walks the cursor
  past an empty hole to another, and presses Enter
- **THEN** the end is carried to the hole the cursor is on

### Requirement: A board of hooked ropes is dealt tangled, and kept where its search clears it

A planning game whose `deal` names `ropes` SHALL deal as many ropes as its
pegs' most value halved: laid straight at random at a random height order,
none over another's peg, tangled by the stated number of random moves with
nothing coming off, and kept only where no rope is free, none runs straight
over a peg, and the rope board's search clears it within the stated budget
in a line whose length is in the stated range.

#### Scenario: A tangled rope comes to lie straight over a peg

- **WHEN** the random moves leave a rope with no hook running straight over
  another rope's peg
- **THEN** the board is dealt again, since its description would not load

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as the description's carry, with
facts of what it does: the line's length, the other ropes it frees, whether
the moved rope comes off, the rope it lets its last hook go of, the rope it
is wound round once less and still hooked on, and a rope it newly crosses on
top.
It SHALL refuse a game whose board is not drawn as ropes, or whose move is
not its one carry.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile
