## ADDED Requirements

### Requirement: A board of hooked ropes lays a rope after the move that carries its peg

Where a planning game's id has a `ropes` segment, its position SHALL be a
layer of pegs a hole and a layer `over: tangle` of the ropes' contacts and
height order, which no formula reads and no move assigns. After a move carries one peg to
an empty hole, the compiled rules SHALL lay that rope as the rope model
lays a lifted end. A move that empties one rope's two holes SHALL take it
out, refused unless the rope is free: caught on none and above every rope
it crosses.

#### Scenario: A move that frees both ropes

- **WHEN** one end of two hooked ropes is carried across the other, over
  the leg that holds the hook
- **THEN** the hook lets go and both ropes are free, and stay until each is
  taken out

#### Scenario: A rope that is not free

- **WHEN** a move would empty the holes of a rope that another lies over
- **THEN** the move is not among the legal moves

#### Scenario: A formula that reads the tangle

- **WHEN** a description's move reads the layer over tangle
- **THEN** the description does not compile

### Requirement: A board of hooked ropes shows which rope lies over at each crossing

Where a planning game draws `ropes`, each rope SHALL be drawn taut between
its pegs and the ropes it is caught on, and where two cross the one on top
SHALL be painted over the other: the higher of the pair, or in a twist the
one its crossing says. A pair's contacts at one point SHALL be drawn as a
twist: the two ropes cross over and under in turn along a short stretch,
twice a contact, and once more where their legs set an odd count.

#### Scenario: Two ropes hooked

- **WHEN** two ropes are hooked once, each bending back at the hook
- **THEN** they cross twice beside the hook, each over the other once

#### Scenario: A coil of two

- **WHEN** two ropes are wound round each other twice at one point, each
  leaving on the side it came in by
- **THEN** they cross five times there, over and under in turn

### Requirement: A board of hooked ropes draws its ropes and twists off the pegs

A twist SHALL be drawn at the nearest place along its legs clear of every
peg, its crossings clear of every empty hole, the ropes through it crossing
others as their taut shapes do. A rope SHALL be drawn round another's peg
it would run across, on the side it passes, or through the center on the
side that crosses the peg's rope as the shapes count. Where there is no
room, a rope over a peg SHALL be painted over it where it lies over that
peg's rope.

#### Scenario: A rope through a peg

- **WHEN** a straight rope runs through the peg of a rope that leaves it
  downward
- **THEN** the rope is drawn round the peg's lower side, crossing the peg's
  rope there, over or under as their order says

#### Scenario: A twist beside another rope's peg

- **WHEN** a pair's contacts lie where its twist would cover a third rope's
  peg
- **THEN** the twist is drawn further along a leg, clear of that peg

#### Scenario: A rope left across a peg

- **WHEN** a rope is still drawn across the peg of a rope it lies over
- **THEN** it is painted over that peg

### Requirement: A board of hooked ropes winds a pair twice at most

A carry that leaves two ropes wound round each other more than twice, and
more than they were, SHALL be refused by play and the search; the deal
SHALL hook a pair once at most; an ID with such a pair SHALL load. A twist with no room along its ropes SHALL
be drawn shorter, its crossings never closer than 0.15 of a hole, or round
a peg, never refused for want of room. Where a carry's drop is refused so,
the status line SHALL say why until the next input.

#### Scenario: Wound a third time

- **WHEN** a rope wound twice round another is wound round it again
- **THEN** the move is refused, and the status line says two turns is the
  most

#### Scenario: Wound again next to a peg

- **WHEN** a rope hooked on another is wound round it again with its end a
  hole from the coil
- **THEN** the move is made, and the coil is drawn shorter

#### Scenario: A new board has no coil

- **WHEN** a board of hooked ropes is dealt
- **THEN** no two ropes are hooked together more than once

### Requirement: A carry's piece may be taken away by a tap on it

Where a carry states a move that takes its piece away (`takes`), a tap on a
source SHALL make that move where it is legal, in place of picking the piece
up, and so SHALL Enter or Space at the cursor. On a board drawn as ropes a
press anywhere along a rope SHALL hold that rope drawn over the rest, and
letting go on it SHALL make the move. A hint's step of that move SHALL be a
tap.

#### Scenario: A tap along a rope

- **WHEN** the player taps a free rope between its pegs
- **THEN** the rope is taken out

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
none over another's peg, tangled by the stated number of random carries
play allows, and kept only where no rope is free, none is drawn over another
rope's peg, no more than two crossings are drawn within 0.15 of a hole of one,
and the search clears it within the stated budget in a line whose moves of
an end fall in the stated range.

#### Scenario: A tangled rope comes to be drawn over a peg

- **WHEN** the random moves leave a rope drawn over another rope's peg,
  with no room to go round it
- **THEN** the board is dealt again, since a start shows which rope lies on
  top

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as its carry or its take-out
(`takes`), with facts of what it does: a take-out, the line's moves of an
end, the ropes it frees, the hook it lets go, the turn it unwinds, a rope it
newly crosses on top. It SHALL refuse a game not drawn as ropes, or whose
moves are not those two, each binding `from` and `to`.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile
