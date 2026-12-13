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
