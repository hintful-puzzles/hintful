# kakuro Specification

## Purpose
Kakuro, the crossword of sums: digits in runs between walls, each run adding up
to its number with no digit twice. Born from its description: its rules, deal,
controls and hint.

## Requirements

### Requirement: Rules: Each run adds up to its number in different digits

Each square that is not a wall SHALL hold a digit from 1 to 9. A run is the squares
in a row between walls, across or down; its digits SHALL add up to the number in the
wall before it, and no digit SHALL be in one run twice. Every such square SHALL be in
a run of at least two each way.

#### Scenario: A digit twice in a run

- **WHEN** the player writes one digit in two squares of a run
- **THEN** both are shown as an error, and the board is not solved

### Requirement: Params: The params are the grid and a tier

The params SHALL be the grid and the tier, with no departure from the codec
grammar. The size SHALL count the walls of the first row and column, and each side
SHALL be from 4 to 15.

#### Scenario: A size alone

- **WHEN** `6` is read
- **THEN** it is a 6x6 board at Easy, five squares each way past its first walls

### Requirement: Description: An ID is the walls and the numbers of the runs

The desc SHALL be the walls as spans, then the numbers of the runs across and of
those down, each on its wall as run-length numbers after a comma. A number that no
run has room for on its wall SHALL be refused by the rules, as any clue is.

#### Scenario: An ID read back

- **WHEN** a board's ID is opened
- **THEN** its walls and the two numbers of each wall are those of the board

### Requirement: Generation: Every board has one answer, which its tier's techniques find

The deal SHALL lay the walls first, the same after a half turn past the first row and
column, no run longer than six squares, and give every run its number. No board SHALL
need a search or a guess.

#### Scenario: A Normal board

- **WHEN** a board is dealt at Normal
- **THEN** Easy's techniques leave it unfinished, and Normal's finish it

### Requirement: Controls: Kakuro's controls are its description's

The controls SHALL be those `play` declares, with no departure from the engine's
board of typed numbers with notes. A placed digit SHALL count as ruled out in the
other squares of its two runs, for the fill of marks and for the preference that
tidies them, and in no square past a wall.

#### Scenario: Two runs in one row

- **WHEN** a digit is placed with that preference on, in a row a wall divides
- **THEN** the digit leaves the marks of its own run, and stays in those past the wall

### Requirement: Hint: Easy reads which digits make a number, Normal which way round

An Easy board's steps SHALL say what a placed digit rules out of its runs, that a
square has one digit left, or which digits are in no set of different digits that
makes what the run still needs. A Normal board's own steps SHALL say that no way to
fill the run from its squares' marks puts a digit in the ringed square.

#### Scenario: Two squares that make 4

- **WHEN** a run of two open squares needs 4
- **THEN** a step crosses out every digit but 1 and 3 in both

### Requirement: Status bar: Kakuro counts the runs left

The status bar SHALL read `Clues left: {n}`, n being the runs' numbers not yet met. It
SHALL say nothing once none is left or the board is solved.

#### Scenario: A solved board

- **WHEN** the board is solved
- **THEN** the status bar says nothing of its own

### Requirement: Look: A wall holds the numbers of the runs that start at it

A wall SHALL show the number of the run to its right in its upper right and that of
the run below it in its lower left, either side of a line from corner to corner, and
a wall that starts no run SHALL be blank.

#### Scenario: A wall that starts two runs

- **WHEN** a wall has a run to its right and one below it
- **THEN** both numbers are shown in it, the run's to the right above
