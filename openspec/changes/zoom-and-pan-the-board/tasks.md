## Next

2.1a, then 2.3. Checked in Chrome 2026-11-28 by calling the view's methods on
Pattern: at a phone's size on 30x30, a zoom, a tap on the zoomed board (the
square under the pointer fills), a pan, the refit and the clip around a
gesture; on 10x10 in a 900x800 window, two pans that overlap a redraw, a
window resize (the zoom stays) and a new game (fitted again). Not yet
checked: any other game, a hint's marks while zoomed, dark mode, a real
gesture.

## 1. Design

- [x] 1.1 Prior art (`design.md` § "Prior art").
- [x] 1.2 Measure the problem in the app (`design.md` § "Context").
- [x] 1.3 Write `design.md`.

## 2. The view

- [x] 2.1 Scale and offset in the board view, with the fitted size as the
      floor; redraw at the zoomed size. 2.3's gestures call `PuzzleView`'s
      `gestureView`, `settleView` and `fitView`; nothing does yet.
- [ ] 2.1a Copy image and the icon capture take the whole board at any zoom,
      with the hint's marks. `Puzzle.getImage` lays `hintMarks`, measured on
      the visible canvas, over the canvas's image. Before 2.3 lands, which is
      what first lets a player zoom.
- [x] 2.2 Pointer mapping through the transform, for every game, with no
      game code (`getPuzzleLocation`).
- [ ] 2.3 Gestures: pinch and two-finger pan, wheel/trackpad, keyboard;
      replace `touch-action: pinch-zoom` with what the view handles.
- [ ] 2.4 Cursor and hint target kept in view; reset to the fitted board.

## 3. Finish

- [ ] 3.1 Tests at the lowest tier that fits: the transform and pointer
      mapping in unit tests; one browser smoke on a large board.
- [ ] 3.2 Check in the app with touch, mouse and keyboard, dark mode and
      a small screen; frame time on the largest board against HEAD.
- [ ] 3.3 Spec deltas (`canvas-sizing`, `engine-input`); help for the
      gestures; commit, push, archive.
