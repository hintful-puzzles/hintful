# moving-pieces Specification

## Purpose
The engine's model of pieces on a grid, as a description declares them: a
piece of several cells, held and taken whole, and a path that leaves at the
edge. This spec holds what a move may do to a piece, how pieces and paths are
played, marked, drawn and dealt, and what a planner and Solve promise.

## Requirements

### Requirement: A piece moves whole or not at all

On a board of pieces, a piece SHALL be the set of cells that hold its number.
A move SHALL move every cell of a piece or be illegal, so no move splits a
piece, and the animation of a move SHALL NOT change what is legal.

#### Scenario: One cell of a piece is blocked

- **WHEN** a piece of two cells would move, and one of the cells it would
  cover holds another piece
- **THEN** the move is illegal and neither cell moves

### Requirement: A path leaves the board whole or not at all

A piece that is a path SHALL keep its cells in order: each cell holds the way
to the next, and its last, the head, the way the path points. On a board of
paths, a move SHALL empty every cell of one path or change no path. A move
that does anything else SHALL throw, and SHALL NOT be played in part.

#### Scenario: A move that leaves a cell behind

- **WHEN** a description's move empties all but one cell of a path
- **THEN** playing it throws, and the board is as it was

### Requirement: A path that leaves is followed out over the edge

A drawn path SHALL be one line through its cells in order, with its head at
the end. A path that a move takes off SHALL be followed along its own line
and straight on from its head, at its whole length, until all of it is past
the canvas. An undo SHALL bring it back the same way. Once settled, the board
and its border SHALL be as if nothing had passed over them.

#### Scenario: A bent path leaves

- **WHEN** a bent path's leaving is part of the way through
- **THEN** its tail is still on its own line, going round each turn left, and
  its head is straight on from where it was

#### Scenario: A leaving is undone

- **WHEN** a path has left, and the move is undone
- **THEN** the path comes back in over the edge, and is then drawn at rest on
  its cells

### Requirement: A description picks how its paths look

Paths SHALL be drawn as plain lines with an arrow's head, or, where the
description says they are stitched, as threads. A thread at rest SHALL be a
run of stitches with a needle for its head, and one on its way SHALL be drawn
whole. A thread's color SHALL stay the same as others leave.

#### Scenario: A thread is pulled

- **WHEN** a stitched thread's leaving is part of the way through
- **THEN** it is one unbroken line behind its needle, in the color it had at
  rest

### Requirement: The path that lost the board is shown

Where the description names the layer that marks the path that lost the
board, that path SHALL be drawn as an error, with a cross on its head, until
the loss is undone.

#### Scenario: A loss is undone

- **WHEN** a path loses the board, and that is undone
- **THEN** it is drawn as an error with a cross, and then as it was before

### Requirement: A desc of paths holds nothing but paths

A desc's segment of paths SHALL be refused where a cell's way leads to no
cell of a path, where two lead to one cell, and where a path is a loop or one
cell.

#### Scenario: A way off one side of the board

- **WHEN** a cell in the last column leads right, and the first cell of the
  next row is on a path
- **THEN** the desc is refused, since a way does not go round the board

### Requirement: A board whose paths cannot all leave does not load

Where a press takes a path off by its head, a board SHALL load only if the
description's own moves can take every path off it. The verdict SHALL be on
the board as dealt, so a board lost in play is not one with no solution. It
SHALL hold beside any proof a planner or a dead-end claim has.

#### Scenario: Two paths that face each other

- **WHEN** a desc holds two paths, each on the other's way out, and others
  that can leave
- **THEN** it is refused as a puzzle with no solution

### Requirement: Solve takes off the paths that are left

On a board of paths that a press takes off by their heads, Solve SHALL take
off every path left, from the player's position and by the description's own
moves, each legal when it is made. It SHALL need no search and no planner.

#### Scenario: Solve part of the way through

- **WHEN** one of three paths has left, and the player asks for the solution
- **THEN** the other two are taken off, each once it can leave, and the board
  is solved

### Requirement: A player's mark says that one path waits on another

A game whose deal lays paths SHALL be able to let the player mark that one
path waits on another, whether or not it does. The mark's move SHALL make it
or take it off, uncounted, and change nothing else. A mark SHALL go when
either path leaves. The mistakes SHALL be the marks whose second path is not
on the first one's way out, as the deal reads it. The compiler SHALL refuse
such a game that states `noMistakes` or a dead-end claim.

#### Scenario: A false mark

- **WHEN** a path is marked as waiting on one that is not on its way out
- **THEN** the mark is made, and it alone is a mistake, which the same move
  takes off

#### Scenario: A marked path leaves

- **WHEN** one of a mark's two paths leaves
- **THEN** the mark goes, and every mark between two paths still there stays

### Requirement: A mark between paths is dragged, or made by two presses

Where the player marks paths, a drag by either button from one path to
another SHALL make the move of the mark that the first waits on the second.
So SHALL a click of the right button, or Space, on the first and then on the
second. The first again, a cancel key or any change of the board SHALL call
off what was picked, and a canceled press SHALL NOT.

#### Scenario: A touch is held before it is dragged

- **WHEN** a press held until it is the right button's is dragged from one
  path to another
- **THEN** the first is marked as waiting on the second, and none is picked

### Requirement: Where paths are marked, a click acts on its release

Where the player marks paths, a left click SHALL act on its release. A drag
let go on no other path SHALL make no move, and SHALL be no click where it
left its path and came back. The generated controls SHALL say how to mark, in
the description's word for a path. Such a game SHALL NOT declare
`ignoresSecondaryButton`, and every other planning game SHALL.

#### Scenario: A drag is thought better of

- **WHEN** a left drag from a path that is blocked leaves it, comes back and
  is let go
- **THEN** no move is made, and the board is not lost

### Requirement: A mark between paths is drawn as a knot, and as a line where it is asked about

Each path the player has marked as waiting SHALL have one knot on its head's
cell. A mark's line, from that head to the nearest cell of the path waited
on, SHALL be drawn only where one of its two paths is at the cursor, pressed
or picked, or where the mark is a mistake or a hint's. A hint's SHALL be
drawn whether or not the player has made it.

#### Scenario: No path is asked about

- **WHEN** a path is marked as waiting on two others, and none of the three
  is at the cursor, pressed or picked
- **THEN** it has one knot, and no line is drawn

### Requirement: A path picked for a mark is drawn as held

A path picked, or dragged from, SHALL be drawn as held. No knot or line of a
mark SHALL be drawn for a path on its way out or back.

#### Scenario: A path with no marks is picked

- **WHEN** a path that no mark names is picked
- **THEN** it is drawn as held until the mark is made or called off

### Requirement: A mark's line does not show whether it is so

The route of a mark's line SHALL NOT depend on any path's way out.

#### Scenario: A false mark and a true one

- **WHEN** two boards differ only in the way one path's head points, so that
  the same mark is so on one and not on the other
- **THEN** its line is drawn the same on both, until Check & Save reports it

### Requirement: A planner follows what a path waits on to one that can leave

Where a description's planner is `follows`, a plan SHALL go from a path that
one of the player's marks says is waited on, to the nearest path on its way
out, and so on to one with nothing there. It SHALL make each mark on the way
that the player has not made, and then the move that takes the last path off.
With no marks, it SHALL take off a path that can leave.

#### Scenario: A mark is already made

- **WHEN** the player has marked that A waits on B and that B waits on C, the
  nearest path on B's way out, and D alone is on C's
- **THEN** the plan marks that C waits on D, and then takes D off
- **AND** it makes neither of the player's marks again, which would take it
  off

#### Scenario: There are no marks

- **WHEN** a hint is asked for on a board with no marks
- **THEN** the plan is one move, which takes off a path that can leave

### Requirement: A plan of marks goes on along one chain

Where the planner is `follows`, a plan made again part of the way SHALL be
the rest of the first, and a step SHALL be able to show the mark it makes. A
lost board SHALL be refused as one that is over. The compiler SHALL refuse
the planner where the player marks no paths.

#### Scenario: A hint is asked for again after its first mark

- **WHEN** a plan makes two marks and then takes a path off, and a hint is
  asked for again once the first mark is made
- **THEN** the new plan is the second mark, and then the same path

### Requirement: Laid paths can leave in any order that is legal

A deal that lays paths SHALL lay none on its own way out, and none that would
have paths wait on each other in a circle, where a path waits on each path on
its way out. The way out SHALL be a definition of the description. The deal
SHALL throw where the description's own moves cannot take every path off the
board it laid.

#### Scenario: Any path that can leave does

- **WHEN** the paths of a dealt board that can leave are taken off one at a
  time, each chosen at random
- **THEN** one can always leave, until the board is empty

#### Scenario: A way out that is not the moves' own

- **WHEN** the definition a deal is given leaves out squares the move looks
  at, and the paths laid wait on each other in a circle
- **THEN** the deal throws, and the board is not dealt

### Requirement: A layer the desc does not write starts blank

A description SHALL be able to name a layer of 0 and 1 that its desc does not
write, which is 0 on every cell of the start. The compiler SHALL refuse one
that must be 1 somewhere, and a layer the description says nothing of.

#### Scenario: A layer that marks where the board was lost

- **WHEN** a layer that only a losing move sets is named as blank
- **THEN** the desc is as long without it, and no board starts lost

### Requirement: A press on a path makes the first of its moves that is legal

Where a tapped move's cell is a path's head, a press on any cell of the path
SHALL give the head. A gesture SHALL be able to name one other move, which
the press makes where the gesture's own is not legal. The compiler SHALL
refuse a description whose other move does not take its cell from the press.

#### Scenario: A path that is blocked

- **WHEN** the move that takes a path off the board is not legal, and the
  gesture names another that is
- **THEN** a press on any of the path's cells makes the other move

### Requirement: A lost board can be undone, and its losses are counted

A planning game with a lost position SHALL name what its losses are called.
Each move of the player's own that loses the board SHALL add one to a count,
which the status bar gives once there is one. Undo SHALL bring back the board
from before that move. Undo and Redo SHALL NOT change the count, and a save
SHALL keep it.

#### Scenario: A loss is undone and redone

- **WHEN** the player's move loses the board, and it is undone and then redone
- **THEN** the board is lost again, and the count is one

### Requirement: A status bar can count the paths left

A planning game of paths SHALL be able to name them for the status bar,
which then SHALL give how many are on the board in place of the moves. The
compiler SHALL refuse the name where the desc writes no paths.

#### Scenario: A path leaves

- **WHEN** one of two paths leaves a board whose paths are named for the
  status bar
- **THEN** the status bar says that one is left, and gives no count of moves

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
