## ADDED Requirements

### Requirement: Status bar: Wordtrail counts the words left

The status bar SHALL read `Words left: {n}`, n being the words not yet drawn.
A word is drawn once lines run along its letters in order and no line runs on
from it, whether or not it is one of the answer's. It SHALL say nothing once
none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x5n4dn:3445,eak1tw2ge1per2ow2dlig1` is opened
- **THEN** the status bar reads "Words left: 4", then "Words left: 3" once
  the first is placed, and nothing of its own once the board is solved
