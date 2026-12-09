## ADDED Requirements

### Requirement: Ball Sort is played from its description alone

Ball Sort SHALL be played from its description (`described-position`): its
directory holds the description, its plants and its cases, and the position
engine plays the pour, the deal, the hint and the drawing. A pour SHALL be
made by a carry (`play.gestures`) whose target is a tube, and the board SHALL
never be turned on its side, since its width is its tubes and its height what
a tube holds.

#### Scenario: A wide board is dealt as it is

- **WHEN** the default board, nine tubes of four, is dealt in a window taller
  than wide
- **THEN** it is dealt with its nine tubes across, and loads

### Requirement: The menu names a board by its words

Ball Sort's board menu SHALL offer the same boards as before and say each by
its colors, then its balls per tube where that is not four, then its empty
tubes where they are not two.

#### Scenario: A preset's title

- **WHEN** the Type menu is opened
- **THEN** `10 colors, 5 balls per tube` and `5 colors, empty tubes: 1` are
  offered, and the default board is seven colors
