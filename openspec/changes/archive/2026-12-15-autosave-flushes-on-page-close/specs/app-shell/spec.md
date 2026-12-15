## MODIFIED Requirements

### Requirement: A puzzle page reopens on the board it was last showing

Opening a puzzle SHALL show the board that puzzle last dealt, and not a new
one, whenever nothing more specific applies. The order of preference SHALL be:
a game ID supplied in the URL, then the most recent autosave, then the last
board this puzzle dealt, then a new game. The autosave SHALL hold every move
made before the page was hidden, once the page has been hidden and not
unloaded, as an app sent to the background is.

#### Scenario: An untouched board survives a reload

- **WHEN** a puzzle is opened, no move is made, and the page is reloaded
- **THEN** the same board is shown, and no autosave record exists for that puzzle

#### Scenario: A started game still restores from its autosave

- **WHEN** a puzzle is opened, moves are made, and the page is reloaded
- **THEN** the board and the moves are restored from the autosave, not re-dealt
  from the recorded game ID

#### Scenario: A move made just before the app is closed

- **WHEN** a move is made and the page is hidden at once, and the app is
  then closed and reopened
- **THEN** the board reopens with that move made
