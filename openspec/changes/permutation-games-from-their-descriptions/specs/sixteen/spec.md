## MODIFIED Requirements

### Requirement: Rules: Sixteen slides whole rows and columns until the tiles read in order

Sixteen SHALL be the toroidal sliding-tile puzzle, in which a move slides a
whole row or column and the board is solved when the tiles read in order. It
SHALL be played from its description alone (`described-position`). The
game SHALL provide a keyboard cursor that moves freely or is locked to
sliding, with its tile or in place, and SHALL animate a slide, except the one
a drag's release makes, the line being already where the finger left it.
Solve SHALL place the finished board as one move.

#### Scenario: The solved board is complete

- **WHEN** the tiles read in order from the top left
- **THEN** the state reports completed status

### Requirement: Rules: A slide is one move whatever its distance

A slide of a whole row or column SHALL be expressed as `{ slide, by }`, the
line, its rows numbered before its columns, and how many cells it goes: right
or down above 0, left or up below it, never 0 and less than the line's length
either way. It SHALL shift every tile of that line by `by` cells with toroidal
wraparound. The move counter SHALL increment by one for a slide regardless of
its distance.

#### Scenario: Slide move semantics

- **WHEN** a slide move `{ slide: 1, by: 1 }` executes
- **THEN** every tile in row 1 shifts right by one cell with toroidal wraparound
- **AND** the move counter increments by one regardless of slide distance

### Requirement: Params: Sixteen's params are its declared codec's, and choose how the board is scrambled

Sixteen's params, two sides and a number of shuffling moves, none bounded
above, and their encoding SHALL be those its description's `sizes` and
`settings` give (`engine-params`, "A game declares its params encoding once,
and both codec halves are derived"). A string with no `m` SHALL decode as no
shuffling moves. A number above 0 SHALL select generation by shuffling with
random moves; at 0 the board SHALL be a random permutation with parity
correction.

#### Scenario: Random-permutation generation is solvable

- **WHEN** a new game is created with no shuffling moves
- **THEN** the generated permutation is parity-corrected so the board is
  reachable from the solved state

#### Scenario: A board shuffled by ten moves

- **WHEN** `4x4m10` is decoded and encoded again
- **THEN** it is a 4×4 board shuffled by 10 moves, and both encodings are
  `4x4m10`

### Requirement: Hint: hint.keepTrack follows slides of the hinted line

Sixteen's `hint.keepTrack` SHALL report `"completed"` when a slide of the
hinted line leaves nothing of the step's slide to make, whichever way round it
went. It SHALL report `"onTrack"` for a slide of that line the step's way that
falls short of it, cutting the step's distance to what is left, and `"off"`
otherwise: for a slide that goes past it or the other way, and for any other
line's.

#### Scenario: A slide that stops short

- **WHEN** the step slides a row by two and the player slides that row by one
- **THEN** the verdict is `"onTrack"` and the step's distance becomes one

#### Scenario: A slide of another line

- **WHEN** the player slides a line other than the hinted one
- **THEN** the verdict is `"off"`
