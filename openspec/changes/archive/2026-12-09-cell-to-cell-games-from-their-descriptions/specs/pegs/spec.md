## ADDED Requirements

### Requirement: Pegs is played from its description alone

Pegs SHALL be played from its description (`described-position`): its
directory holds the description, its plants and its cases, and the position
engine plays the jump, the deal, the hint and the drawing. A jump SHALL be
made by a carry (`play.gestures`), and the keyboard's cursor SHALL start on,
and stay on, the squares the board has.

#### Scenario: The cursor keeps to the board

- **WHEN** a Cross board is dealt and the player presses an arrow key toward
  a corner the board does not have
- **THEN** the cursor is shown on the first square the board has, and stays
  there

### Requirement: A board with no jump to make is refused

A described board with no hole and more than one peg, or with no peg, SHALL be
refused as having no solution, as one with a peg cut off for good is.

#### Scenario: No hole

- **WHEN** the ID `2x1cross:PP` is opened
- **THEN** it is refused with no solution

### Requirement: The menu and the copied text are the engine's

Pegs' board menu SHALL group the boards by type, each titled by its type and
size, and its copied text SHALL be the value of each square a character, `2`
for a square the board lacks.

#### Scenario: A preset's title

- **WHEN** the Type menu is opened
- **THEN** the Cross boards are offered under Cross, as `Cross: 7x7`
