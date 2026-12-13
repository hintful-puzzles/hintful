## MODIFIED Requirements

### Requirement: Params: A Palisade params string may leave out its region size and its difficulty

Palisade's params and their encoding SHALL be those its description's
settings give, with no departure from the codec grammar: the grid, the
region size `n` and the tier. A params string that gives no region size
SHALL decode with the region size `k` equal to the width (`absent: w`), so
a bare number is a square grid in regions of its width, and a string with no
difficulty letter SHALL decode as Easy.

#### Scenario: A string that leaves a field out

- **WHEN** a bare `5`, and `7x9`, are decoded
- **THEN** they are written in full `5x5n5de` and `7x9n7de`
- **AND** `8x6n6`, written before the game had tiers, decodes as Easy

### Requirement: Params: Palisade refuses a region size the grid cannot be divided by

The params SHALL refuse a `k` that does not divide `w·h`, and `k = w·h`, the
board's own squares. Of a full ID they SHALL also refuse `k = 2` unless `w`
or `h` is 1, as no such board has one answer (the size's `noBoard`). They
SHALL refuse no smaller size for the time its deal takes, at either
difficulty: a player can stop a deal.

#### Scenario: Invalid params are rejected

- **WHEN** `5x5n7`, `5x5n25`, and in a full ID `4x4n2`, are checked
- **THEN** each is refused, the last as "No 4x4 puzzle has regions of size
  2."
- **AND** `1x4n2` is accepted

#### Scenario: A large board and one in many regions are asked for

- **WHEN** a 14×13 board in sevens, a 30×30 board in threes and a 40×60 board
  in twenties are checked for dealing at Easy and at Unreasonable
- **THEN** none is refused

### Requirement: Params: Palisade refuses Unreasonable where no board needs it

The params SHALL refuse, when a board is to be dealt, an Unreasonable board
one square wide or high (`play.bounds`), and one in regions of one (the
size's `tiers`). Such a board divides one way whatever its clues, and the
ladder finds that way with none.

#### Scenario: A strip is not dealt at Unreasonable

- **WHEN** a 1×10 board in fives and a 4×4 board in ones are asked for at
  Unreasonable
- **THEN** each is refused with the sentence that no puzzle of that kind is
  Unreasonable
- **AND** the same params with a description supplied are accepted

#### Scenario: The solver finishes such a board with no clue

- **WHEN** `1x4n2:`, `6x1n3:` and `3x4n1:`, boards with no clue at all, are
  opened
- **THEN** each opens as Easy

### Requirement: Description: Palisade descriptions are run-length clue grids

The desc SHALL be the clue grid in scan order, in the engine's run-letter
stream (`digits: number`, `lastRun: false`): a digit `0`–`4` for each clue,
and the stream's letters for the clueless cells, the last run left off.
Reading a desc SHALL refuse a digit above `4`, any other character that is
neither a clue nor a run letter, and a desc describing more than `w·h`
squares. One describing fewer SHALL load with the rest clueless.

#### Scenario: A description that stops short of the last square

- **WHEN** `5x5n5:a1b2c2a1g22d2` is opened
- **THEN** its numbers are at squares 1, 4, 8, 10, 18, 19 and 24, and its
  desc is written back the same

#### Scenario: A description round-trips

- **WHEN** a dealt desc is opened and its board's desc written
- **THEN** the written desc equals the original

#### Scenario: A malformed description is rejected

- **WHEN** a desc containing a `5`, a `?`, or `zz` on a 5×5 board is read
- **THEN** each is refused: out of range, the character itself, and too long

### Requirement: Generation: Palisade generates uniquely solvable boards

The deal SHALL divide the grid at random into regions of `k` squares, and
divide again, whole, the regions round an edge the ladder leaves undecided
with every number showing (`sample.mend`), until the ladder places every
wall. It SHALL then hide numbers while the ladder, or at Unreasonable the
search, still finds the one answer.

#### Scenario: Generated boards are solvable

- **WHEN** an Easy board is dealt for each of the menu's boards across
  several seeds
- **THEN** the ladder solves each to a division in regions of `k` that
  meets every number

#### Scenario: Boards in many small regions are dealt

- **WHEN** a 9×9 board in threes is dealt at Easy and at Unreasonable, and a
  12×12 board in fours at Easy
- **THEN** each is dealt, and the lowest difficulty that solves it is the one
  asked for

#### Scenario: No board of a size that stalls often is given up on

- **WHEN** a hundred Easy 6×6 boards in threes are dealt
- **THEN** every one is dealt, and the ladder solves it

#### Scenario: The smallest boards carry the tier

- **WHEN** Unreasonable boards of 3×2 in threes, 2×4 in fours and 3×3 in
  threes are dealt
- **THEN** each is dealt, and the lowest difficulty that solves it is
  Unreasonable

### Requirement: Generation: A Palisade board is Easy where the solver and the hint both finish it

A board SHALL count as Easy where the ladder places every wall, and as
Unreasonable where it has exactly one division that the ladder does not
reach. A board the hand-written game dealt SHALL open at the tier it was
dealt at.

#### Scenario: A board that needs search opens as Unreasonable

- **WHEN** the 5×5 board `a1b2e1g22d2`, which has one division the ladder
  does not reach, is entered with no difficulty letter and with `de`
- **THEN** each opens, and the board's params read `5x5n5du`

#### Scenario: Boards the hand-written game dealt

- **WHEN** a hundred boards it dealt at each tier at 5×5 in fives, 6×8 in
  sixes, 8×10 in eights and 6×6 in threes are opened
- **THEN** every one opens, at the tier it was dealt at

### Requirement: Status bar: The Palisade status bar gives the region size

The status bar SHALL begin `Region size: {k}` from the first move to the
last: it is the one place the board shows the size every region must have,
and the help sends the player to it. The count of numbers not yet met
follows it while any is left.

#### Scenario: A board in fives

- **WHEN** the 5×5 board `a1b2c2a1g22d2`, in regions of 5, is opened
- **THEN** the status bar reads "Region size: 5 · Clues left: 7"

### Requirement: Look: Palisade shades completed correct regions

The board SHALL shade a group its walls close off once it is a finished
region: no larger than a region (`play.closed`), and no rule broken in it,
read with every edge it does not touch undecided. It SHALL shade the region
whole, its numbered squares included. The untouched board SHALL NOT be
shaded.

#### Scenario: The solved board shades every region, the untouched board none

- **WHEN** the board carries the answer's walls
- **THEN** every region is shaded finished
- **AND** the untouched board shades none

#### Scenario: Breaking a finished region clears its fill

- **WHEN** the player adds a wall inside a shaded region
- **THEN** the next frame draws that region's squares unshaded

#### Scenario: A clue cell in a finished region takes the region's fill

- **WHEN** a region holding a number is finished
- **THEN** the number's square is drawn in the region's shade, not on the
  lifted surface

### Requirement: Look: A Palisade clue sits on the lifted surface of a given

A square that holds a number SHALL sit on the lifted surface of a given,
with the number plain on it, so the clues the puzzle fixed are told by the
square under them.

#### Scenario: A clue is told by the cell under it

- **WHEN** an untouched board is drawn
- **THEN** every square holding a number is the lifted surface, and its
  number stands on no disc
- **AND** every other square is the plain surface

## REMOVED Requirements

### Requirement: Rules: A new Palisade board holds its clues and only the rim walls

**Reason**: Palisade is its description: a fresh board on the edges is the
engine's, every edge undecided and the rim drawn as a wall (`fill/board.ts`).

**Migration**: None.

### Requirement: Rules: The grid rim cannot be edited

**Reason**: The rim holds no edge of the answer, so no move reaches it
(`described-fill-game`).

**Migration**: None.

### Requirement: Rules: A Palisade board is solved when its walls are a whole division that meets every clue

**Reason**: The answer check is the description's rules, compiled; an open
edge reads as none (`play.blank`).

**Migration**: None.

### Requirement: Rules: Palisade reddens a clue that is already impossible

**Reason**: The live errors are the rules' (`described-fill-game`, "A group
the walls close off is read as one region where the description says").

**Migration**: None.

### Requirement: Rules: Palisade checks mistakes against the unique solution

**Reason**: Check & Save reads the searched answer for every born game with
a search tier (`described-fill-game`).

**Migration**: None.

### Requirement: Generation: An Unreasonable Palisade board has one answer that the solver does not reach

**Reason**: The search tier is the engine's (`described-fill-game`, "A born
game's last tier may be the answer search's").

**Migration**: None.

### Requirement: Solver: Palisade counts a clue set's answers by a bounded search

**Reason**: The engine's search beneath the ladder (`described-fill-game`,
"The search beneath the ladder stops where a rule already breaks").

**Migration**: None.

### Requirement: Solver: Palisade's solver run says when a position is impossible

**Reason**: The rules' violations say it, for the search and the live
errors alike.

**Migration**: None.

### Requirement: Controls: Palisade takes its buttons, drag and cursor from the border grid

**Reason**: The input is the fill engine's on an answer on the edges: the
half-grid cursor, a press on the nearest edge, the drag along a line.

**Migration**: None.

### Requirement: Hint: The plan is every edge the deductions force from the player's walls and marks

**Reason**: The hint is the engine's walk of the ladder from the player's
marks, as on every born game.

**Migration**: None.

### Requirement: Hint: A hint sentence is advice that has not been applied

**Reason**: Each technique's words are its description's `says`, pinned in
the game's cases.

**Migration**: None.

### Requirement: Hint: A multi-edge firing says why its edges are forced together

**Reason**: Each technique's words are its description's `says`.

**Migration**: None.

### Requirement: Hint: Palisade's marks and its keep-track verdict are the border grid's

**Reason**: The marks are the engine's on an answer on the edges.

**Migration**: None.

### Requirement: Hint: Two Palisade clues side by side are walled apart where their region would be the wrong size

**Reason**: Stated in the description (`cluesVersusRegionSize`), checked
sound, its words pinned in the cases.

**Migration**: None.

### Requirement: Hint: A Palisade clue that is full, or needs every edge left, settles its edges

**Reason**: Stated in the description (`numberExhausted`).

**Migration**: None.

### Requirement: Hint: Palisade regions are all one size, in the hint as on the board

**Reason**: Stated in the description (`notTooBig`, `notTooSmall`).

**Migration**: None.

### Requirement: Hint: A Palisade wall does not stop at a corner

**Reason**: Stated in the description (`noDanglingEdges`).

**Migration**: None.

### Requirement: Hint: Two edges of a Palisade clue that border one region share a fate

**Reason**: Stated in the description (`equivalentEdges`).

**Migration**: None.

### Requirement: Hint: Palisade's solver is the ladder its description states, which its hint shares

**Reason**: Every born game's ladder is its description's.

**Migration**: None.

### Requirement: Hint: Two Palisade squares a region already joins have no wall between them

**Reason**: Stated in the description (`inside`).

**Migration**: None.
