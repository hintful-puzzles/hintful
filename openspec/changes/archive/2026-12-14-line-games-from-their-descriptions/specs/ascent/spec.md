## ADDED Requirements

### Requirement: Params: Ascent bounds its boards as its description states

Ascent's board SHALL hold at most 999 squares, since the path's numbers run to
the area and a typed number stops at three digits. A Hexagon of even height,
or no wider than half its height, SHALL be refused, and a 2×2 board in Edges
SHALL be refused as a size with no puzzle of its tier.

#### Scenario: A Hexagon of even height

- **WHEN** a Hexagon board seven wide and six high is validated
- **THEN** it is refused with "Height must be an odd number."

#### Scenario: A board of a thousand squares

- **WHEN** a board 40 wide and 25 high is validated
- **THEN** it is refused with "The number of squares must be at most 999."

### Requirement: Params: An Ascent label names its outline and says only the departures

A board's label SHALL give its ruleset, its size as `WxH` and its tier, then
what departs: a Hex board's shape, Edges with "hidden ends", and "symmetric"
for symmetrical clues. An Edges board whose ends are shown says nothing of
them.

#### Scenario: A Hexagon and an Edges board

- **WHEN** `7x7mHdn` and `6x7mEEdn` are labeled
- **THEN** the labels are "Hex: 7x7 Normal, Hexagon" and "Classic: 6x7 Normal,
  Edges, hidden ends"

### Requirement: Controls: A typed Ascent number is written when the player moves on

A number typed into a square SHALL be written when the player moves the
cursor, presses Enter or acts on the board.

#### Scenario: A typed number is pending

- **WHEN** a number has been typed into a square and the player moves the
  cursor, presses Enter, or clicks the board
- **THEN** the square holds the number

## MODIFIED Requirements

### Requirement: Generation: Ascent's generator keeps every board soluble at its tier

Outside Edges the generator SHALL remove clue numbers from a full path while
the graded solver still solves. In Edges it SHALL move numbers out to arrow
clues, retrying until soluble. With the ends shown, the first and last numbers
SHALL stay on their squares, and symmetrical clues SHALL hold the square turned
half round from a kept one too.

#### Scenario: Every preset produces a uniquely soluble board

- **WHEN** a new game is generated for any preset or legal size and mode
- **THEN** a board is produced whose clues admit exactly one completion under the
  graded solver

#### Scenario: An Edges board with its ends shown

- **WHEN** an Edges board whose ends are shown is dealt
- **THEN** 1 and the last number stand in squares, not on arrows

## REMOVED Requirements

### Requirement: Params: Ascent refuses an area of 1000, a Hexagon out of proportion and a 2×2 in Edges

**Reason**: the engine words the area refusal from the description's bounds, and
a 2×2 Edges board is refused as any size with no puzzle is.
**Migration**: none; the same boards are refused.

### Requirement: Params: An Ascent label names a Hexagon by its size and says only the departures

**Reason**: the engine's label gives every board as `WxH` and names the shape
after the tier.
**Migration**: none; labels are not stored.

### Requirement: Controls: The UI_UPDATE tail of interpretMove is kept

**Reason**: it described a function of the hand-written game; what a player sees
is now stated on its own.
**Migration**: none.
