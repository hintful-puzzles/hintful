## ADDED Requirements

### Requirement: A mark a move carries off is not shown where it was

While a move animates, the app SHALL NOT repaint or flash a hint reference's
marks, or draw a line to them, where they were measured at rest, if the game
draws them elsewhere during the move or not at all. Those the game does draw
in a hint ink SHALL be in the color of their words. Every other mark SHALL
keep its repaint, and the words SHALL keep their colors. Which marks these are
SHALL be read from what the game draws, and no game SHALL declare them.

#### Scenario: A hinted slide in Sixteen

- **WHEN** a hint rings a tile and the square it goes to, and is applied
- **THEN** one ring goes with the tile, in the color of its words
- **AND** the square's ring stays where it is, in the color of its own words

#### Scenario: A hinted move of Untangle

- **WHEN** a hint rings a point and, as a later reference, its new spot, and
  is applied
- **THEN** each ring and what is drawn inside it, its end of the move's line
  too, stays the color of its own words as the point moves

#### Scenario: A mark the game takes down

- **WHEN** a game draws a step's marks at rest and not during its move
- **THEN** none of them shows until the move lands

#### Scenario: A reference pressed during the move

- **WHEN** the player presses the words for a ring that rides its tile while
  the tile slides
- **THEN** no flash or line shows where the tile was
