## ADDED Requirements

### Requirement: The status bar counts what is left where the board does not show it

A fill game whose player places a known set of pieces SHALL say how many are
left, by the game's name for them (`play.toPlace`). Any other SHALL count as
`Clues left` its clues not yet met, of the kinds at a square, a point or a
line's end whose meaning says outright what the number counts. The engine SHALL
say neither on a solved board, and a count SHALL NOT say whether a piece is
right.

#### Scenario: A piece put in the wrong place

- **WHEN** a Dominosa player places a domino where the answer has none
- **THEN** the count of dominoes left goes down by one all the same

#### Scenario: A clue among the squares it is about

- **WHEN** a game's only clues are at cages, corners or edges, as Keen's,
  Mathrax's and Unequal's are
- **THEN** it counts nothing, since the squares left empty show it

### Requirement: A board a player may leave open says what is left, or why not

The compiler SHALL refuse a fill game whose answer check reads an open square as
a value (`play.blank`), where the status bar would count nothing and the
description does not say why (`play.uncounted`), but for one that is probed. It
SHALL refuse a reason given where the status bar counts.

#### Scenario: A new game with neither

- **WHEN** a description states `blank`, no `toPlace` and no clue that is counted
- **THEN** it does not compile, and the refusal names both ways out
