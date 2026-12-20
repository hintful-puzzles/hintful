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

### Requirement: A list board of sticks is drawn in a stacking order and tapped

Where a planning game's description draws `sticks`, each place's two ends
SHALL be read from four layers of its position, which an id `sticks`
segment writes. The places SHALL be painted in their order, the first at the
bottom, each edged in a dark line and in a color that sets it
apart from the places it crosses. A tap SHALL pick the topmost place within
reach of the pointer, so that a tap gesture plays on the board as on a grid.

#### Scenario: A tap between two sticks

- **WHEN** the player taps where two sticks are both within reach
- **THEN** the one painted later is the one tapped

#### Scenario: An arrow key

- **WHEN** the player presses an arrow key on a board of sticks
- **THEN** the cursor steps to the nearest stick in that direction

### Requirement: A pile that would hide its order is refused

A desc of sticks SHALL be refused on load where a stick has no length, or an
end of one lies on another, since the player could not tell which lies on
top there.

#### Scenario: An end on a stick

- **WHEN** a game ID lays a stick's end on another stick
- **THEN** it is refused as one that hides which piece lies on top

### Requirement: A deal by pile lays straight pieces in a random stacking order

A deal by `pile` SHALL lay the board's pieces as straight sticks at random
within the board's coordinates, of lengths within a band of its side, in a
random stacking order. No end SHALL lie on another piece, no two pieces
SHALL overlap along their length, and every crossing SHALL lie at least a
set distance from both pieces' ends, at an angle no narrower than a set
bound.

#### Scenario: A dealt crossing

- **WHEN** a board is dealt by `pile`
- **THEN** every two pieces that cross meet at an angle no narrower than the
  bound, away from either's ends

### Requirement: The pieces left are counted where none is a path

Where a planning game's status bar counts what is `left` and its pieces are
places marked as waiting, it SHALL count the places still present.

#### Scenario: A stick taken

- **WHEN** a stick is taken from a pile of three
- **THEN** the status bar counts two left
