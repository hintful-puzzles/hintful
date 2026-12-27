## ADDED Requirements

### Requirement: A hint's sentence is at most three rows on a phone

Every hint step's narration SHALL be at most 150 characters, which is three rows on a
phone 360 pixels wide. The check SHALL
cover every hinting game at every tier and on every preset, since a mode a
preset selects can speak sentences no tier reaches, and SHALL walk each board's
plans into the middle of the game and not read only the opening plan, because the
sentences that need room are spoken once more of the board is decided. That much SHALL run on every commit.

#### Scenario: A long sentence fails

- **WHEN** a hint step's narration is longer than 150 characters
- **THEN** the check fails, naming the sentence, its rung and its length
- **AND** it does so on the per-commit path, not only on push

## MODIFIED Requirements

### Requirement: Two squares of one name are told apart by where they sit

Where one sentence names two or more squares by the same words, each SHALL be
named with its position among them, through `apartByPosition`: upper and
lower, left and right where they are level, its corner where they stand in two
rows and two columns, top, middle and bottom or left to right for three or
four, and an order from the top or the left for more. A square whose name no other in the sentence shares
SHALL keep it bare.

#### Scenario: Two numbers of one value in one row

- **WHEN** a step reasons from two 7s in the same row and a 4
- **THEN** its words name "the left 7", "the right 7" and the 4 by its value
  alone

#### Scenario: Three numbers of one value down the board

- **WHEN** a step reasons from three 2s, no two of them level
- **THEN** its words name "the top 2", "the middle 2" and "the bottom 2"

## REMOVED Requirements

### Requirement: Hint narration SHALL be short enough to read at a glance

**Reason**: Said anew, with nothing let past the limit.

**Migration**: "A hint's sentence is at most three rows on a phone".

### Requirement: A long sentence is excused only by a ledger listing of its rung

**Reason**: No sentence is excused.

**Migration**: Say it in 150 characters.

### Requirement: The narration ledger is asserted both ways, per listing

**Reason**: There is no ledger.

**Migration**: None.
