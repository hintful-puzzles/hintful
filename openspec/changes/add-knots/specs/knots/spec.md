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
- **THEN** A and B are hooked, and neither comes off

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

### Requirement: Rules: A rope that sweeps across another lies over it

Where a move brings two ropes to cross that did not, neither of them the
moved rope nor caught on the other, the rope that swept over the other's
socket, or swept its bend across the other, SHALL lie over it.

#### Scenario: A rope let go springs over a socket

- **WHEN** a move lets rope B go, and B straightens across the socket of
  rope D, which lay over B but did not cross it
- **THEN** B lies over D

### Requirement: Rules: A rope comes off when it is hooked on none and on top of every rope it crosses

A rope with no hook that lies above every rope it crosses SHALL come off
the board by itself after the move that frees it. The board SHALL be solved
when no rope is left.

#### Scenario: A move frees a rope under which nothing lies

- **WHEN** a move unhooks rope B from the moved rope, and B then lies above
  every rope it crosses
- **THEN** B comes off
