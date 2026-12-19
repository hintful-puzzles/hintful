## Context

A zoomed board is drawn on a canvas the size of the view, holding only the
part of the board that shows (`canvas-sizing`, "The canvas is never larger
than its space"). A gesture moves and scales that canvas with a CSS transform
(`gestured`), and the board was redrawn at the new view only once the gesture
had paused 150 ms.

Measured 2026-12-19 in Chrome, a 412x915 phone context at 2.625 dpr, touch
emulated through CDP, Thrums 12x16 zoomed to 3.8 (canvas 396x663):

- **A pan showed bare space.** Thirty 8 px steps of two fingers moved the
  canvas 255 px right and 180 px down, leaving the left and top of the view
  bare until the fingers rested, and the board then jumped into place.
- **A pan changed the zoom.** The same pure pan left the board at 0.9076 of
  its zoom: exactly the ratio of one finger's half-step (80/88 px apart). A
  browser reports the fingers of one touch as one pointer event each;
  `TwoFingers` stepped per finger, so every pan arrived as alternating
  half-pinches, which cancel only in pairs, and the gesture was taken on the
  first of a pair. In composited frames the first frames of a pan wobbled in
  scale (grid spacing 117, 126, 117, 126 px).
- **The redraw is cheap.** A settle (resize and full repaint at a new
  origin) took 1.6 to 5.4 ms over twelve tries; the 150 ms wait bought
  nothing.
- **Redrawing as the gesture goes keeps up, but not at speed.** With a settle
  queued every frame, 76 composited frames of a 6 px a step pan moved the grid
  6 px each with no back-jumps or scale change. At 25 px a step under 4x CPU
  throttling, every other frame showed a 23 px bare strip at the leading
  edge: the transform moves the canvas a frame before the worker's repaint
  of the new view reaches the screen.

Prior art (a subagent read the sources):

- Chris Boyle's Android port of these puzzles (`GameView.kt`) draws a bitmap
  a quarter of a screen larger on each side than the view
  (`ZOOM_OVERDRAW_PROPORTION = 0.25`), moves it by a matrix each frame, and
  redraws on finger-up. Two fingers pan; one finger always plays.
- PDF.js draws a viewport of margin on each side and redraws early, once the
  margin left on one side is under half the opposite one's
  (`MOVEMENT_THRESHOLD = 0.5`). Leaflet keeps two rows of tiles
  (`keepBuffer: 2`) and its canvas renderer pads by a tenth (`padding: 0.1`).
- Inertia: Leaflet decelerates at 3400 px/s² sampled over the last 50 ms;
  iOS loses 0.2% of velocity a millisecond.

## Goals / Non-Goals

**Goals:** a pan and a pinch that show the board under the fingers every
frame, keep the zoom of a pan, and never wait for a pause to redraw.

**Non-goals:** which gesture pans. One finger stays the game's and two the
view's, as in the Android port; changing that is the owner's call and is not
proposed, and neither is inertia (§ "No inertia").

## Decisions

### The touches step once a frame

`TwoFingers.move` only records where a finger is, and takes the touches once
one moves past the threshold; `frame()`, run from `requestAnimationFrame`,
steps from where both fingers were at the last frame. A browser dispatches
the pointer events of one touch event together, before the frame, so a frame
always sees whole pairs. The frame a gesture is taken in is not made up for,
as before. A lift steps first, so the last frame's motion is kept.

Rejected: a baseline captured when the gesture is taken. It is captured on
half a pair, so it carries the same error into every later step.

### The board is redrawn as the gesture goes

The 150 ms pause is gone: every move of the view queues a settle, one at a
time, and one more for whatever happened meanwhile. A game slow to draw is
redrawn as often as it can be, and the `remaining` arithmetic already shows
what the gesture did while one was drawn.

### A margin is drawn beyond the view

The canvas holds the visible part of the board and a quarter of the space
beyond it on each side, held to the board's edges, so a frame the repaint has
not reached shows the board rather than bare space. At rest, the margin is
clipped away, so the view looks as it did and a press beside the canvas is
held to its edge as before. While a gesture runs, the margin shows.

The settle of a gesture is then due only when what shows comes within half a
margin of the drawn part's edge, or the zoom is a quarter away from the one
drawn (the bitmap is visibly blurred or thin), and when the gesture ends.
This keeps the repaint, now 2.25 times the area, off most frames.

The spec's promise that the canvas costs no more at a higher zoom holds: the
margin is a fixed fraction of the space.

### No inertia

A two-finger fling stops where the fingers lift. Momentum is what maps and
the Android port do, but here the next touch after a pan is usually a move,
made on what the player sees; a board still sliding under it moves the
target. The bare space and the jumps the owner saw are fixed without it, and
adding it changes how a control behaves, which is the owner's to ask for.

## Risks / Trade-offs

- A margin costs 2.25 times the canvas's pixels; the canvas is the view's
  size at most, so this is bounded by the screen, not the zoom.
- The worker's repaint and the page's transform reach the screen in
  different frames. The margin hides the lag; it does not remove it.
