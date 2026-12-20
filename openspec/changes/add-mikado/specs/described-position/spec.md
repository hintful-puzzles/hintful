## ADDED Requirements

### Requirement: Pieces that wait for others are played from the description on any board

Where a planning game's description declares `play.waits`, a piece SHALL be
a place of the board, or the path through several places, and what blocks a
piece SHALL be read from a definition the description names. The engine
SHALL then play the wait marks, their mistake check, the chain pull, its
snag and the `follows` planner from that definition. It SHALL do so the
same on a grid of paths and on a board that is not a grid.

#### Scenario: A list board's pieces wait

- **WHEN** a description of a points board names its blockers and declares
  `play.waits`
- **THEN** a mark between two of its pieces is made, checked and followed by
  a pull as on a grid of paths

### Requirement: A points board of segments is drawn in a stacking order and tapped

Where a planning game's description draws `segments`, each place's two ends
SHALL be read from its position. The places SHALL be painted in the order a
layer gives, each with a halo in the background color and a color that sets
it apart from the places it crosses. A tap SHALL pick the topmost place
within reach of the pointer, so that a tap gesture plays on the board as on
a grid.

#### Scenario: A tap between two segments

- **WHEN** the player taps where two segments are both within reach
- **THEN** the one painted later is the one tapped

### Requirement: A deal by scatter lays straight pieces in a random stacking order

A deal by `scatter` SHALL lay the board's pieces as straight segments at
random within the board's coordinates, in a random stacking order. No end
SHALL lie on another piece, no two pieces SHALL overlap along their length,
and every crossing SHALL lie at least a set distance from both pieces' ends,
at an angle no narrower than a set bound.

#### Scenario: A dealt crossing

- **WHEN** a board is dealt by `scatter`
- **THEN** every two pieces that cross meet at an angle no narrower than the
  bound, away from either's ends
