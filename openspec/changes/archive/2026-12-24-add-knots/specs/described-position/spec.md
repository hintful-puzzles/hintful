## ADDED Requirements

### Requirement: A board of hooked ropes lays a rope after the move that carries its peg

Where a planning game's id has a `ropes` segment, its position SHALL be a
layer of pegs a hole and a layer `over: tangle` of the ropes' bends and
which lies over at each crossing, which no formula reads and no move assigns. After a move carries one peg to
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

Where a planning game draws `ropes`, each rope SHALL be drawn along the line
the rules hold it by, a loop at each bend, and where two cross the one on top
SHALL be painted over the other. A rope across the peg of a rope it lies over
wherever they cross SHALL be painted over that peg.

#### Scenario: Two ropes hooked

- **WHEN** two ropes are hooked once
- **THEN** each bends through the other, and they cross twice, each over the
  other once

### Requirement: A rope goes nowhere a real one could not

A carried end SHALL lay its rope straight to the new hole over everything, and
then each rope SHALL be pulled straight only as far as it can go without
passing through another, or from under another past its peg. A bend that stays
SHALL be one something holds.

#### Scenario: An end carried back over a rope its own lies under

- **WHEN** a rope lies under another, and its end is carried back across it
- **THEN** the two are hooked

#### Scenario: A rope pulled from under another past its peg

- **WHEN** both ends of a rope that lies under another are carried past the
  other's peg
- **THEN** it stays caught, bent round that peg, until the other is moved or
  taken out

#### Scenario: A rope pulled off the end of one it lies over

- **WHEN** both ends of a rope that lies over another are carried past the
  other's peg
- **THEN** it slips off, and the two no longer cross

### Requirement: A board of hooked ropes shows every hook it holds

A carry that leaves a rope over another and under it within a rope's width of
one spot, as the two are drawn, in more places than before SHALL be refused by
play and the search, and the status line SHALL say why until the next input. No
deal SHALL have such a spot; an ID with one SHALL load.

Before a move is refused so, its ropes SHALL be moved apart where crossings
pile up in one spot, as far as real ropes could go.

#### Scenario: A third rope through a hook

- **WHEN** a carry leaves two hooked ropes and a third crossing in one spot
- **THEN** the ropes are moved apart, and it is plain which lies on which

#### Scenario: A hook pulled too tight to show

- **WHEN** a carry would leave a rope's two crossings with another in one spot
- **THEN** the move is refused, and the status line says you could not see
  which rope is on top

### Requirement: A board of hooked ropes moves only the ropes a move affects

After a move, a rope hooked on none the move pulled SHALL lie as it lay, except
where it keeps one of those far from its rest or the move would be refused as
too tight to show.

#### Scenario: A rope lying across another is taken out

- **WHEN** a free rope that lies over another is taken out, and a third still
  holds the other within half a hole of where it lay
- **THEN** the other rope lies as it lay

### Requirement: A board of hooked ropes winds a pair twice at most

A carry that leaves two ropes crossing more than five times, wound round each
other more than twice, and more than they were, SHALL be refused by play and
the search; the deal SHALL hook a pair once at most; an ID with such a pair
SHALL load. Where a carry's drop is refused so, the status line SHALL say why
until the next input.

#### Scenario: Wound a third time

- **WHEN** a rope wound twice round another is wound round it again
- **THEN** the move is refused, and the status line says two turns is the
  most

#### Scenario: A new board has no coil

- **WHEN** a board of hooked ropes is dealt
- **THEN** no two ropes are hooked together more than once

### Requirement: A carry's piece may be taken away by a tap on it

Where a carry states a move that takes its piece away (`takes`), a tap on a
source SHALL make that move where it is legal, in place of picking the piece
up, and so SHALL Enter or Space at the cursor. On a board drawn as ropes a
press anywhere along a rope SHALL hold that rope, its pegs ringed, and
letting go on it SHALL make the move. A hint's step of that move SHALL be a
tap.

#### Scenario: A tap along a rope

- **WHEN** the player taps a free rope between its pegs
- **THEN** the rope is taken out

### Requirement: A board of hooked ropes moves without a jump

A move, an undo and a dragged end let go of where it has no move SHALL each be
shown as a glide from what the screen shows to the board, which rope lies over
shown at every crossing on the way. A dragged end SHALL lie over everything
with its stretch alone, the rest of its rope as it lay. Nothing SHALL mark a
rope that is free.

#### Scenario: An end let go of between holes

- **WHEN** a dragged end is let go of where no hole takes it
- **THEN** it glides back to its own hole from there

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
pegs' most value halved, tangled from straight ones, most of them short. The
search SHALL clear the board in as many moves of an end as half the ropes and
one more, or longer. One hook at least SHALL be blocked: no one move of an end
undoes it without making another. No more than one rope in six SHALL be free.
Params with fewer than four holes a rope SHALL be refused.

#### Scenario: One seed, one board

- **WHEN** a board of hooked ropes is dealt twice from one seed
- **THEN** the two boards are the same

### Requirement: A board of hooked ropes is dealt plain to read

Every board a deal's carries come to SHALL be plain to read: both ropes of a
hook bent at it, no bend sharp or at a peg, no rope across a peg or itself, and
no two crossings within 0.2 of a hole. Of the boards a step picks from, one
whose ropes crowd one spot SHALL count for less.

#### Scenario: A carry that would put a hook on a peg

- **WHEN** a carry of the deal would leave a hook at a peg
- **THEN** another carry is made instead

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as its carry or its take-out
(`takes`), with facts of what it does: a take-out, the line's moves of an
end, the ropes it frees, the hook it lets go, the turn it unwinds, a rope it
newly crosses on top, the ropes the next move unhooks and whether it needs
the hole left. It SHALL refuse a game not drawn as ropes, or whose
moves are not those two, each binding `from` and `to`.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile
