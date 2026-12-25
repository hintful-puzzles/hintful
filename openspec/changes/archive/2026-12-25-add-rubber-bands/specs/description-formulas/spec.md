## ADDED Requirements

### Requirement: Lines laid across pegs are read as a graph

On a board of lines laid across pegs (`space.tiling: lines`), a cell SHALL be a
line, an edge SHALL join each two lines that share a peg, and a face SHALL be a
peg. `above(c)` SHALL be the lines that cross over line `c`, and `left(c)` and
`right(c)` those wholly on one side of it, an end on the line counting with the
other end. A tiling's angles SHALL be refused on such a board.

#### Scenario: A line that crosses

- **WHEN** lines `c` and `d` cross, or `d` runs on along `c`
- **THEN** `d` is in neither `left(c)` nor `right(c)`

### Requirement: The lines above a band

On a board of lines, `upward(c, E)` SHALL be every line over `c` or over a line
`E` joins to it, the lines `E` joins to those, every line over one of them, and so
on up.

#### Scenario: Two bands each over the other

- **WHEN** `E` joins the lines of each band, a line of the first lies over the
  second and a line of the second lies over the first
- **THEN** each line of both is in its own `upward(c, E)`
