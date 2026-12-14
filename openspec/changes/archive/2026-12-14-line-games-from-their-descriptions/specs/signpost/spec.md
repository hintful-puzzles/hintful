## ADDED Requirements

### Requirement: Params: Signpost refuses a board of one square

A 1×1 grid SHALL be refused, both when a board is to be dealt and when one
arrives with its desc, since it has no link to make.

#### Scenario: One square

- **WHEN** `1x1` is asked for, or the game ID `1x1:1a` is opened
- **THEN** it is refused with "The number of squares must be at least 2."

### Requirement: Generation: An Unreasonable Signpost board keeps no number it can lose

Signpost's Unreasonable boards SHALL be dealt with numbers taken away one at a
time, never the first or the last, each only while the search still proves one
chain.

#### Scenario: The smallest boards and the largest carry the tier

- **WHEN** an Unreasonable 1×6 board, a 3×3 board with free ends, a 2×5
  board and a 7×7 board are dealt
- **THEN** each is dealt, and the lowest difficulty that solves it is
  Unreasonable

## MODIFIED Requirements

### Requirement: Params: A Signpost params string may leave out its height and its difficulty

Signpost's params (a size, whether the chain starts and ends in corners, and a
difficulty), their bounds, encoding, label words and menu SHALL be those its
description gives. A bare number SHALL decode as a square grid, a string with
no difficulty letter as Easy, and one with no `c`, the short form among them,
with free ends.

#### Scenario: A string that leaves the difficulty out

- **WHEN** `5x5c`, written before the game had tiers, is decoded
- **THEN** it decodes to the params `5x5cde` does

#### Scenario: A string that leaves the corner letter out

- **WHEN** `6x4` is decoded
- **THEN** it decodes to the params `6x4de` does, a board with free ends

### Requirement: Params: Signpost refuses Unreasonable where no board needs it

A board to be dealt SHALL be refused at Unreasonable where it has five squares
or fewer, where it is 2×3 or 2×4, and where it is 3×3 with its ends in the
corners. The solver finishes every board of these that shows its first and last
numbers and has one chain.

#### Scenario: Such a board is not dealt at Unreasonable

- **WHEN** a 1×5 board, a 2×3 board, a 4×2 board and a 3×3 board with corner
  start are asked for at Unreasonable
- **THEN** each is refused with the sentence that no puzzle of that kind is
  Unreasonable
- **AND** a 1×6 board, a 2×5 board and a 3×3 board with free ends are
  admitted

#### Scenario: Every board of such a shape is tried

- **WHEN** the generator is asked for an Unreasonable board of a refused shape
  all the same, as many times as `engine-difficulty` asks of an absent tier
- **THEN** it finds none

## REMOVED Requirements

### Requirement: Params: Signpost refuses to deal a 1×1 board

**Reason**: the description bounds the board at two squares, dealt or loaded.
**Migration**: none; no generator writes a 1×1 board's ID.

### Requirement: Generation: An Unreasonable Signpost board is an Easy one with more numbers taken away

**Reason**: the engine's strip does this for every description, and the game
has none of its own.
**Migration**: none.

### Requirement: Solver: Signpost's search assumes each link of the cell with the fewest, nearest first

**Reason**: the search is the engine's (`described-fill-game`), which assumes
the values of the open square with the fewest left.
**Migration**: none.
