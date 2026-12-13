## ADDED Requirements

### Requirement: A born game's line is drawn square to square

Where a fill game's answer is a line on the edges between squares' centers,
a drag from a square through its neighbors SHALL draw the line along the
way and SHALL take back what it retraces, the keyboard SHALL draw the same
path, and a press near an edge SHALL still set that edge alone. Each flip
of `line-games-from-their-descriptions` refines this with what its game
adds.

#### Scenario: A drag draws a line through three squares

- **WHEN** a drag starts in a square and passes through two more, each a
  neighbor of the last
- **THEN** the two edges between them hold the line, in one move that one
  undo takes back

### Requirement: A born game reads what its drawn lines settle

Where a born game's lines are drawn and a square takes at most so many, an
open edge at a square holding them SHALL read as no line to the live errors,
the deal, the search and the hint, and no hint step SHALL ask the player to
cross it out. Where the answer is one closed loop, every open edge SHALL so
read once the lines close a loop.

#### Scenario: A loop closed short of a number

- **WHEN** the player's lines close a loop that leaves a numbered square off
  it
- **THEN** the number shows as broken, with no cross drawn by the player

#### Scenario: A step over a full square

- **WHEN** a hint step's lines give a square all the lines it takes
- **THEN** the step asks for no cross on that square's other edges

### Requirement: A born game's answer may be one loop sampled at random

A born game whose answer is one loop on a grid's edges SHALL be able to
sample it at random, and SHALL be able to lean the growth toward the squares
where a named clue would hold.

#### Scenario: A sampled loop

- **WHEN** a board is dealt from a loop sample
- **THEN** its answer is one closed loop through the squares, and every other
  edge holds no line
