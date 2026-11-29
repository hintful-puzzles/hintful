## ADDED Requirements

### Requirement: A piece moves whole or not at all

On a board of pieces, a piece SHALL be the set of cells that hold its number.
A move SHALL move every cell of a piece or be illegal, so no move splits a
piece, and the animation of a move SHALL NOT change what is legal.

#### Scenario: One cell of a piece is blocked

- **WHEN** a piece of two cells would move, and one of the cells it would
  cover holds another piece
- **THEN** the move is illegal and neither cell moves

### Requirement: A piece's journey is made of its description's moves

A held piece SHALL reach exactly the places that a line of its description's
moves of that piece alone can bring it to. A drag and a keyboard journey to
the same place SHALL make the same move.

#### Scenario: A place behind another piece

- **WHEN** a piece is held, and the only way to an empty place is through
  another piece
- **THEN** the place is not one the held piece can be put down on

### Requirement: A held piece is shown where it would be put down

While a piece is held, the board SHALL be drawn as putting the piece down
would leave it, with the whole piece lit up, for a drag and for the keyboard
alike. Canceling SHALL draw the piece back where it was picked up. A hint
that marks a piece SHALL mark all its cells.

#### Scenario: A keyboard hold is canceled

- **WHEN** a piece picked up with the keyboard is walked two cells and the
  hold is canceled
- **THEN** the piece, lit up at the second cell until then, is drawn where
  it was picked up and is no longer lit up
