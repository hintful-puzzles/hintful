## REMOVED Requirements

### Requirement: Rules: A Fifteen slide shifts the whole line between its target and the gap

**Reason**: A move is the description's slide, or a line of them, and Solve no longer jumps to the finished board as one move.
**Migration**: "Rules: A Fifteen slide shifts a line of tiles, and Solve plays slides".

## ADDED Requirements

### Requirement: Rules: A Fifteen slide shifts a line of tiles, and Solve plays slides

Fifteen SHALL be played from its description alone (`described-position`). A
slide SHALL name the gap's cell and the cell it goes to, which share a row or
a column. It SHALL shift every tile on the line between them one cell toward
the old gap, and add one to the move count for each tile shifted. Solve SHALL
play the slides of the hint's plan, each adding to the count as the player's
own would.

#### Scenario: A slide shifts a line of tiles into the gap

- **WHEN** a slide takes the gap to a cell of its row three tiles away
- **THEN** all three tiles shift one cell toward the old gap, the gap lands on
  that cell, and the move count increases by three

#### Scenario: Solve plays the hint's slides

- **WHEN** Solve is used on `4x4:1,2,3,4,5,6,7,8,9,10,11,12,0,13,14,15`, whose
  hint plan is three slides
- **THEN** the board is in order and the status bar reads `Moves: 3`

## MODIFIED Requirements

### Requirement: Params: Fifteen's params are its declared codec's

Fifteen's params, a width and a height, and their encoding SHALL be those its
description's `sizes` give (`engine-params`, "A game declares its params
encoding once, and both codec halves are derived"), with no departure from the
codec grammar. Each side SHALL be at least 2 and have no upper bound, and the
game SHALL refuse no other params of its own.

#### Scenario: Params round-trip and lenient decode

- **WHEN** `4x4`, `4` and `5x4` are decoded
- **THEN** they give 4×4, 4×4 and 5×4 boards, and the first encodes as `4x4`

### Requirement: Generation: A generated Fifteen board is one slides can solve

The deal SHALL be a random arrangement of the tiles and the gap that is not in
order. Where the description's parity claim holds of it, two tiles SHALL be
exchanged, so that slides can finish every board dealt.

#### Scenario: A generated board is solvable

- **WHEN** a new game is created from any valid params
- **THEN** the description's parity claim does not hold of the board, and the
  hint's plan finishes it

### Requirement: Controls: A click slides only along the gap's row or column

Fifteen SHALL take its click and its arrow keys from the one gesture its
description states (`described-position`, "A born planning game's gesture
gives its move's binders"). A click SHALL slide only where its cell shares
exactly one coordinate with the gap, and otherwise do nothing. An arrow SHALL
act at once, moving the tile beside the gap the way it points
(`engine-input`, "A declaring game's arrows may make its move"), and SHALL do
nothing where no tile is on that side.

#### Scenario: Click geometry constrains legal slides

- **WHEN** a click targets a cell diagonal to the gap (sharing neither
  coordinate), or the gap's own cell (sharing both)
- **THEN** no move is produced

#### Scenario: An arrow moves a tile, not the gap

- **WHEN** the gap is in the bottom-right corner and the Down arrow is pressed
- **THEN** the tile above the gap slides down into it

### Requirement: Hint: Fifteen offers a greedy full-solution hint plan

The hint SHALL be the whole line of the engine's `homing` planner, which the
description names, each step one slide of one tile. The planner SHALL fill the
shorter of the top row and the left column tile by tile, moving the next tile
toward its home, and SHALL place a line's last two tiles by a shortest search
of the corner they share. Following the plan from any solvable board SHALL
reach the solved state.

#### Scenario: Hint plan solves a solvable board

- **WHEN** a hint is requested on an unsolved board and every step's move is
  played in order
- **THEN** each step slides one tile into the gap and the board reaches the
  solved arrangement within `5·n³` moves

### Requirement: Look: A Fifteen slide animates its tiles between cells

A move SHALL animate: each tile whose cell it changes is drawn interpolated
from its old cell to its new one, over the animation duration. A tile at rest
that a moving one passes over, as in Solve and its undo, SHALL be drawn under
it, and whole once the move ends.

#### Scenario: A slide animates between cells

- **WHEN** a slide move has just executed and `redraw` runs mid-animation
- **THEN** the moving tiles are drawn at coordinates interpolated between their
  old and new cells, settling exactly on their destination cells at animation
  end

#### Scenario: Solve takes tiles across one that stays

- **WHEN** Solve is used on a board with a tile already in its place, which
  other tiles pass over on their way
- **THEN** once the animation ends that tile is drawn whole, with nothing of
  another on it

### Requirement: Hint: Fifteen's hint.keepTrack completes on the hinted slide alone

A player's move SHALL complete the hint's step where it is the step's own
slide, and any other move SHALL drop the plan. No move SHALL keep a step
partly done.

#### Scenario: The hinted slide completes the step and any other is off

- **WHEN** the player makes exactly the move the current step describes
- **THEN** `hint.keepTrack` reports the step completed
- **AND** a different move reports `"off"`
