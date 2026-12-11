## MODIFIED Requirements

### Requirement: A hatch lies over the square's ground and under what it holds

A hatch SHALL be drawn after its square's ground (the background, a tile's
face, a faint surface mark such as the clear square's cross) and before what
the square holds: a piece, a number, a clue, pencil marks. Its translucent
bands cover half the square, and the content is drawn whole over them. What
the square holds SHALL stay legible in both color schemes: a glyph over the
bands is haloed in the ground they cover.

#### Scenario: The game's drawing and the overlay draw the same bands

- **WHEN** a hatch is drawn by `GameDrawing.drawHatch` and by
  `OverlaySidecar.drawHatch` over the same square
- **THEN** the bands are the same

#### Scenario: A note over the bands keeps its contrast

- **WHEN** a pencil note or a digit is drawn in a square a step stripes, in
  either scheme
- **THEN** a halo of the square's own ground surrounds it, the bands stop at
  the halo, and the glyph's edge has the contrast it has on the bare ground

#### Scenario: A shape under the bands keeps most of its contrast

- **WHEN** a symbol drawn as a shape, not as text, lies over bands of any
  stripes color, in either scheme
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

### Requirement: A highlight on a board element stays legible against its cell

A displayed highlight that acts on a board element, such as a struck candidate,
SHALL be drawn legibly against its cell and never in the color of the cell's
own background fill, so the element it refers to stays visible and does not
look already resolved. A candidate a step strikes, one of the `marks` of its
highlights, SHALL stay drawn among its cell's notes in the note's own ink, with
a line through it in the strike's own ink as the cue that the hint rules it
out.

#### Scenario: A struck candidate stays visible

- **WHEN** a displayed step strikes a candidate
- **THEN** the candidate remains visible, its highlight contrasting with the
  cell background, and is not hidden behind a same-color fill

#### Scenario: A strike reads over a striped square

- **WHEN** a step strikes a note in a square it also stripes, in either scheme
- **THEN** the strike crosses the note on a disc of the square's bare ground,
  in the strike's ink with its edge, whole where it crosses the note's strokes
