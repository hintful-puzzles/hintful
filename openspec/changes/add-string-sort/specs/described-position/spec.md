## ADDED Requirements

### Requirement: Tubes may hang as strings tied to colors

A board drawn as `tubes` MAY say its tubes hang (`hangs`), by a definition of a color
and a cell that says which color each string is tied to. Its beads SHALL fill a string
from its first row, and the ID SHALL write each string from there. A string SHALL show
the color it is tied to, with that color's symbol, while the board has a bead of it,
and be tied to a plain square otherwise.

#### Scenario: A board of two colors and a free string

- **WHEN** the `hanging` fixture's `2h3e1:aab,bba,` is drawn
- **THEN** the first string holds a, a, b from the top and is tied to the first color,
  the second to the second, and the third to a plain square

### Requirement: A string's run is a bead and all below it

On strings a `carry` SHALL pick up the bead pressed with every bead below it, whatever
their colors and whether or not it can go anywhere. A press past the last bead SHALL
be one on the last bead, and a tap on any bead of the run picked up SHALL put it back.
With nothing picked up the keyboard's cursor SHALL be on a bead, up and down going
along the string and past its ends to the row of strings beyond.

#### Scenario: A run of two colors

- **WHEN** on `2h3e1:aab,bba,` the second bead of the second string is dragged to the
  third string
- **THEN** that bead and the one below it, of another color, hang on the third string

#### Scenario: A bead with nowhere to go

- **WHEN** a bead is pressed that no legal move takes
- **THEN** it is picked up with every bead below it, and goes back where it is let go

### Requirement: A string that loses its beads shows them go

A move that fills a string with one color and empties it SHALL show the run arrive and
then the string's beads shrink away, and its undo SHALL show the same played back.

#### Scenario: The last bead of a color

- **WHEN** a move finishes a string on the `hanging` fixture
- **THEN** its beads are drawn smaller and smaller after the run lands, and the string
  is then tied to a plain square

### Requirement: The planner mends searches by what is astray

The planner `mends` SHALL find a line of the fewest moves by the count of cells a
definition of the description holds of, which no move lowers by more than one, and
SHALL throw where a compiled move does. It SHALL prove a board lost where its search
ends without a finish, and settle nothing past its `budget` of positions. It SHALL
judge the position's other moves by the same search within `rivals` positions. A deal
of tubes in a game it plans SHALL be kept only where it finds a line.

#### Scenario: A shortest line

- **WHEN** the planner is asked for a line on a small board of the `hanging` fixture
- **THEN** the line has as many moves as the least that a list of every position finds,
  and where that list has no finish the board is proved lost
