## MODIFIED Requirements

### Requirement: A planning game is born from its description

A planning game MAY be born from its description: `positionGame` of its
compiled module SHALL be the whole game, and its directory SHALL hold no
TypeScript but its tests. Every move made, a saved move and each move of a
Solve's line included, SHALL be one the compiled rules call legal.

#### Scenario: Flip and Fifteen are their descriptions

- **WHEN** the catalog and the registry are read
- **THEN** Flip and Fifteen are in both, and neither directory holds a
  TypeScript file that is not a test

#### Scenario: A saved move the rules refuse

- **WHEN** a born planning game is given a saved move its rules call illegal
- **THEN** the move is refused and the position is unchanged

## ADDED Requirements

### Requirement: A Solve that places the finished board is checked

A born planning game whose moves only permute its pieces MAY have a Solve
that places the finished board as one move, in place of a line of moves.
The board placed SHALL be one the compiled rules call finished, and SHALL
hold the same pieces as the position it replaces. A saved move that places
any other board SHALL be refused.

#### Scenario: A saved Solve that changes a piece

- **WHEN** a saved move places a finished board that holds a piece the
  position does not
- **THEN** the move is refused and the position is unchanged

#### Scenario: A saved Solve that finishes nothing

- **WHEN** a saved move places the position's own pieces in an order the
  rules do not call finished
- **THEN** the move is refused and the position is unchanged

### Requirement: A grown finished board is known or found

Where a born planning game's deal grows its finished board, its Solve and its
hint SHALL go to one finished board: the deal's, where the game has it and it
passes the check on a board Solve places, and otherwise one found from the
board. The one found SHALL be the same on every position of a game, SHALL be
one the compiled rules call finished, and SHALL NOT be one that the parity of
the moves rules out. Where none is found, both SHALL say that the solution is
not known.

#### Scenario: A board from a game ID alone

- **WHEN** a game is opened from an ID, and its Solve or its hint is asked
  for before and after some moves
- **THEN** each goes to the same finished board

#### Scenario: A first answer out of reach

- **WHEN** every move is an even permutation, the pieces that move all
  differ, and the first board that fits is an odd permutation away
- **THEN** that board is passed over for one the moves can reach

### Requirement: A line is slid only by the distances the rules allow

Where a born planning game's move slides a line of the grid, its description
SHALL state one gesture for that move. Every control that slides a line, and
the arrows drawn at the lines' ends, SHALL come from that gesture and the
legal moves, so a line that no legal move slides SHALL have no arrow.

#### Scenario: A line that never slides

- **WHEN** a board is drawn on which no legal move slides the middle row
- **THEN** neither end of that row has an arrow, and a click there makes no
  move

### Requirement: A shuffled start is unfinished

Where a born planning game's deal shuffles its finished board, the start it
deals SHALL be one the compiled rules do not call finished. Where the deal
grows its finished board, the rules SHALL call that board finished, and the
deal SHALL throw where they do not.

#### Scenario: Moves that all lead back

- **WHEN** a board has two moves, each of which undoes itself, and its deal
  is to play six
- **THEN** the start dealt is unfinished

### Requirement: A drawn network is lit by the description's own view

Where a planning game's description draws a network, the squares drawn lit
and the count of them in the status bar SHALL come from the view the
description names. While a line of the network moves, the drawing SHALL ask
that view of a board on which the moving squares have no arms, so no power
crosses the line.

#### Scenario: A slide that joins the source

- **WHEN** a slide brings a wire to a lit one
- **THEN** the wire stays dark until the line has landed, and is then lit
