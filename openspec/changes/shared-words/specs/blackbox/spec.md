## MODIFIED Requirements

### Requirement: Status bar: Black Box's status bar counts the balls marked and says when to check

The status bar SHALL read "Balls marked: N / M", or "N / min-max" for a board
with a range, followed by "Press the button to check." while the
button shows, or "Wrong! Guess again." after a check that failed, and by
"Errors: N" once a check has failed.

#### Scenario: Guessing up to the count and past it

- **WHEN** one ball, then three, are marked on a 5×5 board of three balls
- **THEN** the bar reads "Balls marked: 1 / 3", then "Balls marked: 3 / 3" and
  "Press the button to check." after it
