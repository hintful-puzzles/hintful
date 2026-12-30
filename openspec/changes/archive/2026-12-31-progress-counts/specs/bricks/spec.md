## MODIFIED Requirements

### Requirement: Status bar: The Bricks status bar counts the numbers left

The status bar SHALL read `Clues left: {n}`, counting the shown numbers with a
neighbor still undecided or a count broken, and SHALL be empty once none is
left or the board is solved.

#### Scenario: A board as dealt, and solved

- **WHEN** upstream's 7×6 Easy board `2c1_3ab0c2_3fb2_2a5a3fb2a2a2` is
  opened, and then solved
- **THEN** the status bar reads "Clues left: 13", and then is empty

#### Scenario: Solved with a square left open

- **WHEN** a board is solved while a number still has an open square beside it
- **THEN** the status bar counts no clues left
