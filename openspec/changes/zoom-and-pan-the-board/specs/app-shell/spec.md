## MODIFIED Requirements

### Requirement: Each of a hint's references has a color of its own

While a hint shows, each reference in its words SHALL take a color of its own
from a family of colors for its role, and its marks on the board and its words
SHALL be drawn in that color. References that name the same marks SHALL share
one. Which marks a reference names SHALL decide its color, and not which of
them show, so that it is the same at any zoom and pan.

#### Scenario: Two outlined clues

- **WHEN** a hint names two outlined clues and a ringed square
- **THEN** each clue's outline and words take a different color from the
  outline family, and the ring and its words one from the ring family

#### Scenario: A hint's marks are panned out of sight

- **WHEN** the player zooms and pans a board until none of a hint's marks show
- **THEN** each reference's words keep the color they had on the fitted board
