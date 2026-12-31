## ADDED Requirements

### Requirement: First cells may be laid as the walls of crossing runs

First cells `crossed` SHALL be laid on the whole first row and column, and among
the other squares until about the share asked are laid, keeping the symmetry
asked, so that the squares left open are joined and each is in a run of at least
two and at most the longest asked, both across and down. A layout as full as it
gets SHALL be taken short of the share.

#### Scenario: Every open square is in two runs

- **WHEN** walls are laid on a 10x10 board with runs of at most five
- **THEN** each open square's run across and its run down hold two to five squares

### Requirement: An answer built may be redrawn a value at a time to its tier

A built sample that is `redrawn` SHALL be mended: a square the ladder leaves
open takes another value the rules allow, until the ladder finishes the board
at the asked tier and not at the tier below. The compiler SHALL refuse it on an
answer not on cells, and beside a hide or a partition.

#### Scenario: A board of the upper tier

- **WHEN** a 6x6 board of the `footing` fixture is dealt at the second of its
  two tiers
- **THEN** that tier's ladder finishes it with the answer dealt, and the first
  tier's stops short

### Requirement: Two numbers of runs may be drawn in one wall

A board of numbers with walls MAY name two clue kinds as the numbers of the runs
after a wall (`play.heads`), the across one drawn at the wall's upper right and the
down one at its lower left. Each SHALL be faint once every square of its run holds
a value and red where it is broken. The compiler SHALL refuse them where a kind is no
plain number on its cell, where one kind is named both ways, or on a board without
walls.

#### Scenario: A run filled

- **WHEN** the last open square of a run is filled and its digits make its number
- **THEN** that number turns faint, and the other in its wall stays as it was

### Requirement: The keyboard's cursor is seen on a wall

On a board whose selected square is shown by its wash, a selection on a wall, which
takes no wash, SHALL be shown by the cursor's corners.

#### Scenario: Onto a wall

- **WHEN** an arrow key moves the selection onto a wall
- **THEN** the wall shows the cursor's corners
