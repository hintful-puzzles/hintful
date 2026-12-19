## Why

The owner, 2026-12-19, playing Thrums 12x16 zoomed in on a phone: "panning
is a bit of a mess", and asked for it to be made more fluid. Their screenshot
showed a zoomed board with threads and needles cut off at the view's edges
(a needle's tip alone at the top, a thread and needle half out at the left).

Measured in Chrome at a phone's size (`design.md` § "Context"): a two-finger
pan slid the canvas, which holds only the part of the board that shows, and
left bare space behind it until the fingers rested 150 ms, when the board
jumped into place; and the pan itself changed the zoom by up to a tenth,
because the fingers' moves were read one at a time.

Zoom and pan live in `src/puzzle/components/view.ts` and
`view-interactive.ts`, shared by every game, so the fix is there, for all.

## What Changes

- The touches of a two-finger gesture step once a frame, so a pan keeps its
  zoom.
- The board is redrawn as a gesture goes, not after it pauses.
- The canvas draws a margin of a quarter of the space beyond the view on each
  side, shown only while a gesture runs, so a fast pan shows the board and
  not bare space while the repaint catches up.

Which gesture pans or plays does not change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `canvas-sizing`: the board is redrawn as a gesture goes; the canvas may
  hold a bounded margin beyond the visible part.

## Impact

Every game with a zoomable board. No save, preference, link or gesture
changes.
