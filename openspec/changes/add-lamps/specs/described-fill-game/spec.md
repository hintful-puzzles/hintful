# described-fill-game Specification Delta

## ADDED Requirements

### Requirement: A fill board may be a board of lamps

A description SHALL be able to state `play.lamps` on an answer of two values a
cell: each cell a switch, and each clue of a kind at the board a lamp, lit by any
one of its wires. The engine SHALL own the notes the player makes, the drawing,
the input, the grade and the hint's line, and the description SHALL state the
lamps' meaning, what the two values are called and the hint's words.

#### Scenario: A key of another board beside it
- **WHEN** a description states `play.lamps` with an answer of three values, a
  deal that samples no `lamps`, or tiers other than the engine's
- **THEN** the compiler refuses it and says which

### Requirement: A mode may answer for and grade its boards

A mode SHALL be able to give a board's answers, up to two, and to say whether a
tier's deductions finish it. Solve, the mistake check and the check of a pasted
game ID SHALL then go by them, and the ladder SHALL not be asked.

#### Scenario: A pasted board of lamps with two answers
- **WHEN** a game ID gives lamps that leave two answers
- **THEN** it is refused as one with no single answer
