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
of twelve.

#### Scenario: One shape finished twice

- **WHEN** two regions of one shape are finished
- **THEN** both wear that shape's color

### Requirement: A board of shapes is played with the shapes

Such a board's on-screen keys SHALL be the twelve shapes, each a picture of the way it
now lies in its color beside its letter, and Borders. One key SHALL be picked, Borders
at first. A shape's key or its letter SHALL pick it, and again turn it, through every
way it can lie.

#### Scenario: Turned through every way

- **WHEN** the L's key is pressed nine times
- **THEN** it is picked, and lies as it did at first

### Requirement: A picked shape is put back

Borders, B or Escape SHALL put a picked shape back, and so SHALL solving the board. While a shape is picked the squares given its letter SHALL be lit, and with none picked
the board SHALL take presses as any board of borders. Playing a hint's step SHALL leave
the picked shape picked.

#### Scenario: A hint played with a shape in hand

- **WHEN** the L is picked and a hint's step is played
- **THEN** the step's walls are drawn, and the L is still picked

### Requirement: A picked shape's letter is penciled on squares

With a shape picked, a left press or drag SHALL pencil its letter on the squares it passes
that have no given letter and are in no closed region of five, or rub it out where the
first had it. Enter SHALL do as a tap at the cursor, which then moves by squares. A
penciled letter SHALL be judged by Check & Save against the shape of its square's region,
and read by no rule and no hint.

#### Scenario: A letter in another shape's region

- **WHEN** L is penciled on a square whose region in the answer is a Y
- **THEN** Check & Save finds that letter wrong

### Requirement: A picked shape is laid whole, and taken up whole

With a shape picked, the right button SHALL hold it over the squares nearest the pointer,
inside the grid, and its release lay it, as Space does at the cursor: walls round it, none
inside, no penciled letter on it, and every closed region of five it covers part of taken
down. Let go off the grid it SHALL change nothing. A tap on a closed region of five SHALL
take down its walls, but those another such region needs. Each SHALL be one step to undo.

#### Scenario: A shape dragged from off the grid

- **WHEN** the I is picked, and the right button is pressed off the grid and let go over
  a square of it
- **THEN** the I is walled off there, and one undo takes it away

#### Scenario: A shape over another

- **WHEN** a shape is laid over part of a region of five squares
- **THEN** that region's other walls are gone

### Requirement: Five penciled squares close into a piece

Where the letters a press or drag leaves make five joined squares of one letter, given
or penciled, that are its shape and touch no sixth, they SHALL be walled off in the same
step, unless the player marked a side of them as no wall.

#### Scenario: A given letter among the five

- **WHEN** the player pencils F on four squares that with a given F make the F
- **THEN** the five are walled off and hold no penciled letter

#### Scenario: Five in another shape

- **WHEN** L is penciled on five squares in a row
- **THEN** no wall is drawn
