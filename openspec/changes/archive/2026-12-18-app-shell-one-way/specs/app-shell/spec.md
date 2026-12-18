## ADDED Requirements

### Requirement: The board has an accessible name

The board SHALL be exposed to assistive technology as an image named for
the game, and described by the puzzle's status line.

#### Scenario: A screen reader reaches the board

- **WHEN** a screen reader moves to the board of a Net game
- **THEN** it announces the board as Net's, followed by the status line's
  text
