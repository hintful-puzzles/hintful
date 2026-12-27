## MODIFIED Requirements

### Requirement: A save's confirmation is announced with the check's result

A successful Check & save SHALL say what the check found in the words area under
the board, a live region, whenever a check ran: its verdict on the last move, or,
where it has none, "Saved." and that nothing wrong was found, claiming no mistakes
only where `findMistakes` ran, and that the position can still be finished only where a
search found that it can. Where no check ran, "Saved." SHALL be announced.

#### Scenario: A screen reader hears the check and the save

- **WHEN** Check & save saves a clean board on a game that implements
  mistake-checking
- **THEN** a screen reader is told the board had no mistakes and was saved, or
  what the check found of the last move

#### Scenario: A move with nothing to judge still gets words

- **WHEN** the player's last move added a pencil note, or turned a square of Net,
  then activates Check & save on a sound board
- **THEN** the words under the board say it was saved and nothing on it is wrong so
  far
