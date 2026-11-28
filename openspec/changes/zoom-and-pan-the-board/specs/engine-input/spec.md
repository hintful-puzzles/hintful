## ADDED Requirements

### Requirement: A pointer position is mapped through the view in one place

Every press, drag, release and hover SHALL reach a game as a whole-pixel point of the whole
board, at any zoom, mapped through the view the board is drawn with. A position beside the
canvas SHALL be held to the canvas's edge on a side where the board goes on out of sight, so
that no press reaches a place the player cannot see.

#### Scenario: A press on a zoomed board

- **WHEN** the player presses a square of a zoomed and panned board
- **THEN** the game is pressed on that square

#### Scenario: A press beside a fitted board

- **WHEN** the player presses the padding beside an edge of the board itself
- **THEN** the game is given a point off the board

### Requirement: One finger is the game's and two moving fingers are the view's

A one-finger touch, a long press and a two-finger tap SHALL be the game's. Two fingers that
move SHALL zoom and pan the board together. A second finger that moves past the drag
threshold SHALL cancel the stroke in progress, whether or not its press has reached the game,
and neither finger SHALL be the game's again until both are up.

#### Scenario: A pinch interrupts a stroke

- **WHEN** a second finger lands and moves while the first is drawing a stroke
- **THEN** the game is left as it was before the stroke, and the board zooms

#### Scenario: One finger is left after a pinch

- **WHEN** one finger of a pinch is lifted and the other moves
- **THEN** the game is sent nothing

### Requirement: A wheel zooms with Ctrl or Cmd and pans a zoomed board without

Ctrl or Cmd with the wheel, as which a trackpad's pinch arrives, SHALL zoom about the
pointer. A plain wheel SHALL pan a zoomed board, and SHALL be left to the page while the
board is fitted. A drag with the middle button SHALL pan.

#### Scenario: A plain wheel over a fitted board

- **WHEN** the player turns the wheel over a fitted board with no key held
- **THEN** the board does not move and the event is not canceled

### Requirement: Zoom in, Zoom out and Fit the board are commands

Zoom in, Zoom out and Fit the board SHALL be commands with controls in the Menu, in every
game and every input mode. Their bare keys SHALL be `+`, `-` and `0`, offered to the game
first as every bare shortcut is. Ctrl or Cmd with any of the three keys SHALL stay the
browser's, whose own zoom is an accessibility tool.

#### Scenario: A game that takes the digit

- **WHEN** the player presses `0` in a game that acts on it
- **THEN** the game acts on it, and the board's zoom does not change

### Requirement: The page keeps its own zoom outside the board

The board SHALL take its touch gestures from the browser within its own wrapper only. The
page's pinch-zoom SHALL work everywhere else.

#### Scenario: A pinch beside the board

- **WHEN** the player pinches on the app's controls
- **THEN** the page zooms as the browser does
