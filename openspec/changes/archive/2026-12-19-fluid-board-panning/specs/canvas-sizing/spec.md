## RENAMED Requirements

- FROM: `### Requirement: The canvas is never larger than its space`
- TO: `### Requirement: The canvas costs no more at a higher zoom`

## MODIFIED Requirements

### Requirement: The board zooms from its fitted size, with no game code

The puzzle view SHALL let the player enlarge any game's board beyond its fitted size, which
is the smallest zoom, and move about it. The board SHALL be redrawn at the size it is shown
at as a gesture goes, without waiting for it to rest, and once more when it ends. No game SHALL know of the zoom: it draws the whole board, at a tile size, in
the whole board's coordinates. A zoom SHALL NOT change which way round a board is dealt.

#### Scenario: A pan reaches the board's edge

- **WHEN** the player pans past an edge of a zoomed board
- **THEN** the board stops at its edge, and no bare space is shown beyond it

#### Scenario: One dimension still fits

- **WHEN** a zoomed board is larger than its space in one dimension only
- **THEN** it is centered in the other

#### Scenario: A pan keeps the zoom

- **WHEN** the player pans a zoomed board with two fingers that keep their distance, the
  browser reporting each finger's move on its own
- **THEN** the board is shown and drawn at the zoom it had

#### Scenario: A fast pan

- **WHEN** the player pans a zoomed board faster than it is redrawn
- **THEN** the board shows under the fingers in every frame, with no bare space inside the
  board's edges

### Requirement: The canvas costs no more at a higher zoom

At any zoom the canvas SHALL hold the visible part of the board and, beyond it on each
side, a margin of at most a quarter of the space, held to the board's edges, so that what
the canvas costs, and what is read back from it, does not grow with the zoom. At rest, the
margin SHALL NOT show.

#### Scenario: A board zoomed past its space

- **WHEN** the board is drawn larger than its space in both dimensions
- **THEN** the canvas shows the part of the board panned to, the size of the space, and
  holds no more than a quarter of the space beyond it on each side
