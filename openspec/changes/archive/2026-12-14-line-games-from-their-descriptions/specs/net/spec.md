## MODIFIED Requirements

### Requirement: Rules: Net takes side notes

Net SHALL let the player note, on the side two tiles share, that a wire
crosses it or that none does. A note SHALL be a move, an absolute set of one
side's note, so undo covers it and a save carries it. A side with a wall on it
SHALL take no note.

#### Scenario: A wall takes no note

- **WHEN** notes mode is on and the player clicks near a side with a wall on it
- **THEN** no move is produced

### Requirement: Params: Net's params and their encoding

Params SHALL be a width, a height, the Game mode, the barrier probability and
the difficulty, encoded `{w}x{h}[w][b{prob}]d{e|u}`: `w` for Wrapping, and the
`b` suffix and the difficulty, Easy as `de` or Unreasonable as `du`, only in
the full encoding. An ID with no difficulty letter SHALL decode as Easy.
Decoding SHALL skip the letter `a`, which elsewhere asks for an unchecked
board, and encoding SHALL never write it. A Wrapping board with a side of two
squares SHALL NOT be dealt.

#### Scenario: Params round-trip

- **WHEN** a 7×9 Wrapping board at Unreasonable with a quarter of its places
  barred is encoded in full
- **THEN** the result is `7x9wb0.25du`, the shared encoding is `7x9w`, and
  decoding the full one round-trips the params

#### Scenario: A string from before the tiers

- **WHEN** `7x9wb0.25`, written before the game had tiers, is decoded
- **THEN** the params are Easy, and their full encoding is `7x9wb0.25de`

#### Scenario: The unchecked-board letter

- **WHEN** `7x9wb0.25a` is decoded
- **THEN** the params are those of `7x9wb0.25`

### Requirement: Params: Net refuses Unreasonable where no board needs it

Net SHALL refuse, when a board is to be dealt, an Unreasonable board one
square wide, a Wrapping one with both sides of three squares or fewer, and a
Bordered one with both sides of four or fewer, or with one side of two and the
other up to six. The ladder settles every board of those shapes that has one
answer.

#### Scenario: The small boards are not dealt at Unreasonable

- **WHEN** a 1×9, a 2×6 and a 4×3 Bordered board and a 3×3 Wrapping one are
  asked for at Unreasonable
- **THEN** each is refused, saying that no puzzle of that size and mode is
  Unreasonable
- **AND** a 2×6 board is still dealt at Easy, and a 3×4 Wrapping board is
  admitted at Unreasonable

#### Scenario: Every board of a refused shape is tried

- **WHEN** every network on a 2×2 to 2×6, a 3×3 and a 3×4 Bordered board and
  a 3×3 Wrapping one, with every set of walls on the sides it leaves unwired,
  is given to the ladder, and those it leaves unfinished are counted
- **THEN** none of them has exactly one answer
- **AND** the same walk over a 3×4 Wrapping board finds one that does

### Requirement: Params: Net refuses a single square

Net SHALL refuse a grid whose width and height are both 1, whether or not a
board is to be dealt. A grid one square wide and longer SHALL be admitted at
Easy.

#### Scenario: The smallest and the largest grids

- **WHEN** a 1×1, a 1×2, a 100×100 and a 101×100 grid are asked for at Easy
- **THEN** the 1×1 is refused with "Width or height must be at least 2.", the
  101×100 by the engine's bound on a board's area, and the other two admitted

### Requirement: Params: Net's game modes are Bordered and Wrapping

Net SHALL offer its Game mode as a ruleset, Bordered or Wrapping, each a
section of the Type menu, with the encoding's `w` unchanged.

#### Scenario: A wrapping board's label

- **WHEN** a 7×9 wrapping board at Easy with a quarter of its places barred is
  labeled
- **THEN** the label reads "Wrapping: 7x9 Easy, 25% barriers"

### Requirement: Description: A Net description is the shared wire grid, read under the params' wrap

A Net description SHALL be its tiles and barriers as `encodeWireDesc` writes
them, read under the params' Game mode. A wrapping description that walls
every border side SHALL open as a board that does not wrap in play.

#### Scenario: A dealt board with no barrier inside it

- **WHEN** `843886bbb66dae95ceda11112` is opened on a 5×5 grid
- **THEN** its first tile is a dead end pointing down (`8`), its third a
  corner joining right and up (`3`), and the only walls are the border's

#### Scenario: A wrapping board walled all round

- **WHEN** `000v000v0h0h0vh` is opened on a wrapping 3×3 grid
- **THEN** every tile of the last column has a wall on its right and every
  tile of the last row one below it, and the board does not wrap in play

### Requirement: Generation: A board two squares wide is dealt

The generator SHALL deal a Bordered board with a side of two squares without
fail.

#### Scenario: Forty deals of each two-wide board

- **WHEN** 2×5, 5×2 and 2×9 boards are dealt from forty seeds each
- **THEN** every deal returns a board

## REMOVED Requirements

### Requirement: Solver: Net's search assumes each turning of the tile with the fewest left

**Reason**: Net has no search of its own.

**Migration**: The requirement below says what its boards' search is.

## ADDED Requirements

### Requirement: Solver: Net's boards are counted by the engine's search

Net's search SHALL count a board's answers by the engine's search over the
ladder, and a game ID SHALL open only where it finds one. Solve SHALL turn and
lock every tile as that answer has it.

#### Scenario: One answer, several and none

- **WHEN** `3x4w:e21e81374dc1`, which more than one turning answers, and
  `3x4w:8cec738e1436`, which none does, are entered
- **THEN** the first is refused as having no unique solution and the second as
  contradictory
