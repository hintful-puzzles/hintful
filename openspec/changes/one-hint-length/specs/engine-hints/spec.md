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
