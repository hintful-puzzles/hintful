# described-fill-game Specification Delta

## ADDED Requirements

### Requirement: A fill board may be a board of cards

A description SHALL be able to state `play.cards` on an answer of two values a
cell: each cell a letter, and each clue of a kind at the board a card showing a
value of some letters, at least one of them right. The engine SHALL own the
guesses, the cards the player makes, the drawing, the input and the hint's line,
and the description SHALL state the cards' meaning, what the two values are
called and the hint's words.

#### Scenario: A key of another board beside it
- **WHEN** a description states `play.cards` with an answer of three values, or
  a deal that samples no `cards`
- **THEN** the compiler refuses it and says which

### Requirement: A mode may answer for a board its ladder does not finish

A mode SHALL be able to give a board's answers, up to two. Solve, the mistake
check and the check of a pasted game ID SHALL then go by them, and the ladder
SHALL not be asked to finish the board.

#### Scenario: A pasted board of cards with two answers
- **WHEN** a game ID gives cards that leave two answers
- **THEN** it is refused as one with no single answer
