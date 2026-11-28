## Next

2.4a first, then 2.4. **2.3's commit is on local `main` and its push is held
until 2.4a is in**: a push deploys, 2.3 is what first lets a player zoom, and
until 2.4a a zoomed hint's pills can lose or change their colors. Push the
two together.

Checked in Chrome so far: `design.md` § "Checked in the app". Not yet:
pressing in any game but Pattern while zoomed, dark mode, a trackpad, a
two-finger tap and a long press in the app since 2.3, and the Copy image
command itself (`Puzzle.getImage` was called).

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
- [x] 2.3 Gestures by touch, wheel, trackpad, middle button and key, the
      Menu's commands, the help, and Boyle's credit.
- [ ] 2.4 Cursor and hint target kept in view. `Drawing.offscreen` makes the
      scratch canvas. With Leaflet's credit, for `panToShow`.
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
