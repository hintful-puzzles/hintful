## MODIFIED Requirements

### Requirement: A puzzle page reopens on the board it was last showing

Opening a puzzle SHALL show the board that puzzle last dealt, and not a new
one, whenever nothing more specific applies. The order of preference SHALL be:
a game ID supplied in the URL, then the most recent autosave, then the last
board this puzzle dealt, then a new game. The autosave SHALL hold what
a save holds as of the page being hidden or unloaded, once the board has a move
on it.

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

#### Scenario: A reload made at once after a move

- **WHEN** a move is made and the page is reloaded or closed before the
  autosave's delay has passed
- **THEN** the board reopens with that move made

#### Scenario: An edit that is not a move is kept

- **WHEN** a Guess board has a guess submitted and a second row half composed,
  and the page is reloaded
- **THEN** the half-composed row is there


## ADDED Requirements

### Requirement: A link to a type does not remove the game in progress

A board dealt for a type named in the URL SHALL NOT remove the autosave of the
game in progress.

#### Scenario: A link to a type leaves the game in progress

- **WHEN** a game is in progress, a link naming a board type is opened and left
  without a move, and the puzzle is opened again
- **THEN** the game in progress is restored

### Requirement: A preference cleared or changed outside the open puzzle reaches it

The open puzzle SHALL follow its stored preferences: one reset, restored from
a backup or changed in another tab SHALL take effect on the board on screen,
and an open preference form SHALL show the values then in force.

#### Scenario: Preferences are reset with a puzzle open

- **WHEN** the player has switched a preference off, and resets preferences
- **THEN** the open puzzle behaves by the default, and the form shows it

#### Scenario: A preference is changed in a second tab

- **WHEN** a preference of a puzzle open in two tabs is changed in one
- **THEN** the board in the other follows it
