## RENAMED Requirements

- FROM: `### Requirement: Hint: Another rope is shown by its pegs, never its color`
- TO: `### Requirement: Hint: Only the move is marked`

## MODIFIED Requirements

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
