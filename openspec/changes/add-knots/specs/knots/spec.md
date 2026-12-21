## ADDED Requirements

### Requirement: Rules: A move lays the lifted end over every rope in its way

A Knots board SHALL be ropes between sockets on a grid of holes. A move
SHALL take one end of a rope to an empty socket, and the stretch from the
old socket to the new one SHALL lie over every rope it crosses. A rope that
crossed under another and is laid back over it SHALL be hooked on it; a
hooked rope whose over-leg is laid over the other again SHALL be unhooked,
and lie under it.

#### Scenario: Laying a hooked rope's over-leg back over unhooks it

- **WHEN** rope A is hooked on rope B with the leg to A's moving end over B,
  and that end is moved to a socket across B
- **THEN** A and B are no longer hooked, and A lies under B where they cross

### Requirement: Rules: A rope comes off when it is hooked on none and on top of every rope it crosses

A rope with no hook that lies above every rope it crosses SHALL come off
the board by itself after the move that frees it. The board SHALL be solved
when no rope is left.

#### Scenario: A move frees a rope under which nothing lies

- **WHEN** a move unhooks rope B from the moved rope, and B then lies above
  every rope it crosses
- **THEN** B comes off
