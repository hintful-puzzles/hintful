# puzzle-icons Specification

## Purpose
The per-puzzle thumbnail icons the catalog shows: committed PNGs in both color
schemes, drawn by one command from a position each game stores, and held to how
the game is drawn now.

## Requirements

### Requirement: Per-puzzle thumbnail icons are committed PNGs

The repository SHALL hold four committed PNG files for every cataloged puzzle
in `src/assets/icons/`, tracked in git and written by no build:
`<puzzleId>-64d8.png`, which is 64×64, and `<puzzleId>-128d8.png`, which is
128×128, in the light scheme's colors, and `<puzzleId>-dark-64d8.png` and
`<puzzleId>-dark-128d8.png`, the same pictures in the dark scheme's.

#### Scenario: A cataloged puzzle lacks an icon

- **WHEN** a puzzle is in the catalog and one of its four files is absent from
  `src/assets/icons/`
- **THEN** the test suite fails
- **AND** the failure names the missing file's path

### Requirement: The d8 suffix stays in the icon filenames

Both filenames SHALL keep the `-d8` suffix, for path stability. The suffix
SHALL NOT bar a PNG24: a new icon that is a PNG24 SHALL carry the same suffix
as any other.

#### Scenario: A new icon is a PNG24

- **WHEN** a contributor captures a new puzzle's icons and they are PNG24
- **THEN** the files are still named `<puzzleId>-64d8.png` and
  `<puzzleId>-128d8.png`

### Requirement: Nothing under src/assets is generated

`src/assets/` SHALL hold committed files only, with no generated tree beside
the icons. `.gitignore` SHALL NOT ignore `src/assets/icons/`, and SHALL carry
no rule for any directory under `src/`.

#### Scenario: Icons are not gitignored

- **WHEN** a contributor inspects `.gitignore`
- **THEN** `src/assets/icons/` is not ignored
- **AND** no directory under `src/` is ignored as generated output

### Requirement: An icon is drawn from a stored position

Every cataloged game SHALL store the position its icon shows and the square of
the board the icon is cut from. One command SHALL draw all four of a game's icon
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

### Requirement: A command stores the position an icon shows

The icon command SHALL store a new position for a game, from a game ID and a
number of the hint's steps taken on it or from a save the app wrote to a file,
with the square to show, and SHALL draw the game's icon from it.

#### Scenario: A new game's icon

- **WHEN** a developer gives the command a new game, a game ID, a number of
  steps and a square
- **THEN** the position and the square are stored, and the game's four icon
  files are drawn from them

### Requirement: The catalog shows the icon of the player's color scheme

The home-screen catalog SHALL show a puzzle's dark icon while the app is in the
dark scheme and its light icon while it is in the light one, whether the scheme
comes from the app's setting or from the system, and SHALL offer the 64×64 file
at 1× and the 128×128 file at 2×. It SHALL read no other icon file.

#### Scenario: The player changes the scheme

- **WHEN** the catalog is on screen and the app's scheme changes from light to
  dark
- **THEN** every card shows its dark icon, with no reload
