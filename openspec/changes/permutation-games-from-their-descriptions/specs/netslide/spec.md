## MODIFIED Requirements

### Requirement: Rules: Netslide's board, its source and the lines that never slide

Netslide SHALL be played on a `w × h` grid of Net wire tiles whose solved
configuration is a spanning tree rooted at the source, the tile at
`⌊w/2⌋, ⌊h/2⌋`, scrambled by toroidal row and column slides. The player SHALL slide rows and columns, never the source's row or the
source's column, until every tile is connected to the source. It SHALL be
played from its description alone (`described-position`).

#### Scenario: The source of an even-sized board

- **WHEN** a 4×4 game is created
- **THEN** its source is the tile at `2, 2` counting from zero, and neither
  that row nor that column can be slid

### Requirement: Rules: Netslide slides rows and columns, and powers the connected tiles

The active, powered tiles SHALL be those the description's view `powered`
holds of. A row or column that is mid-slide SHALL be treated as unpowered, so
the highlight does not appear to jump across a line in motion. The game SHALL
be complete when every tile is active.

#### Scenario: Completion is every tile powered

- **WHEN** a slide leaves every tile reachable from the source
- **THEN** the game reports itself complete

### Requirement: Params: Netslide's params and their encoding

Params SHALL be the grid's size and the settings `wrap`, `barriers` and
`shuffles`, encoded `{w}x{h}[w][b{prob}][m{target}]`, with `{n}` as the
shorthand for a square grid. Each side SHALL be at least 2. The `b` suffix
SHALL be written only in the full encoding, and the `m` suffix in both,
because the target move count is part of the puzzle.

#### Scenario: Params round-trip

- **WHEN** `5x5wb0.5m20`, a wrapping 5×5 grid with half its barriers and a
  target of 20 moves, is decoded and encoded in full
- **THEN** the result is `5x5wb0.5m20`

### Requirement: Params: A Netslide params string with no `b` asks for no barriers

Decoding SHALL read a string with no `b` as a barrier probability of 0,
though the default params have 1. The letters SHALL be read once each in the
order `w`, `b`, `m`, one out of that order being refused, and a bare `{n}`
SHALL be a square grid, which the letters may follow as they follow
`{w}x{h}`.

#### Scenario: The default and the preset beside it

- **WHEN** the default params are encoded in full, and `3x3` is decoded
- **THEN** the first is `3x3b1`, a grid with every barrier drawn, and the
  second is a 3×3 grid with no barrier inside it and no wrapping

### Requirement: Params: Netslide's game modes are Bordered and Wrapping

Netslide SHALL offer wrapping as a ruleset, Bordered or Wrapping, stated as
its description's setting `wrap`, each a section of the Type menu, with the
encoding's `w` unchanged.

#### Scenario: The Type menu's sections

- **WHEN** the preset menu is read
- **THEN** it has a Bordered section opening with "3x3 easy" and a Wrapping
  section opening with "3x3 hard"

### Requirement: Generation: The shuffle declines a slide that undoes or overshoots

`newDesc` SHALL then shuffle the solved grid by random slides, declining one
that undoes a slide made since, or repeats so often that the other way is
shorter, unless 100 starts made so were all finished. A declined slide SHALL
NOT count toward the move total, which SHALL be the move target when one is
set, and otherwise `2 · (w−1) · (h−1)`. No dealt board SHALL be finished.

#### Scenario: The default shuffle of a 3×3 grid

- **WHEN** a 3×3 grid is generated with no move target set
- **THEN** the shuffle applies eight slides, not counting any it declined

### Requirement: Controls: A Netslide arrow slides its line toward its own edge

A left click in the gutter left of a row SHALL slide the row left, and one
right of it right; above a column up, and below it down. The right button
SHALL slide the other way. Netslide's presses, cursor and select keys SHALL be
those its description's gesture `line` gives, so Enter slides as the left
button does and Space as the right button does. The tiles SHALL slide nothing,
by a drag or by a key.

#### Scenario: The arrow left of a row

- **WHEN** the player left-clicks the gutter left of a row
- **THEN** every tile of the row moves one place left and its leftmost tile
  comes back at the right end

#### Scenario: Space at the arrow left of a row

- **WHEN** the cursor shows on the arrow left of a row and the player presses
  Space
- **THEN** the row slides one place right, as a right-click there slides it

### Requirement: Hint: Only the slide a Netslide step asks for keeps the plan

`hint.keepTrack` SHALL complete a step on the slide the step asks for and
SHALL drop the plan on any other move: a step is one slide of one line, so
there is no progress part of the way through one. On a line of two squares a
slide either way is the same slide, and SHALL complete the step.

#### Scenario: The same line slid the other way

- **WHEN** a step asks for a row of three or more to slide one way and the
  player slides that row the other way
- **THEN** the plan is dropped and the next hint is planned afresh

### Requirement: Hint: A Netslide journey opens on its stated reason

The step that opens a journey SHALL say that the tile belongs beside the
source where the tile is on neither of the source's lines, the journey ends on
a square sharing a side with the source, and the finished grid wants the
tile's wires there; failing that, only the piece, the way it slides and what
that does. A later leg SHALL say the way it slides the same tile on.

#### Scenario: A tile that belongs beside the source

- **WHEN** a journey opens on a tile in neither the source's row nor its
  column, whose destination is a square beside the source where the finished
  grid wants its wires
- **THEN** the opening step says it belongs beside the source

### Requirement: Status bar: Netslide's status bar reads moves, then the target, then the tiles lit

The status bar SHALL read `Moves: {n}`, then ` (target {t})` where the params
set a move target, then, after three spaces, `Active: {lit}/{w·h}`, the tiles
lit from the source over every tile of the grid.

#### Scenario: A game with a move target

- **WHEN** three slides have been made on a game whose move target is 20
- **THEN** the status bar gives three moves, the target of 20, and the number
  of active tiles out of all the tiles

#### Scenario: A board as dealt, with and without a target

- **WHEN** `26dh2vhb49cv1` is opened on a 3×3 grid
- **THEN** the status bar reads "Moves: 0   Active: 2/9"
- **AND** opened under `3x3b1m7`, the same params with a target of 7, it
  reads "Moves: 0 (target 7)   Active: 2/9"

### Requirement: Look: Netslide renders wires, barriers, arrows and the slide animation

`redraw` SHALL draw each tile's wires in the powered color when the tile is
active and in the wire color otherwise, with a box at the source and at every
endpoint, a tile of a single arm, and SHALL draw the connection stubs across
tile borders. Barriers SHALL be drawn in the barrier color, each running past
both its ends far enough to meet another at a corner.

#### Scenario: Powered and unpowered wires differ

- **WHEN** a board is drawn with some tiles connected to the source
- **THEN** the connected tiles' wires are drawn in the powered color and the
  rest in the plain wire color
