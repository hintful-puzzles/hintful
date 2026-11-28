# Design

## Context

See proposal.md for why. Measured 2026-11-28 in Chrome at 390x844, dpr 3:

- Pattern 30x30 is a 345 px canvas, 9 px from cell to cell (the clues take
  the rest). Canvas width alone, an upper bound on the cell: Galaxies 15x15
  374 px (under 25 px), Pattern 20x25 355 px (under 18 px), Loopy 10x10
  squares 369 px (under 37 px).
- The page's pinch-zoom works on the Pattern board with the platform set to
  Android (scale 1 to 5), and does nothing where `isAppleDevice` is true:
  `handleTouchStart` (`view-interactive.ts`) takes a pinch's second finger,
  landing within 750 ms, for a double tap and cancels it. The same gesture
  zooms a plain page, so the instrument sees a pinch. Not tried on an iPhone.

What shapes the approach (read 2026-11-28):

- A game draws the whole board at an integer tile size, which
  `Midend.size(maxSize)` picks, and repaints only what its draw state says
  changed. A new tile size or `canvasCleared` gives it a fresh draw state.
- `Drawing` is the one place a game's coordinates become pixels. Its blitters
  use `getImageData`/`putImageData`, which ignore the context's transform.
- `hintReferenceMarks` reads the whole canvas back `3 * (refs + 1) + 1` times
  per hint step. With three references (13 reads) on a 345 px board at dpr 3,
  the reads alone hold 56 MB at zoom 1, 223 MB at 2, 501 MB at 3 and 891 MB
  at 4 (measured in Chrome, in a worker, with nothing else drawn).
- `cancelPress` puts the board, the history and the `Ui` back as they were
  before the press, for every game.

## Goals / Non-Goals

**Goals:** a canvas whose cost does not grow with the zoom; no game code; a
stroke a pinch interrupts leaves no trace.

**Non-Goals:** momentum after a pan; a preference for the gestures; zooming
below the fitted board; any change to the page's own zoom outside the board.

## Decisions

### The canvas is the visible part; the board is drawn at an offset

The canvas is `min(zoomed board, available space)` in each dimension, so a
zoomed board may fill space the fitted one leaves empty. `Drawing` takes an
origin: the context is translated by it, and the blitters add it themselves.
Any change of origin is followed by `canvasCleared` and a redraw, since the
part that comes into view was never kept.

*Not a full-size canvas moved by CSS in a clipped box.* Panning it costs no
redraw, but the canvas grows with the square of the zoom, the hint's reads
with it (above), and it meets the platforms' canvas limits. Boyle's Android
port, which overdraws a bitmap, has to clamp its zoom to the texture size.

### The view owns the zoom; the midend is only asked for a size

A pure module, `src/puzzle/board-view.ts`, holds the arithmetic: zoom about a
point, pan, clamp, the smallest pan that shows a box, and canvas to board
coordinates. `PuzzleView` holds the state and asks `size()` for
`fitted space * zoom`. The tile is an integer, so the size that comes back is
the zoom that took effect, and the anchor is computed from it.

- **Floor:** zoom 1, the board fitted as today, `maxScale` included.
  `setBoardArea` keeps getting the unzoomed space, so a zoom never changes
  which way round a board is dealt.
- **Ceiling:** 6 times the fitted board. Pattern 30x30's 9 px cells come to
  about 54 px, past a 44 px touch target. `maxScale` does not cap it: it
  bounds how large a board is drawn unasked, and a zoom is asked for.
- **Edges:** clamped hard, so no bare space is ever panned into; a dimension
  that fits is centered.

### During a gesture the canvas is moved by CSS, and redrawn at rest

A wheel or pinch frame transforms the canvas at once, and the sharp redraw
follows when the gesture pauses or ends. At most one redraw is in flight, and
only the latest target is kept. Until the redraw lands, presses are mapped
through the view that is drawn, never the one being aimed at. The hint's
overlay canvases move with the board's, and are measured again at rest.

### Pointer positions are mapped in one place

`getPuzzleLocation` adds the drawn view's origin, floored to whole pixels.
Press, drag, release and hover all go through it, and games see ordinary
board coordinates. A press in the wrapper's padding may still land just
outside the board, as today, but not on a side where the board continues out
of sight: there the position is clamped to the canvas's edge, so a press never
reaches a cell the player cannot see.

### Who gets which gesture

| Input | The game's | The view's |
| --- | --- | --- |
| Touch | one finger; a long press; a two-finger tap | two fingers that move: pinch and pan together |
| Mouse | left and right, click and drag | drag with the middle button; Ctrl/Cmd+wheel zooms at the pointer; a plain wheel pans once zoomed |
| Trackpad | click and drag | pinch (the browser sends Ctrl+wheel) zooms; a two-finger scroll pans once zoomed |
| Keyboard | every key it answers | `+`, `-` and `0` where the game declines them, with the bare-letter preference on |

- **A second finger that moves past the drag threshold cancels the stroke**
  through `cancelPress`, whether or not the press has been delivered, and
  gives both fingers to the view until both are up. A finger left behind never
  starts a stroke. A still second finger is still a two-finger tap. Boyle's
  port decides this per game, and for some it sends a release, which can make
  a move. Here the engine's cancel covers every game.
- **A plain wheel pans rather than zooms.** A trackpad's scroll and a mouse's
  wheel arrive as the same event, and telling them apart is a guess
  (OpenLayers guesses by the size of the delta). Zooming on every scroll would
  make a trackpad's two-finger pan impossible. At the fitted board a plain
  wheel is left alone.
- **Ctrl/Cmd with `+`, `-` or `0` stays the browser's**, so its own zoom, an
  accessibility tool, is never taken. The bare keys go to the game first, like
  the other bare shortcuts (`shortcuts.ts`), so `0` and `-` stay the game's in
  any game that answers them.
- **Zoom in, Zoom out and Fit the board are commands**, with controls in the
  Menu. They work in every game and every input mode, and are the one-pointer
  alternative to a pinch (WCAG 2.5.1). Fit the board is the one-action way
  back. A pan's alternative (2.5.7) is Zoom out and then in again.
- **`touch-action: none` on the board's wrapper only.** The rest of the app
  keeps the page's pinch-zoom, for low vision. `handleTouchStart` is what
  stops a pinch on Apple devices today (Context). It stays for the iOS
  magnifier, but no longer cancels a second finger as though it were a second
  tap. Safari's `gesture*` events are canceled on the board. Sources disagree
  on whether Safari also sends a trackpad's pinch as Ctrl+wheel (a W3C report
  on Safari 18 says so; WebKit bug 230545 asks for it), and it cannot be tried
  here. So with no finger down they zoom the board, and a Ctrl+wheel that
  comes while they run is ignored: either way the pinch is taken once.

### What is off-screen is found by drawing it small

A mark outside the canvas leaves no pixels on it. To find one, the board is
drawn on a scratch canvas at the current tile size, with the context scaled so
the whole board fits a fixed small size. It is drawn with the mark and
without it, and the box of the pixels that differ, scaled back, is where the
mark is. The scratch canvas does not grow with the zoom.

The midend draws it (`drawApart`) at rest, with a draw state of its own, so
the screen's cache, its animation and the win wave are left alone and no
animation is waited for. `hideHintReference` is not used: it repaints the
screen.

- **Hint:** with and without each reference, when a new step shows and again
  when its first beat gives way to the whole step (`hintShown`, sent with the
  status bar). All the marks are brought into view if they fit, else those of
  the first reference that has any.
- **Keys:** after any key the game consumed, the on-screen keypad's included,
  the first of these that answers (`keysActIn`): the game's `keysActAt`; the
  cursor's target, through `targetVerbs.geometry`; the drawing with and
  without `ui.cursor.visible`.

Taken from each game's live `Ui` after eleven keys (2026-11-28, 66 games, one
board each):

- 61 hold `ui.cursor`. Cube, Fifteen, Inertia and Sokoban have no cursor, as
  their keys move a piece, and Untangle's is a vertex. These five declare
  `keysActAt`. The drawing would not do for them even with a flag: a held
  vertex changes every line it ends, and a slide its whole path.
- The geometry names the cursor after every key in 30 of the 61. It is asked
  before the drawing because Pattern's cursor also lights its clues, and the
  box round both, over five tiles, would show the clues in place of the cursor.
- Crossing, Ascent and Map draw more than two tiles and have no geometry that
  names the cursor. They declare `keysActAt`, Map through the engine's board
  of parts. Ball Sort's geometry names the middle of a tube, and its cursor is
  a bar under it, so it declares one too.
- Wordtrail's cursor drew nothing on a dark square, at any zoom. Fixed.

`keys-in-view.test.ts` holds every game to this.

**Two frames of one canvas must differ only by the part hidden**, and at first
they did not. The recorder cannot see either cause: the draw calls are right.

- The scratch canvas is rounded down to whole pixels. Rounded up, its last row
  and column are only partly covered by the ground, keep some of the frame
  before, and differ every time: in Wordtrail, Filling and Guess the box ran
  from the cursor to the board's edge.
- It is made with `willReadFrequently`. Without it one of Sixteen's boxes was
  twice as wide. Chrome moving the canvas off the GPU once it is read is the
  likely cause, not confirmed. The bug that keeps the flag off the board's
  canvas is of transferred ones, which this is not.

Where the keys act is a place, so a box that does not fit the canvas is cut
down about its middle (`middleOf`): Untangle's tile is larger than a zoomed
view. **Do not read a box through `middleOf` when checking it**: that hid the
first of those two causes. `play-smoke` reads it raw, and failed on all five
keys with the rounding planted back (Wordtrail, 2026-11-28).

The view makes the smallest pan that shows the box and a margin around it, as
Boyle's port, Leaflet's `panInside` and `scrollIntoView`'s `nearest` do. A box
already in view moves nothing, and one larger than the view shows its
top-left corner. Nothing is located at zoom 1. A player's own pan is never
undone until the next key or the next step.

### A reference's color is told by what it names

Which references have marks, and which share them, was read off the pixels
measured, and a zoomed canvas shows some of the marks. The engine knows both
without drawing: each reference's marks by name, as it already sends them to
say when a measure is stale. The names come back with the measure, taken in
the same task, so they are always of the step measured.

*Not read off a small drawing of the whole board.* It would be a second
measure that could differ from the first, and the names say the same. Drawn
with each reference hidden in turn, in every hinting game (2026-11-28: 66
games, 2872 steps, 6237 references, up to 12 steps a board), a reference's
marks were drawn exactly where it names some, and two references' frames were
equal exactly where they name the same (222 pairs). The frames compared were
draw records, not pixels. No reference in the walk was without marks.

### How long a zoom lasts

It is kept through moves, undo, hints and Restart. It is reset by a new board,
a change of type and opening another game, and is never saved, so no save,
preference or shared link changes. A resize keeps the zoom and clamps the
origin.

## Risks / Trade-offs

- [A pan redraws the whole board] → CSS moves it during the gesture. Task 3.2
  measures the redraw on the largest boards against HEAD.
- [A game paints outside the board, or assumes the canvas is the board] → at
  rest, a cross-game check compares a panned frame with the same part of the
  whole frame, sprites and blitters included. It counts the games it drew.
- [`copyImage` and the icon capture would copy the visible part only] → the
  whole board is drawn for them on a canvas of its own, at its fitted size: at
  the zoomed size a phone's image would be over 6000 px square at zoom 6. It
  takes one worker task, which puts the screen's tile size back.
- [The page's pinch-zoom no longer starts on the board] → the board's own zoom
  replaces it there, and everything around the board still zooms the page.
- [iOS is untested] → WebKit bug 218015 reports double-tap zoom despite
  `touch-action: none`, so the existing touch handlers stay. Browser checks
  here are Chrome only.

## Checked in the app

In Chrome, 2026-11-28:

- **The view**, by calling its methods on Pattern. At a phone's size on
  30x30: a zoom, a tap on the zoomed board, a pan, the refit, and the clip
  around a gesture. On 10x10 in a 900x800 window: two pans that overlap a
  redraw, a window resize (the zoom stays), a new game (fitted again).
- **The image**, at a phone's size and dpr 3, on Pattern, Solo, Loopy,
  Galaxies and Untangle with a hint: taken at zoom 3 it is the fitted one,
  byte for byte, and the zoomed screen is the same after as before. The
  fitted image is the fitted screen but for Untangle's hint, where up to 11
  anti-aliased pixels of a reference's marks measure differently on the two
  canvases. The bare frames are equal, and each canvas measures the same
  twice. How Chrome rasterizes each is the likely cause, not confirmed.
- **The gestures**, with Chrome's own input events. On Pattern 30x30 with
  touch emulated: a pinch in mid-stroke made no move and left the page's
  zoom at 1, the finger left behind did nothing, and the next tap filled the
  square under it. On Loopy in a 1000x800 window: a plain wheel fitted
  (nothing) and zoomed, Ctrl+wheel, a middle drag, `+`, `-`, `0` and the
  Menu's Zoom in. Chrome's automation halves a wheel's delta at dpr 2.
- **A reference's color**, in a 1000x800 window, light: in Solo, Loopy,
  Galaxies, Untangle and Pattern, zoomed to 6 and panned to both ends, no mark
  showed and every pill kept its fitted color. In Untangle and Loopy, zoomed
  about a mark, every reference was measured and kept it too. No view with
  only some references in sight was reached; a unit test covers that.
- **Kept in view**, in a 1000x800 window at dpr 1, light, zoomed 5 times:
  Pattern 30x30, Untangle, Sokoban, Crossing, Map, Solo, Wordtrail, Ball Sort,
  Filling and Guess. After each of 15 arrow keys, where the keys act was in
  view (150 of 150). A hint asked for from the board's far corner showed its
  first reference's marks, at where to look and again whole. With the raw
  boxes printed, Wordtrail's, Solo's, Filling's, Sixteen's, Pearl's and
  Guess's were each their own cursor's size. Pattern with 24 quick arrow keys
  at zoom 3, and Wordtrail's cursor on a dark square, were looked at. Inertia
  was followed for the two keys its board took.
- **A phone in dark mode**, 390x780 with touch emulated, at dpr 2 and 3, on
  Solo and Wordtrail zoomed 4 times: 20 of 20 keys in view, each box one
  square. A pan sent straight after a key left no preview behind, and the
  player's pan stayed. Both were looked at, at dpr 3.
- **Taps while zoomed**, at that size and dpr 2, light: four points each on
  Light Up, Tents, Palisade, Net, Loopy, Mines, Slant and Flood, tapped fitted
  and at zoom 4. Every tap made a move, and 31 of 32 pairs gave the same whole
  image. The other is Palisade's, a pixel from where its nearest edge changes
  (78 and 79 px from the square's middle at zoom 4). A wall's width is
  rounded, so one fraction of the board is not one point of a tile.
- **The Copy image command**, from the Menu at zoom 4 on Solo, put the whole
  fitted board on the clipboard (744x744, of a 1490x1490 board).
- **A panned frame is the same part of the whole board**, in every game (66
  of 66, default boards, 1000x800, dpr 1, light, zoom 3, at rest after a
  pan). The screen's canvas was compared with that part of the image the
  worker draws at the zoomed size. In 64 games no pixel differed by more than
  24 of 255. Clusters had 18 that did and Signpost 5, of 467,368. Looked at
  again with no allowance, on new boards, with Solo and Inertia: Solo's were
  equal, and the others differed in 32 to 44 pixels, by at most 41.
  Anti-aliasing is the likely cause, not confirmed. As a control, one pixel's
  shift made 4,345 to 13,451 differ. No animation, hint or held piece was on
  screen; the blitters have a check of their own, below. **Wait before reading
  the canvas**: straight after `zoomView` Solo's was still the frame before,
  and 23 ms later the new one.
- **What a frame costs**, in draw calls and not time, as the machine is never
  idle (recorded, 2026-11-28, each game's largest menu board of ten games).
  An ordinary frame makes none that it did not make before the zoom (read
  from the diff against dbfe43af4): the origin is set when the canvas is
  resized, and the canvas is never larger than its space. A pan at rest is
  one whole repaint, as a window resize is: 3949 calls on Pattern 30x30, 3179
  on Map, 2145 on Net, 1933 on Mines, 1417 on Sokoban, 1370 on Galaxies,
  1263 on Bridges, 464 on Solo, 345 on Loopy and 76 on Untangle. The two arrow
  keys drew 6 to 245 in eight of them; Loopy and Untangle redraw all but one
  call anyway. While zoomed, a key also draws two small frames where only the
  cursor's drawing tells where it is (2736 calls on Galaxies, 2526 on
  Bridges, 928 on Solo, none in the other seven), and reads the small canvas
  back twice. How long any of it takes was not measured, nor what a hint's
  miniatures cost.
- **The on-screen keypad**, at a phone's size and dpr 2, on Solo, Towers and
  Keen at zoom 4: a digit pressed after panning its tapped square out of view
  places the value and brings the square back. Towers' screen was looked at.
  It did not before: an entry at a tapped square hides the cursor, which left
  nothing to find. With the fix off, `keys-in-view.test.ts` names twelve
  games. The midend now remembers the Ui whose cursor the last input hid
  (`cursorHiddenIn`) and looks with that cursor shown on a copy. Nothing is
  drawn before a key, and Galaxies' and Bridges' arrow keys, which leave the
  cursor shown, draw what they did.
- **A saved background on a panned board**, in all five games that use a
  blitter, at zoom 2.5 in a 1000x800 window: no smear. After each input the
  screen was compared with a whole repaint. Dragged across the right and top
  edges of the view and back, at dpr 1 and 2: Pegs, Signpost and Map (120
  drags, 116 of which changed the screen). By arrow key, at dpr 1: Spokes'
  cursor (22 of 24 keys changed the screen) and Inertia's ball (12 of 24).
  With `blitterLoad` made to ignore the origin, at dpr 1, the check failed
  in each: 18, 14 and 20 of 20 drags, and 13 and 2 of 24 keys. Spokes' drags
  do not reach its blitter, so its clean drags say nothing.
- **A long press and a two-finger tap**, on Mines at a phone's size and dpr 2,
  by Chrome's touch events: at two points each, fitted and at zoom 3, each
  made one move, the same whole image, and left the view where it was.
- **A trackpad's small steps**, sent as Chrome's wheel events on Pattern in a
  1000x800 window: a scroll moved nothing fitted and panned both ways zoomed,
  and Ctrl's pinch zoomed in and back to fitted. The page's zoom stayed 1 and
  no move was made. No real trackpad was used.
- **Hints in dark mode at a phone's size**, dpr 2 and zoom 3, by the Hint
  control from the board's far corner, at where to look and again whole, in
  Solo, Galaxies, Bridges, Pattern and Loopy: each view moved to the first
  reference's marks. Pattern's is a row wider than the view, shown from its
  left end, where its clue is. Pattern's and Galaxies' were looked at. The
  hint's box is in the same place fitted and zoomed (both games).

## Prior art

Read 2026-11-28. No code is taken. Credit the ideas that are used in the code,
`CREDITS.md` and About: Chris Boyle's Android port (two fingers for the view,
a stroke interrupted by them, the cursor's margin) and Leaflet (`panInside`).
tldraw's license is proprietary: nothing is taken from it.
