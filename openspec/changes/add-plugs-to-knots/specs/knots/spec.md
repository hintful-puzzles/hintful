## ADDED Requirements

### Requirement: Rules: In Plugs every plug goes to a socket of its rope

Under the ruleset Plugs each rope SHALL have two sockets of its own among the
holes, and either of its ends SHALL fit either. An end MAY rest in any empty
hole, another rope's socket included. No rope SHALL be taken out. The board
SHALL be solved when every end is in a socket of its rope and no two ropes
cross.

#### Scenario: Every plug home and two ropes hooked

- **WHEN** every end is in a socket of its rope and two ropes still cross
- **THEN** the board is not solved

#### Scenario: A fixed end that could never come home

- **WHEN** `4x5r3P:0-3f;12-15;16-19//0-1;12-15;16-19` is loaded
- **THEN** it is refused, as having no solution

#### Scenario: A plug in another rope's socket

- **WHEN** an end is carried to an empty socket of another rope
- **THEN** the move is made, and the board is not solved while it stays there

### Requirement: Rules: A fixed end cannot be moved

With the modifier Fixed ends, one end of some of the ropes, or of all, SHALL be
fixed, and no move SHALL carry it. In Plugs a fixed end SHALL be in a socket of
its rope. Under the other ruleset a rope with a fixed end SHALL be taken out
where it is free, as any other.

#### Scenario: A fixed end dragged

- **WHEN** the player drags a fixed end to an empty hole
- **THEN** the board does not change

#### Scenario: A free rope with a fixed end

- **WHEN** a rope with a fixed end lies under none, and is tapped
- **THEN** it is taken out

### Requirement: Description: A board of neither setting is written as before

An ID with no ruleset and no fixed ends named SHALL be a board whose ropes are
all taken out, with every end free to move, and SHALL be written without either.

#### Scenario: An ID from before the rulesets

- **WHEN** `4x5r3:0-3:200.225;12-15:200.180;16-19/10` is loaded and written
- **THEN** it is the same ID, and its ropes are taken out when free

### Requirement: Generation: A dealt board is one its hint finishes

Under either ruleset, and with any ends fixed, a dealt board SHALL be one the
search finishes from the start by moves of the ends that are free to move.

#### Scenario: Every rope with a fixed end

- **WHEN** a board is dealt with an end of every rope fixed
- **THEN** a hint is given on it, and moves no fixed end

### Requirement: Look: Sockets and fixed ends are told apart without color

Each rope of Plugs SHALL have a symbol, on both its ends and at both its
sockets, that no other rope on the board has. A fixed end SHALL differ from one
that moves by its shape.

#### Scenario: A board seen without color

- **WHEN** a board of Plugs with fixed ends is shown in shades of gray
- **THEN** each end's sockets, and which ends are fixed, can still be told

## MODIFIED Requirements

### Requirement: Rules: A free rope stays until the player takes it out

Under the ruleset Take out, a rope that lies under none SHALL be free. A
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
description declares them, encoded `<w>x<h>r<ropes>`, then `P` under the ruleset
Plugs: a side of 4 to 12 holes, and 3 to 12 ropes, one to every four holes at
most. A full ID SHALL add `s` where some ropes, half of them rounded, are dealt a
fixed end, and `a` where every rope is.

#### Scenario: More ropes than the grid holds

- **WHEN** `4x4r5` is asked for
- **THEN** it is refused, the grid too small to place 5 ropes

### Requirement: Generation: A longer tangle the more ropes there are

Under Take out the generator SHALL deal a tangle the search clears in as many
moves of an end as half the ropes and one more, or longer
(`described-position`). The menu SHALL run from 4 by 4 with 4 ropes to 8 by 10
with 12, and under Plugs from 4 by 4 with 3 to 6 by 8 with 8, with a board of
fixed ends in each. The game has no difficulty tiers: its difficulty is the
board's size and ropes.

#### Scenario: Every preset deals a board that loads

- **WHEN** any preset is dealt
- **THEN** its description loads, with every rope on the board

### Requirement: Solver: A short line that takes every rope out

Solve SHALL play a line that finishes the board, from the player's position,
else from the board as dealt. The search SHALL take positions best first, by the
moves made and what is left to undo: hooks, crossings, and the ropes to take out,
or in Plugs the ends away from their sockets. A rope free to take out SHALL be
the one move tried. It SHALL take an end to a hole partly covered,
but for its own socket, only where clear ones lead to a much longer line. It is
not proved shortest.

#### Scenario: Solve from the deal

- **WHEN** Solve is chosen on a dealt board
- **THEN** every rope is taken out

#### Scenario: A board played on at random

- **WHEN** eight moves at random are made on a dealt board
- **THEN** the search still finds a line from there

### Requirement: Hint: The first move of a short line, and what it does

Where a rope is free to take out, the hint SHALL ring its pegs and say so. Else it
SHALL ring the end and the hole of the search's first move, and say the first that
holds: it finishes Plugs; brings an end to its socket, and what else that does;
leaves only ropes to take out; frees ropes; lets go its rope's last hook on
others; unwinds a twist that still holds; clears another rope's socket; readies
the next move to unhook ropes; else the move alone. Past its budget it SHALL say
so.

#### Scenario: A move that takes one turn out of two

- **WHEN** a hint is asked on
  `4x6r4:20-15:162.333;23-21:211.368;9-8:177.377;6-4:221.413:125.364/0110100`
- **THEN** it says the move unwinds its rope once from another, still
  hooked, and not that it unhooks it

#### Scenario: A move that only readies the next

- **WHEN** the line's first move lets go of no hook, and its second unhooks a
  rope
- **THEN** it says the next move can then unhook another rope

### Requirement: Look: Ropes between pegs, looped where hooked, and a mark round a peg

The ropes SHALL be drawn as the rope board draws them
(`described-position`), each in a color of its own that no hint's mark has, hooked
ropes looped through each other, and nothing SHALL mark a rope that is free. A
hint's ring and outline SHALL be drawn round the peg, not the hole's square: the
ring round, the outline a box.

#### Scenario: A new board

- **WHEN** a board is dealt
- **THEN** each hook is drawn in the open, its two ropes bent once through
  each other, clear of every peg

### Requirement: Description: Each rope's holes and bends, then each crossing

A description SHALL write each rope as its two holes `a-b`, by their index in
reading order, `f` after a fixed end's, then each bend from its first end as
`:x.y`, in hundredths of a hole from the board's top left corner; ropes split by
`;`, then `/` and for each crossing, by the earlier rope, the later, then along
each, `1` where the earlier lies over; and in Plugs `/` and each rope's two
sockets `a-b`, split by `;`.

#### Scenario: Two ropes hooked

- **WHEN** `4x5r3:0-3:200.225;12-15:200.180;16-19/10` is loaded
- **THEN** the first two ropes bend through each other, the first over on the
  left and under on the right
