## MODIFIED Requirements

### Requirement: The meaning of a digit character stays with the game

What a digit character's value means SHALL stay with the game: the bound it
accepts and what an out-of-range value does (an error message, a sentinel, a
rejected desc) are written beside the call. A write into a typed array SHALL
name that array's own absent constant (`?? EMPTY`, `?? -1`) and SHALL NOT
inherit a codec's, and a write that is safe only because `validateDesc`
screened the character SHALL say so at the write.

#### Scenario: A run-length game reads a bounded clue

- **WHEN** Spokes' desc parser meets a hub's character
- **THEN** it reads `digitValue(c)` and applies its own bound of `8`,
  refusing a `9` as a number out of range

#### Scenario: A stray character cannot be stored without a decision

- **WHEN** Filling's `newState` writes a clue into its `Uint8Array`, whose
  absent value is `0`
- **THEN** the write names `EMPTY` for a character that is not a digit, and a
  non-digit can never be stored as `255`
