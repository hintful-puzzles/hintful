## ADDED Requirements

### Requirement: Each wording of a hint is read by someone who sees only what the player sees

Each wording a hint can speak SHALL be read on a board that speaks it, by a reader given the
board with the step's marks, the sentence and the game's help, and nothing of the technique
behind it. The reader SHALL be able to say what would go wrong if the move were not made, and
where on the board. A wording whose reader cannot, or had to guess, SHALL be said again. A
wording no board was found to speak SHALL be listed as such.

#### Scenario: A sentence that leaves the step to the player

- **WHEN** a reader is shown "This region's piece can't touch its own shape at the outlined
  squares, so it must take in this square" on its board, and cannot say what the piece would
  be without the square
- **THEN** the wording is said again, naming that piece and what it would touch
