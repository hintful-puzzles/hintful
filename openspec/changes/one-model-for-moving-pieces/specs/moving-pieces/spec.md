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

### Requirement: A piece's journeys in a row count as one move

Journeys of one piece with no move of anything else between them SHALL count
as one move, and as none once they take the piece back to where the first of
them began. A Solve that plays from the board as dealt SHALL count from
there.

#### Scenario: A piece is nudged twice and then put back

- **WHEN** a piece is taken on a journey, then on another, and then back to
  where it began, and nothing else has moved
- **THEN** the count is one after each of the first two journeys, and zero
  after the third

### Requirement: A planned line of journeys is a shortest one by the description's moves

Where a description's planner is `journeys`, the hint's line SHALL be of the
fewest journeys that finish the board, each made of the description's moves,
and its steps SHALL come from those moves and no second statement of them. A
search past its budget, counted in positions, SHALL be refused as out of
reach, never as a board nothing finishes, and Solve SHALL then play from the
board as dealt.

#### Scenario: A rule that restricts a piece

- **WHEN** a description's move is given a guard that keeps a piece from
  stepping onto some cell
- **THEN** no planned journey takes the piece over that cell, with no change
  to the planner

#### Scenario: The player is past the search

- **WHEN** the search gives up on the player's position, finishes the board as
  dealt, and the player asks for the solution
- **THEN** the solution is played from the board as dealt

### Requirement: A carved board is one its hint can finish

A deal that carves its pieces SHALL keep a change to the board only where the
planner, within the same budget the hint has and within the deal's limit,
still finishes it. The board's par SHALL be the fewest journeys that finish
the board dealt.

#### Scenario: A merge that blocks the main piece

- **WHEN** merging two pieces would leave no line that finishes the board
  within the limit
- **THEN** the two pieces stay apart on the board dealt

### Requirement: A scattered board needs its ruleset

A description SHALL be able to give each of its rulesets a start of its own.
A deal that scatters its pieces SHALL start a board from a position that,
of those its pieces reach, takes the most journeys to finish within the
deal's limit, and SHALL deal it only where it takes strictly fewer under the
ruleset the description names. Its par SHALL be what a search forward from
the board dealt finds; where that is not the count found backward from the
finish, the deal SHALL throw.

#### Scenario: A journey that cannot be taken back

- **WHEN** a game whose pieces can fall and not rise scatters a board, and
  the count found backward from the finish is not the board's fewest
- **THEN** the deal throws, and the board is not dealt

### Requirement: A board with a gate is not turned on its side

A game whose `pieces` drawing names a gate SHALL give the engine's shared
reason for a board that is not turned, and SHALL declare no `transposeParams`.
Its description SHALL NOT state either. A game of pieces with no gate SHALL
turn its board as every planning game does.

#### Scenario: A gate is added to a game's drawing

- **WHEN** a game of pieces that turns its board is given a gate
- **THEN** its board is no longer turned to fit the screen

### Requirement: A planned game claims no proof it does not have

A planned game SHALL have `hasNoSolution` only where its description makes a
dead-end claim or its planner knows, without a search, whether a position can
be finished. A `journeys` planner only searches, and does not.

#### Scenario: A game of journeys with no claim

- **WHEN** a description plans by `journeys` and makes no dead-end claim
- **THEN** the game has no `hasNoSolution`, and a board nothing finishes loads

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
