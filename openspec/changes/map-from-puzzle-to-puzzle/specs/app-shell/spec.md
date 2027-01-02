## MODIFIED Requirements

### Requirement: The map shows what puzzles share

The map SHALL show, among a family's puzzles, each capability, and each trait of
the rules, that more than one card has and that has a player's word. Pressing one
SHALL name the puzzles that have it, in any country, and dim the rest; pressing
it again SHALL let go.

#### Scenario: Something shared across countries

- **WHEN** a player presses a pale cell whose puzzles are in two countries
- **THEN** the puzzles of both keep their color, and the line above the map
  names them

#### Scenario: Two puzzles that play alike in different families

- **WHEN** a player presses "Numbers that add up"
- **THEN** Kakuro and Calcudoku are both lit, each in its own country

## ADDED Requirements

### Requirement: A puzzle pressed on the map shows what it shares

Pressing a puzzle on the map SHALL choose it: what it shares keeps its color, in
any country, the rest is dimmed, and the line above the map names each shared
thing. Each name in that line SHALL press what it names. What is pressed SHALL
still be pressed when the player comes back from a puzzle.

#### Scenario: From one puzzle to another like it

- **WHEN** a player presses Kakuro, then "Numbers that add up", then Calcudoku
- **THEN** each press lights what it names and what goes with it, and nothing is
  opened until Calcudoku is pressed again

#### Scenario: A new tab

- **WHEN** a player presses a puzzle with Ctrl or Command held
- **THEN** the puzzle opens in a new tab, and nothing on the map changes

### Requirement: A puzzle pressed on the map becomes its Play button

The cell of a pressed puzzle SHALL say **Play**, or **Resume** where a game of it
is in progress, and pressing it SHALL open the puzzle; the line above the map
SHALL offer the same. Escape, a press on the map where nothing can be pressed,
and a control in that line SHALL let go of whatever is pressed.

#### Scenario: A player who only wants to play

- **WHEN** a player presses Kakuro on the map
- **THEN** its cell turns into a Play button with Kakuro's name on it, in its
  place, and pressing it opens Kakuro

#### Scenario: Letting go

- **WHEN** a player has pressed a puzzle and presses **Show all** or Escape
- **THEN** every puzzle has its color again

### Requirement: A puzzle on the map stands near what it shares

Within its country, a puzzle SHALL be placed to shorten the distance to what it
shares, whether that is in its own country or another.

#### Scenario: What it shares is next door

- **WHEN** most of what Kakuro shares is among the Latin squares
- **THEN** Kakuro stands on the Latin squares' side of its own country
