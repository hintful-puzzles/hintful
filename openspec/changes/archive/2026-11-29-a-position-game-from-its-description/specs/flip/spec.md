## MODIFIED Requirements

### Requirement: Rules: A press flips the square and its matrix-defined neighbors

Flip SHALL be played from its description alone (`described-position`).
Pressing a square SHALL toggle every square in its row of the matrix, which
holds the square itself on every board the generator deals.

#### Scenario: A press

- **WHEN** the player presses a square
- **THEN** every square in the pressed square's matrix row is flipped, and no
  other

### Requirement: Params: A Flip params string is its declared codec's, and one with no ruleset letter is Crosses

Flip's params, a width, a height and a ruleset, and their encoding SHALL be
those its description's `sizes` and `settings` give (`engine-params`, "A game
declares its params encoding once, and both codec halves are derived"), with
no departure from the codec grammar. A string with no ruleset letter SHALL
decode as Crosses.

#### Scenario: The lenient forms decode

- **WHEN** `"5"`, `"5x4"` and `"5x5r"` are decoded
- **THEN** they give 5×5 Crosses, 5×4 Crosses and 5×5 Random

### Requirement: Controls: Flip's press is its declared verb, and a square that flips nothing takes none

Flip SHALL take its press, its cursor and its select keys from the one
gesture its description states (`described-position`, "A born planning game's
gesture gives its move's binders"). A press on a square whose row of the
matrix is empty SHALL make no move, by the pointer or by the select keys, so
it adds nothing to the move count and nothing to undo. Only a description
typed by hand has such a square: a dealt board's every square flips itself.

#### Scenario: A hand-typed matrix with an empty row

- **WHEN** a description whose matrix gives the top-left square no square to
  flip is opened, and the player presses Enter twice, once to show the cursor
  there and once to press the square
- **THEN** the status bar still reads `Moves: 0` and there is nothing to undo

### Requirement: Hint: A press the order does not decide is offered as one of the fewest

Where every square a press before the plan's last flips is also flipped by a
later square, the step SHALL offer the press as one of the fewest presses that
light the board the step is shown on, saying how many that is, and SHALL say
there is only one way to light the board when no other set of presses does.
A square whose row of the matrix is empty is no press, so it SHALL NOT make
one answer two.

#### Scenario: A press the order does not decide

- **WHEN** every square the hint's next press flips is also flipped by a later
  square, and the press is not the plan's last
- **THEN** the step outlines and stripes nothing, says how many presses the
  board takes and no fewer, and offers the ringed square as one of them
- **AND** it says there is only one way to light the board exactly when the
  board has one answer
