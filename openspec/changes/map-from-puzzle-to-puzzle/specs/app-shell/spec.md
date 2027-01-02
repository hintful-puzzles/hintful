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
thing and offers to open the puzzle. Pressing it again SHALL open it. Each name
in that line SHALL press what it names. What is pressed SHALL still be pressed
when the player comes back from a puzzle.

#### Scenario: From one puzzle to another like it

- **WHEN** a player presses Kakuro, then "Numbers that add up", then Calcudoku
- **THEN** each press lights what it names and what goes with it, and nothing is
  opened until Calcudoku is pressed again or **Open** is

#### Scenario: A new tab

- **WHEN** a player presses a puzzle with Ctrl or Command held
- **THEN** the puzzle opens in a new tab, and nothing on the map changes
