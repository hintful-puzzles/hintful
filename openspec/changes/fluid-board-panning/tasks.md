## Next

Task 2.3: the margin beyond the view (`design.md` § "A margin is drawn
beyond the view").

## 1. Find out what is wrong

- [x] 1.1 Read the zoom and pan code and the spec that owns it
- [x] 1.2 Pan a zoomed Thrums 12x16 in Chrome at a phone's size, by drag and
  by pinch; record the frames and what goes wrong
- [x] 1.3 Measure frame times during a pan, and the board's repaint
- [x] 1.4 Prior art (`design.md` § "Context")
- [x] 1.5 Write what was found and the fix into `proposal.md` and
  `design.md`; no gesture changes, so nothing to ask

## 2. Make it fluid

- [x] 2.1 `TwoFingers` steps once a frame; a pan taken on half a pair keeps
  its zoom (unit test, seen failing on the planted half-pair baseline)
- [x] 2.2 Redraw as the gesture goes, one settle at a time, in place of the
  150 ms pause; composited frames of a pan move evenly with no scale wobble
- [ ] 2.3 Draw a margin of a quarter of the space beyond the view, clipped at
  rest; settle during a gesture only when the shown part nears the drawn
  part's edge or the zoom is a quarter off, and at the end. Presses, hint
  overlays, Copy image and the keys' bring-into-view still line up
- [ ] 2.4 In the browser at a phone's size: a fast throttled pan shows no bare
  strip inside the board (count bare pixels per composited frame); a pinch;
  the wheel and middle-button pan on a desktop; a hint's marks over a zoomed
  board
- [ ] 2.5 Decide inertia after a two-finger fling (`design.md` § "Inertia")
- [ ] 2.6 `docs/input.md` and `docs/rendering.md` say how a gesture is read
  and drawn, where they describe the zoom
