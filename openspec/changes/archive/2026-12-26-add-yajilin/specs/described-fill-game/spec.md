## ADDED Requirements

### Requirement: A clue may be a number and an arrow

A clue kind at cells MAY say each of its clues is a number and an arrow (`arrowed`):
its value four times the number, plus the arrow's direction less one, numbered as
`step` numbers it. It SHALL be drawn on its square as the two, and drawn done once
every square its arrow points at is known and as many hold none as its number.

#### Scenario: A clue in the middle

- **WHEN** the `skirting` fixture's 5x5 board `lR1l` is read
- **THEN** its middle square holds a 1 whose arrow points right

### Requirement: An arrowed clue is written as its arrow and its number

An `arrowed` clue SHALL be written in the ID as `U`, `D`, `L` or `R` and its number, and
printed as its number and `^`, `v`, `<` or `>`. Reading an ID SHALL refuse an arrow that
points off the board.

#### Scenario: An arrow at the rim

- **WHEN** an ID's first clue is `U1` at the top left square
- **THEN** the ID is refused

### Requirement: Clues may be dealt in the squares a loop leaves out

A deal's `sample.loop` MAY say about what share of the squares its loop leaves out and
which arrowed clue kind lies in them (`gaps`). Each such square SHALL then be dealt a
clue or none, each clue true of the answer beside the others, so that the ladder
finishes the board at its tier and not at the tier below. A loop the ladder does not
draw once it is told every gap SHALL be dealt no clues.

#### Scenario: The skirting fixture's deal

- **WHEN** a board of the `skirting` fixture is dealt
- **THEN** its ladder finds one loop, and each clue counts the squares its arrow points
  at that the loop leaves out and that hold no clue

### Requirement: Squares may be marked beside lines drawn square to square

A board MAY both mark its squares (`play.squares`) and draw its lines from square to
square (`play.trace`). A left drag SHALL then draw from any square, and a left click
anywhere in a square go round its marks: none, then a line, then clear. No square a line
runs to SHALL be marked to hold none, and no square with an arrow marked at all.

#### Scenario: A drag from an empty square

- **WHEN** the player drags from an unmarked square to the one beside it
- **THEN** a line is drawn across their edge and neither square is marked

#### Scenario: A click at a square's side

- **WHEN** the player left-clicks an unmarked square close to an edge
- **THEN** the square is marked to hold none, and the edge is unchanged

### Requirement: The right button and Space mark squares beside drawn lines

Where squares are marked beside drawn lines, a right click near a square's middle SHALL
go round its marks the other way, and one elsewhere cross the nearest edge. A right drag
SHALL do to each square it passes that held what its first did what a right click does to
that first one, and cross no edge; a square a line runs to it SHALL pass by. Space with no line begun SHALL be the left click on the
cursor's square, and with Shift the right one.

#### Scenario: A right drag from a square's middle

- **WHEN** the player drags with the right button from an empty square over two more
- **THEN** all three are marked as on a line, and no edge is crossed

### Requirement: A square marked to hold no line may be a shaded one

`play.squares` MAY say a square marked to hold none is drawn shaded (`paint: shade`), as
the shading games draw one, with a square on a line drawn as their clear one. A shaded
square whose every edge a broken rule names SHALL be drawn in the mistake's color, Solve
SHALL shade each square its lines leave out that holds no arrow, and the text copy SHALL
show each shaded square. The board SHALL be solved by its lines, with or without that
shading.

#### Scenario: A loop drawn with nothing shaded

- **WHEN** the player draws the answer's loop on the `skirting` fixture and shades
  nothing
- **THEN** the board is solved
