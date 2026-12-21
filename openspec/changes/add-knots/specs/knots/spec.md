## ADDED Requirements

### Requirement: Rules: A move lays the lifted end over every rope in its way

A Knots board SHALL be ropes between sockets on a grid of holes. A move
SHALL take one end of a rope to an empty socket, and the stretch from the
old socket to the new one SHALL lie over every rope it crosses. A rope that
crossed under another and is laid back over it SHALL be hooked on it. No
move to an empty socket SHALL be refused.

#### Scenario: Laying a rope back over one it passed under hooks them

- **WHEN** rope A crosses under rope B, and A's end is moved to a socket
  back across B
- **THEN** A and B are hooked, and neither is free

### Requirement: Rules: A hooked rope's leg laid over again unhooks or winds once more

Of a rope hooked on another, the leg from the hook nearest the moving end
to that end SHALL decide what laying the end over the other again does: an
over-leg SHALL slide off, undoing that hook, and with none left the rope
SHALL lie under the other; an under-leg SHALL wind the rope round the other
once more.

#### Scenario: Laying a hooked rope's over-leg back over unhooks it

- **WHEN** rope A is hooked on rope B with the leg to A's moving end over B,
  and that end is moved to a socket across B
- **THEN** A and B are no longer hooked, and A lies under B where they cross

#### Scenario: Laying a hooked rope's under-leg back over winds it once more

- **WHEN** rope A is hooked on rope B with the leg to A's moving end under
  B, and that end is moved to a socket across B
- **THEN** A is wound round B twice, and both stay on the board

#### Scenario: Wound a third time

- **WHEN** a rope wound twice round another is laid back over it with its
  under-leg
- **THEN** the move cannot be made, and the line under the board says why

### Requirement: Rules: A rope that sweeps across another lies over it

Where a move brings two ropes to cross that did not, neither of them the
moved rope nor caught on the other, the rope that swept over the other's
socket, or swept its bend across the other, SHALL lie over it.

#### Scenario: A rope let go springs over a socket

- **WHEN** a move lets rope B go, and B straightens across the socket of
  rope D, which lay over B but did not cross it
- **THEN** B lies over D

### Requirement: Rules: A free rope stays until the player takes it out

A rope with no hook that lies above every rope it crosses SHALL be free. A
free rope SHALL stay on the board until the player takes it out, which is a
move of its own; taking out a rope that is not free SHALL be refused. The
board SHALL be solved when every rope is taken out.

#### Scenario: A move frees a rope under which nothing lies

- **WHEN** a move unhooks rope B from the moved rope, and B then lies above
  every rope it crosses
- **THEN** B is free and stays on the board, and a move may take it out

#### Scenario: A rope under another is not taken out

- **WHEN** on `4x4r2:0-15;3-12/0` the first rope is taken out
- **THEN** the move is refused, since the second rope lies over it

### Requirement: Params: The grid of holes is at least 4 by 4

Params SHALL be the grid's width and height and the number of ropes, as
the description declares them, encoded `<w>x<h>r<ropes>`. A side SHALL be at
least 4 holes, so that six ropes' ends leave holes free on the smallest grid.

#### Scenario: A grid 3 holes wide

- **WHEN** `3x4r2` is read
- **THEN** it is refused

### Requirement: Description: Each rope's holes and hooks, then each pair's order

A description SHALL write each rope as its two holes `a-b`, by their index
in reading order, then after `:` its hooks in order from its first end, each
a number the other rope writes too and `a` or `b` for the leg that lies over
there; ropes split by `;`, then `/` and the height order of each pair as a
bit.

#### Scenario: Two diagonals hooked

- **WHEN** `4x4r2:0-15:0a;3-12:0b/1` is loaded
- **THEN** the two diagonals are hooked where they cross, the first rope's
  leg toward its first end over the second, and both stay on the board

### Requirement: Description: A board no rope could be seen on is refused

`newState` SHALL refuse two ends in a hole and a hook not written by two
ropes once each. A coil with no room for its turns SHALL load, drawn
tighter. A rope with no hook
running straight over another's peg SHALL load, since play reaches one and
the drawing shows which lies on top.

#### Scenario: A rope straight over a peg

- **WHEN** `4x4r2:0-3;1-13/1` is loaded
- **THEN** it loads, the top row's rope drawn round the peg in hole 1 and
  crossing that peg's rope below it

### Requirement: Generation: A tangle the search clears in three to six moves

The generator SHALL lay straight ropes at random at a random height order,
none over another's peg, tangle them with 16 random moves of an end, and
keep the board only where no rope is free, none is drawn over another's
peg, no more than two crossings lie at one spot, and the search clears it within
500 positions in a line of 3 to 6 moves of an end. The game has no difficulty tiers: its difficulty is the
board's size and ropes.

#### Scenario: Every preset deals a board that loads

- **WHEN** any preset is dealt
- **THEN** its description loads, with every rope on the board

### Requirement: Solver: A short line that takes every rope out

The search SHALL take positions best first, in order of the moves made and
a guess at those to come, one for each hook and one for each rope to take
it out, and return the first line that clears the board, within 3,000
positions. Where a rope is free, the one move it SHALL try is taking out the
first free rope. The line is short and not proved shortest. Solve SHALL
play the line from the player's position, else from the board as dealt.

#### Scenario: Solve from the deal

- **WHEN** Solve is chosen on a dealt board
- **THEN** every rope is taken out

### Requirement: Controls: Carry an end by drag, two taps or the keyboard

A drag from a peg to an empty hole SHALL carry that end there. A tap on a
peg SHALL pick its end up, and a tap on an empty hole SHALL drop it there;
a tap on the end picked up SHALL put it back. The arrow keys SHALL move a
cursor from hole to hole, and Enter or Space SHALL do what a tap there does.

#### Scenario: An end carried by two taps

- **WHEN** on `4x4r2:0-15:0a;3-12:0b/1` hole 0 is tapped and then hole 14
- **THEN** the first rope's end is carried to hole 14, and both ropes are
  free

### Requirement: Controls: A free rope is taken out by a tap along it

A tap on a free rope, on either peg or anywhere along it, SHALL take it
out, and so SHALL Enter or Space with the cursor on either of its pegs. A
press held on a rope SHALL draw it over the rest, and letting go on it SHALL
take it out where it is free. A tap on the peg of a rope that is not free
SHALL pick its end up.

#### Scenario: A tap along a free rope

- **WHEN** on `4x4r2:0-15;3-12/0` the second rope is tapped between its
  pegs, clear of the first
- **THEN** the second rope is taken out

### Requirement: Hint: The first move of a short line, and what it does

Where a rope is free, the hint SHALL ring its pegs and say to take it out.
Else it SHALL ring the end and the hole of the search's first move, and say
the first that holds: it leaves only ropes to take out; frees the moved rope and
others; frees others; frees the moved rope; lets go its rope's last hook on
others; unwinds a twist that still holds; lays its rope across one, on top;
else the move alone. Past its budget it SHALL say so.

#### Scenario: A move that takes one turn out of a coil

- **WHEN** a hint is asked on `4x4r3:9-15:0a;12-4:1a2b3b;7-10:2a3b1a0a/010`
- **THEN** it says the move unwinds its rope once from the outlined rope,
  still hooked, and not that it unhooks it

#### Scenario: A move that unhooks

- **WHEN** a hint is asked on `4x4r3:5-3:0a1a2b;2-12:0a3b;11-13:3a2b1b/101`
- **THEN** it reads "Move the ringed end to the ringed hole: that unhooks
  its rope from the rope on the outlined pegs."

#### Scenario: A move that unhooks two ropes at once

- **WHEN** a hint is asked on
  `6x6r6:28-17:0a1b;0-32:2b;19-11:3a1a;35-33:2a4a;24-29:4a5b;13-4:0b5b3b/000110101110011`
- **THEN** it says the move unhooks its rope from the ropes on the outlined
  pegs, and outlines the pegs of both

### Requirement: Hint: Another rope is shown by its pegs, never its color

Where a step speaks of another rope, the one it frees, unhooks from or
crosses, it SHALL outline that rope's pegs and call it the rope on the
outlined pegs. It SHALL name no rope by its color, and never say its line
is the shortest.

#### Scenario: A move that frees another rope

- **WHEN** the hint's move frees a rope other than its own
- **THEN** the freed rope's two pegs are outlined, and the step says "that
  frees the rope on the outlined pegs"

### Requirement: Status bar: Knots counts the moves made

The game's own words in the status bar SHALL be `Moves: ` and the number of
ends moved on the board.

#### Scenario: One move

- **WHEN** the player moves one end and a rope is still on
- **THEN** the status bar reads `Moves: 1`

#### Scenario: A rope taken out

- **WHEN** the player takes out a free rope
- **THEN** the count of moves goes up by one

### Requirement: Look: Taut ropes between pegs, twisted where hooked, and a mark round a peg

The ropes SHALL be drawn as the rope board draws them
(`described-position`), each in a color of its own, hooked ropes twisted
round each other, and a free rope SHALL shine with a light halo. A hint's ring and outline SHALL be drawn round the peg, not the hole's
square: the ring round, the outline a box. Ropes and twists SHALL keep off
the pegs as the rope board draws them.

#### Scenario: A straight rope over a peg

- **WHEN** play leaves a rope with no hook running straight over another
  rope's peg
- **THEN** the rope is drawn round the peg, and the crossing with the peg's
  rope shows which lies on top

#### Scenario: A twist on a peg

- **WHEN** a hook is pulled onto a peg of one of its ropes
- **THEN** its twist is drawn up the other leg, clear of the peg
