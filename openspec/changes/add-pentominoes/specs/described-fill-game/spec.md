## ADDED Requirements

### Requirement: A clue's values may be the letters of an alphabet

A clue kind MAY say its values are letters (`letters`): capitals from A, or an
alphabet it gives, 0 its first letter. Each value SHALL be drawn, printed, said by a
hint and written in the ID as its letter, by a segment that writes every cell or by a
run-letter stream of that kind alone. Reading an ID SHALL refuse a capital the
alphabet lacks.

#### Scenario: A stream of an alphabet

- **WHEN** the `shaping` fixture's `FaI` is read, its alphabet `FILNPTUVWXYZ`
- **THEN** its clues are 0 at the first square and 1 at the third

### Requirement: An answer of walls may be dealt as pentominoes

A deal's `sample.walls` MAY divide the board into `pentominoes`, no two of one shape,
turned or mirrored, side by side. The params SHALL then refuse, of a board to be
dealt, an area that is no multiple of five.

#### Scenario: The shaping fixture's deal

- **WHEN** a 10×6 board of the `shaping` fixture is dealt
- **THEN** it is in twelve regions, each a pentomino and none beside one of its shape

### Requirement: A board of shapes colors each finished region by its shape

A board whose `closed` groups are regions MAY name the clue kind of the pentominoes'
letters (`play.shapes`). A finished region SHALL then wear its shape's own color, one
of twelve, and a reference aid titled Shapes SHALL draw the twelve beside their
letters. A pick there SHALL light the squares with that letter, until a press on the
board or the solved board puts it out.

#### Scenario: A letter not on the board

- **WHEN** a shape whose letter no square holds is picked and nothing is lit
- **THEN** nothing changes
