# knots Specification

## Purpose
Knots, the puzzle of ropes hooked round each other between pegs in a board of
holes: ends are carried from hole to hole until every rope lies free and is
taken out. This spec holds the rules, the params, the description format, the
deal, the controls, what the hint says, the status bar and the look; how the
ropes lie, move and are drawn is `described-position`'s.

## Requirements

### Requirement: Rules: A move lays the lifted end over every rope in its way

A Knots board SHALL be ropes between sockets on a grid of holes. A move
SHALL take one end of a rope to an empty socket, and the stretch from the
old socket to the new one SHALL lie over every rope it crosses. A rope that
crossed under another and is laid back over it SHALL be hooked on it. A
move to an empty socket SHALL be refused only where it winds a pair a third time
or pulls a hook too tight to show (`described-position`).

#### Scenario: Laying a rope back over one it passed under hooks them

- **WHEN** rope A crosses under rope B, and A's end is moved to a socket
  back across B
- **THEN** A and B are hooked, and neither is free

### Requirement: Rules: A hook is undone by taking an end back the way it went over

An end carried back across a hooked rope where its own rope lies over it SHALL
undo that crossing, and with it the hook; carried across where its rope lies
under, it SHALL wind the two round each other once more, up to twice.

#### Scenario: Taken back the way it went over

- **WHEN** a rope lay under another, was hooked on it by carrying an end back
  over, and that end is carried back again
- **THEN** the hook is undone, and the rope lies under the other as before

#### Scenario: Wound a third time

- **WHEN** a rope wound twice round another is laid back over it with its
  under-leg
- **THEN** the move cannot be made, and the line under the board says why

### Requirement: Rules: A rope beneath another cannot slip past its peg

Every rope SHALL be pulled straight as far as a real one could go
(`described-position`): one on top slips off another's end, and one beneath
stays caught round the other's peg.

#### Scenario: An end carried straight down

- **WHEN** a rope runs from (1, 5) to (2, 2) under one from (4, 1) to (1, 4),
  and its end is carried from (2, 2) to (2, 4)
- **THEN** the two are hooked, though straight lines between their pegs would
  not cross

### Requirement: Rules: A free rope stays until the player takes it out

A rope that lies under none SHALL be free. A
free rope SHALL stay on the board until the player takes it out, which is a
move of its own; taking out a rope that is not free SHALL be refused. The
board SHALL be solved when every rope is taken out.

#### Scenario: A move frees a rope under which nothing lies

- **WHEN** a move unhooks rope B from the moved rope, and B then lies above
  every rope it crosses
- **THEN** B is free and stays on the board, and a move may take it out

#### Scenario: A rope under another is not taken out

- **WHEN** on `4x4r3:0-15;3-12;1-2/00` the first rope is taken out
- **THEN** the move is refused, since the second rope lies over it

### Requirement: Params: A grid 4 to 12 holes a side, 3 to 12 ropes

Params SHALL be the grid's width and height and the number of ropes, as the
description declares them, encoded `<w>x<h>r<ropes>`: a side of 4 to 12 holes,
and 3 to 12 ropes, one to every four holes at most.

#### Scenario: More ropes than the grid holds

- **WHEN** `4x4r5` is asked for
- **THEN** it is refused, the grid too small to place 5 ropes

### Requirement: Description: Each rope's holes and bends, then each crossing

A description SHALL write each rope as its two holes `a-b`, by their index in
reading order, then each bend from its first end as `:x.y`, in hundredths of a
hole from the board's top left corner; ropes split by `;`, then `/` and for
each crossing, by the earlier rope, the later, then along each, `1` where the
earlier lies over.

#### Scenario: Two ropes hooked

- **WHEN** `4x5r3:0-3:200.225;12-15:200.180;16-19/10` is loaded
- **THEN** the first two ropes bend through each other, the first over on the
  left and under on the right

### Requirement: Description: A board no rope could be seen on is refused

`newState` SHALL refuse two ends in a hole, a rope bent twice in one place, a
bend off the board, and more or fewer orders than the ropes cross at. Any
order of crossings SHALL load.

#### Scenario: A crossing with no order

- **WHEN** `4x5r3:0-3:200.225;12-15:200.180;16-19/1` is loaded
- **THEN** it is refused

### Requirement: Generation: A longer tangle the more ropes there are

The generator SHALL deal a tangle the search clears in as many moves of an end
as half the ropes and one more, or longer (`described-position`): 3 on 4 ropes,
4 on 6 and 7 on 12. The menu SHALL run from 4 by 4 with 4 ropes to 8 by 10 with
12. The game has no difficulty tiers: its difficulty is the
board's size and ropes.

#### Scenario: Every preset deals a board that loads

- **WHEN** any preset is dealt
- **THEN** its description loads, with every rope on the board

### Requirement: Solver: A short line that takes every rope out

Solve SHALL play a line that takes every rope out, from the player's position,
else from the board as dealt. The search SHALL take positions best first, by the
moves made and what is left to undo: the hooks, the places ropes cross, the
ropes that would stay and the ropes to take out. Where a rope is free, the one
move it SHALL try is taking out the first. It SHALL take an end to a hole partly
covered only where clear ones lead to a much longer line. The line is short, not proved
shortest.

#### Scenario: Solve from the deal

- **WHEN** Solve is chosen on a dealt board
- **THEN** every rope is taken out

#### Scenario: A board played on at random

- **WHEN** eight moves at random are made on a dealt board
- **THEN** the search still finds a line from there

### Requirement: Controls: Carry an end by drag, two taps or the keyboard

A drag from a peg to an empty hole SHALL carry that end there. A tap on a
peg SHALL pick its end up, and a tap on an empty hole SHALL drop it there;
a tap on the end picked up SHALL put it back. The arrow keys SHALL move a
cursor from hole to hole, and Enter or Space SHALL do what a tap there does.

#### Scenario: An end carried by two taps

- **WHEN** on `4x5r3:0-3:200.225;12-15:200.180;16-19/10` hole 0 is tapped and then hole 14
- **THEN** the first rope's end is carried to hole 14, and both ropes are
  free

### Requirement: Controls: A free rope is taken out by a tap along it

A tap on a free rope, on either peg or anywhere along it, SHALL take it
out, and so SHALL Enter or Space with the cursor on either of its pegs. A
press held on a rope SHALL ring its pegs, and letting go on it SHALL take it
out where it is free. A tap on the peg of a rope that is not free
SHALL pick its end up.

#### Scenario: A tap along a free rope

- **WHEN** on `4x4r3:0-15;3-12;1-2/00` the second rope is tapped between its
  pegs, clear of the first
- **THEN** the second rope is taken out

### Requirement: Hint: The first move of a short line, and what it does

Where a rope is free, the hint SHALL ring its pegs and say to take it out.
Else it SHALL ring the end and the hole of the search's first move, and say
the first that holds: it leaves only ropes to take out; frees the moved rope and
others; frees others; frees the moved rope; lets go its rope's last hook on
others; unwinds a twist that still holds; 
readies the next move to unhook ropes; else the move alone. Past its budget it SHALL say so.

#### Scenario: A move that takes one turn out of two

- **WHEN** a hint is asked on
  `4x6r4:20-15:162.333;23-21:211.368;9-8:177.377;6-4:221.413:125.364/0110100`
- **THEN** it says the move unwinds its rope once from another, still
  hooked, and not that it unhooks it

#### Scenario: A move that only readies the next

- **WHEN** the line's first move lets go of no hook, and its second unhooks a
  rope
- **THEN** it says the next move can then unhook another rope

### Requirement: Hint: Only the move is marked

A step SHALL mark the end to lift and the hole to drop it in, or the pegs of a
free rope, and nothing else. Of the ropes it frees, unhooks from or crosses it
SHALL say only whether they are one or more. It SHALL name no rope by its color,
and never say its line is the shortest.

#### Scenario: A move that frees another rope

- **WHEN** the hint's move frees a rope other than its own
- **THEN** the end and the hole alone are ringed, and the step says "that
  frees another rope"

#### Scenario: Where to look

- **WHEN** a hint of a move of an end is shown at where to look
- **THEN** the end to lift is ringed

### Requirement: Status bar: Knots counts the moves made

The game's own words in the status bar SHALL be `Moves: ` and the number of
ends moved on the board.

#### Scenario: One move

- **WHEN** the player moves one end and a rope is still on
- **THEN** the status bar reads `Moves: 1`

#### Scenario: A rope taken out

- **WHEN** the player takes out a free rope
- **THEN** the count of moves goes up by one

### Requirement: Look: Ropes between pegs, looped where hooked, and a mark round a peg

The ropes SHALL be drawn as the rope board draws them
(`described-position`), each in a color of its own, hooked ropes looped
through each other, and nothing SHALL mark a rope that is free. A hint's ring and outline SHALL be drawn round the peg, not the hole's
square: the ring round, the outline a box.

#### Scenario: A new board

- **WHEN** a board is dealt
- **THEN** each hook is drawn in the open, its two ropes bent once through
  each other, clear of every peg
