## MODIFIED Requirements

### Requirement: Hint: The Tracks hint settles a square from its blocked sides

A square with three or four sides blocked SHALL be marked empty. A square that
holds track and has two sides blocked SHALL have track laid across its other
two. The grid's rim counts as blocked except where the track leaves the board.
The step SHALL stripe the track square, outline the blocked sides between
squares, and say where the rim shuts a side.

#### Scenario: A track square in a corner

- **WHEN** a corner square of the grid, away from the entrance and the exit,
  is marked as holding track
- **THEN** a step lays track across its two inner sides, in the words "The
  track in this square can't leave the board"

### Requirement: Hint: The Tracks hint runs a lone loose end straight on

On a Normal or a Tricky board, in a row or column where exactly one square
holds a single segment running along the line, where the clue less the squares
that hold two segments is 2, and where every square without two segments has a
side blocked across the line, a step SHALL lay that square's track straight on
along the line ("If the loose end left this row, the last track square in it
would have to cross it, and the outlined ones can't, so it must run on").

#### Scenario: An Easy board is not given it

- **WHEN** an Easy board reaches a position where a line has one loose end,
  two track squares left and no way across it
- **THEN** no step runs the loose end on, and the hint goes on with what the
  Easy techniques decide

### Requirement: Hint: The Tracks hint counts the crossings of a closed block

On a Tricky board, for an undecided side that lies on no loop of undecided
sides, the squares reached from one of its two squares through undecided
sides, without crossing it, are a block the track enters as often as it
leaves. A step SHALL lay track on the side where an odd number of the other
sides on the block's border hold track, and SHALL block it where an even
number do ("Every entry to the striped block needs an exit"). It SHALL stripe
the block, outline those crossings and say whether they pair up.

#### Scenario: One crossing is marked

- **WHEN** a block of squares is closed off but for one undecided side, and
  one side on its border holds track
- **THEN** a step lays track on the undecided side, the block's last
