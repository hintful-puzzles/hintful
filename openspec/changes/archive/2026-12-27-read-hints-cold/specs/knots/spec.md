## MODIFIED Requirements

### Requirement: Hint: The first move of a short line, and what it does

Where a rope is free to take out, the hint SHALL ring its pegs and say so. Else it
SHALL ring the end and the hole of the search's first move, and say the first that
holds: it finishes Plugs; brings an end to its socket, and what else that does;
leaves only ropes to take out; frees ropes; lets go its rope's last hook on
others; unwinds a twist that still holds; clears another rope's socket; readies
the next move to unhook ropes; else the move alone. Past its budget it SHALL say
so.

#### Scenario: A move that takes one turn out of two

- **WHEN** the hint's move leaves its rope and another, wound twice round each other,
  each still over the other somewhere
- **THEN** it says the move unwinds its rope once from that one, still hooked, and
  not that it unhooks it

#### Scenario: A rope that only bends another

- **WHEN** a hint is asked on
  `4x6r4:20-15:162.333;23-21:211.368;9-8:177.377;6-4:221.413:125.364/0110100`,
  whose move leaves the last rope crossing the first once
- **THEN** it says the move unhooks its rope from that one, since two ropes are
  hooked only where each lies over the other somewhere

#### Scenario: A move that only readies the next

- **WHEN** the line's first move lets go of no hook, and its second unhooks a
  rope
- **THEN** it says the next move can then unhook the rope on the outlined pegs

### Requirement: Hint: Only the move is marked

A step SHALL ring the end to lift and the hole to drop it in, or the pegs of a
free rope. It SHALL outline the pegs of the other ropes it says the move frees,
unhooks its rope from, unwinds it from or makes ready to unhook, and mark nothing
else. It SHALL name no rope by its color, and never say its line is the shortest.

#### Scenario: A move that frees another rope

- **WHEN** the hint's move frees a rope other than its own
- **THEN** the end and the hole alone are ringed, that rope's two pegs are
  outlined, and the step says "that frees the rope on the outlined pegs"

#### Scenario: Where to look

- **WHEN** a hint of a move of an end is shown at where to look
- **THEN** the pegs of the ropes it helps are outlined, or, where it names none, the end
  to lift is ringed
