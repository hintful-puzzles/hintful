## MODIFIED Requirements

### Requirement: A hatch lies over the square's ground and under what it holds

A hatch SHALL be drawn after its square's ground and before what the square
holds: a piece, a number, a clue, pencil marks. The ground is the background,
a tile's face, and any faint mark of the surface, the clear square's cross for
one. Its bands are translucent and cover half the square, so the content is
drawn whole over them. It is the one hint mark that lies under content.
What a square holds SHALL stay legible over the bands in both color schemes.

#### Scenario: The game's drawing and the overlay draw the same bands

- **WHEN** a hatch is drawn by `GameDrawing.drawHatch` and by
  `OverlaySidecar.drawHatch` over the same square
- **THEN** the bands are the same

#### Scenario: A symbol keeps its contrast under the bands

- **WHEN** a symbol is drawn over bands of any stripes color, in either
  scheme
- **THEN** it keeps at least 0.72 of its contrast with the ground, or at
  least 4.5:1

#### Scenario: A hatched square that holds a piece

- **WHEN** the line a step names runs through a square holding a piece
- **THEN** the piece is drawn whole, in its own color, over the bands, and the
  bands show on the square's surface round it

#### Scenario: A hatched clear square

- **WHEN** the line runs through a square drawn as the clear square
- **THEN** the bands are drawn over its surface and its faint cross

#### Scenario: A hatched tile

- **WHEN** the line runs through a square that holds a tile or half a domino
- **THEN** the bands are drawn over the tile's face, in whatever color the
  face is, and under the symbol or the wire drawn on it

#### Scenario: A hatched square of notes in the dark scheme

- **WHEN** the line runs through an open square of a fill game that keeps
  notes, in the dark scheme, under any stripes color
- **THEN** its notes keep the contrast the bound states against the striped
  ground
