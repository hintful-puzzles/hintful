# Spec Delta

## ADDED Requirements

### Requirement: An icon is drawn from a stored position

Every cataloged game SHALL store the position its icon shows and the square of
the board the icon is cut from. One command SHALL draw both of a game's icon
files from them in the running app, for a named game or for every game.

#### Scenario: The collection is restyled

- **WHEN** a shared color changes and the command is run for every game
- **THEN** every icon file shows its stored position in the new color
- **AND** no position or square has changed

### Requirement: An icon that is out of date is refused

The test suite SHALL fail when a game draws its icon's position differently from
when the icon was made, or when a cataloged game stores no position. The failure
SHALL name the game and the command that mends it.

#### Scenario: A game's look changes and its icon does not

- **WHEN** a game's drawing of its stored position changes and its icon is not
  drawn again
- **THEN** the suite fails, naming the game and the command

### Requirement: The capture bar stores what an icon shows

The capture mode SHALL open on the game's stored position where it has one, let
the developer play on or deal again, and choose the square. Storing SHALL write
the position and the square that the icon command reads.

#### Scenario: A new game's icon

- **WHEN** a developer plays a new game's board in the capture mode, chooses a
  square and stores it
- **THEN** the icon command draws that game's two files from it

## REMOVED Requirements

### Requirement: Adding a new puzzle's icons is a manual screenshot workflow

**Reason**: a picture taken by hand cannot be drawn again after a restyle.
**Migration**: "An icon is drawn from a stored position".

### Requirement: The capture bar re-rolls the board and captures both icons

**Reason**: the page stores a position, and the command makes the pictures.
**Migration**: "The capture bar stores what an icon shows".
