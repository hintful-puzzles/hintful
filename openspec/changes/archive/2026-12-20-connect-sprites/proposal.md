## Why

Asked by the owner (2026-12-19), after Thrums' mark arrows stopped short of
the thread they point at: "Can we make it an engine responsibility to figure
out how to make a line connect two sprites?"

Every game that draws an arrow from one thing to another now works out by
hand where it starts and ends. Measured 2026-12-19 (`git grep -n
"drawPathArrow\|drawMoveArrow("` under `src/`): the sequence games pass their
number disc's radius, the edge-value piece its own, Thrums' marks a sixth of
a tile and a point pushed past the target cell, and the hint's move arrows
(`cells-draw.ts`, `discs-draw.ts`) fixed fractions of a tile at each end. Each
guess is right only for the shapes it was tuned against, and the next game
guesses again.

## What Changes

- The engine gains a connector: a game names the two things a line joins,
  each by its outline, and the engine draws the collection's arrow from the
  edge of one to the edge of the other, with one gap at each end.
- An outline is what the art that draws a sprite says of it: a disc (a
  number disc, a knot), a rectangle (a cell, a tile), or a stroked line (a
  thread's body, a path). The art module that draws the sprite declares it,
  so a change of the art moves its arrows with it.
- Where two outlines overlap, the connector draws nothing.
- Every caller above moves onto it, and its hand-picked insets go.

## Capabilities

### Modified Capabilities

- `engine-drawing`: an arrow between two sprites is the engine's.

## Impact

`src/engine/render/path-arrow.ts`, `draw.ts`'s `drawMoveArrow`, and their
callers. What a player sees changes only where an arrow now meets its sprite
that missed it before.
