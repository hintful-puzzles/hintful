## ADDED Requirements

### Requirement: No wall stands inside one region, and the marks hold that from the start

Where a fill game's description says when a group of squares is one region
(`oneRegion`), the ladder's marks SHALL read as no wall every open edge inside
such a group, and every open edge between squares that ruled-out edges already
join. They SHALL hold it before any technique is asked and after each fact. An
edge the board draws a wall on SHALL keep it.

#### Scenario: A walled-off region of full size

- **WHEN** walls close off a region that is complete, its edges inside unmarked
- **THEN** no hint step is about an edge inside it

#### Scenario: Three squares joined round a corner

- **WHEN** three of the four edges round a corner are ruled out
- **THEN** the fourth is no wall, and no technique concludes it

## MODIFIED Requirements

### Requirement: A square under a clue's middle is the clue's from the start

Where a square's mark is an arrow aimed at a clue at a center, every square the
clue sits on SHALL be read as the clue's by the ladder and the hint from the
deal on. A square the clue sits in the middle of has nothing to aim at, and
draws no arrow.

#### Scenario: A dot in a square's middle

- **WHEN** a board is dealt with a dot in the middle of a square
- **THEN** no hint step gives that square to the dot

#### Scenario: A dot at a corner

- **WHEN** a board is dealt with a dot at the corner of four squares
- **THEN** no hint step gives those squares to the dot, and a step that
  reasons from them needs no arrow drawn in them
