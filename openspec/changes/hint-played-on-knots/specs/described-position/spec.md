## MODIFIED Requirements

### Requirement: A carry's piece may be taken away by a tap on it

Where a carry states a move that takes its piece away (`takes`), a tap on a
source SHALL make that move where it is legal, in place of picking the piece
up, and so SHALL Enter or Space at the cursor. On a board drawn as ropes a
press anywhere along a rope SHALL hold that rope, the top one where two cross,
its pegs ringed, and letting go on it SHALL make the move. A hint's step of that move SHALL be a
tap.

#### Scenario: A tap along a rope

- **WHEN** the player taps a free rope between its pegs
- **THEN** the rope is taken out
