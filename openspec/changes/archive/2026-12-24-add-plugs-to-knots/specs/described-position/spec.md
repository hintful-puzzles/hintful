## ADDED Requirements

### Requirement: A board of hooked ropes may have sockets its ends are brought home to

A `ropes` segment with `homes` SHALL have a layer of the rope whose socket each
hole is, two a rope, or of 0 alone where the board's sizes make its most 0. The
deal SHALL then tangle the finished board, straight ropes that cross nowhere, to
one with about half of the ends that can move away from home, which the search
finishes in more moves than that. A socket SHALL be drawn as a plate of its rope's
color with a symbol, which is on the rope's pegs too.

#### Scenario: Carrying each end straight home

- **WHEN** a board with sockets is dealt
- **THEN** its line has more moves than it has ends away from home

### Requirement: A board of hooked ropes may have ends that cannot be moved

A `ropes` segment with `fixed` SHALL have a layer that is 1 on a hole whose end
cannot be moved, one a rope at most. The deal SHALL fix an end of the share of the
ropes that its setting's choice says, before it tangles them, and the deal, the
search and the hint SHALL move none. Where ropes have sockets, an ID with a fixed
end in none of its rope's SHALL be refused. A fixed peg SHALL be drawn square.

#### Scenario: Every rope with a fixed end

- **WHEN** a board is dealt with an end of every rope fixed
- **THEN** the search finishes it, and no move of its line is of a fixed end

## MODIFIED Requirements

### Requirement: A board of hooked ropes lays a rope after the move that carries its peg

Where a planning game's id has a `ropes` segment, its position SHALL be a
layer of pegs a hole and a layer `over: tangle` of the ropes' bends and
which lies over at each crossing, which no formula reads and no move assigns. After
a move carries one peg to an empty hole, the compiled rules SHALL lay that rope as
the rope model lays a lifted end. A move that empties one rope's two holes SHALL
take it out, refused unless it is free. No board SHALL be finished while two ropes
cross.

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

### Requirement: A board of hooked ropes is dealt tangled, and kept where its search clears it

A planning game whose `deal` names `ropes` SHALL deal as many ropes as its
pegs' most value halved. Where they are to be taken out, the search SHALL clear
the board in as many moves of an end as half the ropes and one more, or longer;
one hook at least SHALL be blocked, no one move of an end undoing it without making
another; and no more than one rope in six SHALL be free. Params with fewer than four
holes a rope SHALL be refused.

#### Scenario: One seed, one board

- **WHEN** a board of hooked ropes is dealt twice from one seed
- **THEN** the two boards are the same

### Requirement: The planner unhooks plans a board of hooked ropes by its search

A planning game whose hint names the planner `unhooks` SHALL offer the first
move of the rope board's search's line as its carry or its take-out (`takes`), with
facts of what it does: a take-out, the line's moves of an end, the ropes it frees,
the socket it reaches or clears, the hook it lets go, the turn it unwinds, the
ropes the next move unhooks and whether it needs the hole left. It SHALL refuse a
game not drawn as ropes, or whose moves are not those two.

#### Scenario: A board drawn some other way

- **WHEN** a description's hint names `unhooks` and draws no ropes
- **THEN** the description does not compile
