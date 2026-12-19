# canvas-sizing Specification

## Purpose
The puzzle board's canvas fitting the space it is given as soon as a game loads,
so that a player never has to resize the window before the board is drawn at its
proper size: what the measurement of that space may read, and when a recompute
changes the board.

## Requirements

### Requirement: The puzzle board sizes to fit on load without a manual resize

The puzzle view SHALL size its canvas to fill the available space as soon as a game is loaded,
without requiring a subsequent window or element resize to correct it.

#### Scenario: A freshly-loaded board fills its space with no synthetic resize

- **WHEN** a game is loaded into the puzzle view at a viewport large enough for the board to
  exceed its first, pre-settle measurement
- **THEN** the board reaches its correct fitted size on its own, without any window or element
  resize event being dispatched

### Requirement: The available size is never measured from chrome sized from the board

The available-size measurement SHALL NOT be derived from any chrome whose own size is a
function of the board size: that is a loop, and it stays at whatever value it started at
until an incidental resize. The available width SHALL be measured from the board's own
padded wrapper, not from a container that may also hold such chrome. The rule is about
that shape and not one element: anything later added to the container that sizes itself
from the board SHALL NOT be read either.

#### Scenario: The board's own size does not move the measurement

- **WHEN** the board changes size and nothing else in the layout does
- **THEN** the measured available size is what it was before

#### Scenario: Something wider than the board in the container does not shrink the board

- **WHEN** the container that holds the board's wrapper is wider than the wrapper, because
  of something else it holds
- **THEN** the available width is the host's width less only the wrapper's padding

### Requirement: A size recompute changes the board only when the layout changed

The recompute SHALL be idempotent: once the board is correctly sized, a further size
recompute with no layout change SHALL report no change and SHALL NOT trigger a resize loop.
A real window or element resize SHALL still resize the board, and the `maxScale` clamp SHALL
still bound the fitted board. It does not bound a zoom, which the player asks for.

#### Scenario: Correcting the size does not loop

- **WHEN** the board has been sized correctly and a size recompute runs again with no layout
  change
- **THEN** the recompute reports no change and no further resize or redraw is triggered

#### Scenario: The space grows under a clamp

- **WHEN** the puzzle view's box grows while `maxScale` is `1`
- **THEN** the board is sized again for the new space, and is given no more than its preferred
  size in either dimension

### Requirement: The board zooms from its fitted size, with no game code

The puzzle view SHALL let the player enlarge any game's board beyond its fitted size, which
is the smallest zoom, and move about it. The board SHALL be redrawn at the size it is shown
at as a gesture goes, without waiting for it to rest, and once more when it ends. No game
SHALL know of the zoom: it draws the whole board, at a tile size, in the whole board's
coordinates. A zoom SHALL NOT change which way round a board is dealt.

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

### Requirement: A zoom lasts as long as its board

A zoom SHALL be kept through moves, Undo, hints, Start over and a resize. A new board, a
change of type and another game SHALL each start fitted. No save, preference or shared link
SHALL hold a zoom.

#### Scenario: The window is resized while zoomed

- **WHEN** the space changes while the board is zoomed
- **THEN** the zoom is kept, and the part shown still lies within the board

### Requirement: What the board points at is brought into view

When the game takes a key and where the keys act is outside the visible part of a zoomed
board, or a hint's marks first show outside it, the view SHALL make the smallest pan that
shows them. The view SHALL NOT undo the player's own pan before the next key or the next
step.

#### Scenario: A game whose keys move a piece

- **WHEN** a key moves Sokoban's player out of the visible part of a zoomed board
- **THEN** the view pans to show the player

#### Scenario: The cursor moves within the visible part

- **WHEN** a key moves the cursor between two places that both show
- **THEN** the view does not move

#### Scenario: A hint's marks do not all fit

- **WHEN** a step's marks together are larger than the visible part
- **THEN** the first reference's marks are brought into view

#### Scenario: One reference's marks are wider than the visible part

- **WHEN** a Pattern hint's first reference marks a row wider than the visible part, out of
  sight, and the step's marks do not all fit
- **THEN** the view pans to the row's left end, where its clue is

### Requirement: The engine finds what to bring into view

A hint's marks SHALL be found from what the board draws, with no game saying where they are.
Where the keys act SHALL be found from the cursor's target or from what the cursor draws,
and a cursor the key itself hid SHALL count as shown for this. A game SHALL say where only
when neither tells. A shown cursor SHALL draw something wherever it can go.

#### Scenario: A value is placed from the on-screen keypad

- **WHEN** a player taps a square of a zoomed Solo board, pans it out of view and presses a
  digit, which places it and hides the cursor
- **THEN** the view pans to show the square

#### Scenario: A cursor that draws more than itself

- **WHEN** the cursor also changes a mark elsewhere on the board, and its target cannot be
  told
- **THEN** the game says where its keys act

#### Scenario: A cursor on a dark square

- **WHEN** Wordtrail's cursor is on a dark square
- **THEN** its corners are drawn there

### Requirement: An exported image is the whole fitted board

Copy image and the icon capture SHALL take the whole board at its fitted size, whatever the
zoom, with a displayed hint's marks. Taking one SHALL leave the zoomed board on the screen as
it was.

#### Scenario: A hint's marks are out of sight

- **WHEN** the player copies the image of a zoomed board whose hint marks squares outside
  the visible part
- **THEN** the image shows the whole board with those squares marked
