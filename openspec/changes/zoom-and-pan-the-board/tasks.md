## Next

3.2.

Checked in Chrome so far: `design.md` § "Checked in the app". Not yet: a
trackpad, a two-finger tap and a long press in the app since 2.3, hints in
dark mode or on a phone while zoomed, and a piece dragged on a panned board
(its blitter). The redraw's cost was counted in draw calls, not timed.

Open: a key that places and hides the cursor does not bring its square back
(`design.md`, the on-screen keypad).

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
- [x] 2.4 Cursor and hint target kept in view, with Leaflet's credit, for
      `panToShow`.
- [x] 2.4a A reference keeps its color at any zoom and pan: told by the marks
      it names (`hintReferenceNames`), not by pixels (`design.md` § "A
      reference's color is told by what it names").

## 3. Finish

- [x] 3.1 Tests: the transform, pointer mapping and `drawApart` in unit
      tests; `play-smoke` zooms and follows the arrow keys (run on Wordtrail,
      Sokoban and Pattern 30x30).
- [ ] 3.2 Check in the app with touch, mouse and keyboard, dark mode and
      a small screen; frame time on the largest board against HEAD.
- [ ] 3.3 Re-read the spec deltas, written 2026-11-28 ahead of 2.3 and 2.4,
      against the code; help for the gestures; commit, push, archive.
