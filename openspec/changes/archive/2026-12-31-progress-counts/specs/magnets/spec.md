## ADDED Requirements

### Requirement: Status bar: Magnets counts the tiles left

The status bar SHALL read `Tiles left: {n}`, n being the tiles neither a
magnet nor neutral. A tile marked `?` is still counted. It SHALL say nothing
once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x6de:23322,213222,23232,212322,TTLRTBBLRBTLRTTBTTBBTBBLRBLRLR` is opened
- **THEN** the status bar reads "Tiles left: 15", then "Tiles left: 14" once
  the first is placed, and nothing of its own once the board is solved
