## ADDED Requirements

### Requirement: A raised tile painted again is the tile first painted

`drawRaisedTile` SHALL paint all of `body` opaque before its triangles, and
nothing outside `body`, so that a repaint does not blend onto the last one.

#### Scenario: A tile painted twice

- **WHEN** a tile is painted over itself
- **THEN** no pixel of the canvas differs, in its body or beside it
