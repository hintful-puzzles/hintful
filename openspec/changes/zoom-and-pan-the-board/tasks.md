## Next

2.3, then 2.4 and 2.4a. Checked in Chrome 2026-11-28 by calling the view's
methods on Pattern: at a phone's size on 30x30, a zoom, a tap on the zoomed
board (the square under the pointer fills), a pan, the refit and the clip
around a gesture; on 10x10 in a 900x800 window, two pans that overlap a
redraw, a window resize (the zoom stays) and a new game (fitted again).

2.1a, the same day at a phone's size and dpr 3, on Pattern, Solo, Loopy,
Galaxies and Untangle with a hint showing: the image taken at zoom 3 is the
one taken fitted, byte for byte, and the zoomed screen is the same after as
before. The fitted image is the fitted screen, byte for byte, but for
Untangle's hint: the frames are equal, and up to 11 anti-aliased pixels of a
reference's marks measure differently on the two canvases. Each canvas
measures the same twice. The likely cause, not confirmed, is how Chrome
rasterizes each.

Not yet checked: pressing in any game but Pattern while zoomed, dark mode, a
real gesture, the Copy image command itself (`Puzzle.getImage` was called).

## 1. Design

- [x] 1.1 Prior art (`design.md` § "Prior art").
- [x] 1.2 Measure the problem in the app (`design.md` § "Context").
- [x] 1.3 Write `design.md`.

## 2. The view

- [x] 2.1 Scale and offset in the board view, with the fitted size as the
      floor; redraw at the zoomed size. 2.3's gestures call `PuzzleView`'s
      `gestureView`, `settleView` and `fitView`; nothing does yet.
- [x] 2.1a Copy image and the icon capture take the whole board at any zoom,
      with the hint's marks: drawn at its fitted size and measured on a canvas
      of its own (`TsWorkerPuzzle.getImage`).
- [x] 2.2 Pointer mapping through the transform, for every game, with no
      game code (`getPuzzleLocation`).
- [ ] 2.3 Gestures: pinch and two-finger pan, wheel/trackpad, keyboard;
      replace `touch-action: pinch-zoom` with what the view handles.
- [ ] 2.4 Cursor and hint target kept in view; reset to the fitted board.
      `Drawing.offscreen` makes the scratch canvas.
- [ ] 2.4a A reference keeps its color at any zoom and pan. `referenceColorsIn`
      reads the marks measured on the visible canvas, so a reference out of
      sight has no color on its pill, and the colors of the others move with
      it. Seen in Chrome 2026-11-28 at zoom 3, top left: Solo, Loopy and
      Galaxies measured every reference `null`, and two of Untangle's four
      had the same box. Which have marks, and which share them, is to be read
      off the whole board, as 2.4 locates them.

## 3. Finish

- [ ] 3.1 Tests at the lowest tier that fits: the transform and pointer
      mapping in unit tests; one browser smoke on a large board.
- [ ] 3.2 Check in the app with touch, mouse and keyboard, dark mode and
      a small screen; frame time on the largest board against HEAD.
- [ ] 3.3 Re-read the spec deltas, written 2026-11-28 ahead of 2.3 and 2.4,
      against the code; help for the gestures; commit, push, archive.
