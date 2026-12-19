## Why

The owner, 2026-12-19, after `fluid-board-panning`: "allow for one finger
panning too, whenever it's clear [the player is] not intending to press on
something". Two fingers were the only way to pan a zoomed board by touch.

## What Changes

- On a zoomed board, a one-finger drag (or a left drag of a mouse or pen)
  that passes the drag threshold pans the board when the drag means nothing
  to the game: the press is canceled, as a pinch cancels one, and the view
  follows the pointer.
- "Means nothing" is asked of the game itself, on a copy: a drag from the
  press along the pointer's line, released anywhere on it to the view's edge,
  would leave the board and what the `Ui` shows as a tap there would, or as
  they were before the press. A game writes nothing for it.
- A press the game declines is a pan from the start, since nothing follows it.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `engine-input`: one finger is the game's unless, on a zoomed board, its
  drag means nothing to the game.

## Impact

Every game, on a zoomed board only. How a control behaves changes, at the
owner's request. No save, preference or link changes.
