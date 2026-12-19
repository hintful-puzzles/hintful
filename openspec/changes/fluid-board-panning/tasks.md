## Next

Task 1.1: find out what is wrong before designing anything.

## 1. Find out what is wrong

- [ ] 1.1 Read the zoom and pan code (`src/puzzle/components/view.ts`,
  `view-interactive.ts`) and the spec that owns it; note how a pan is
  started, applied, repainted and clamped
- [ ] 1.2 Pan a zoomed Thrums 12x16 in Chrome at a phone's size, with touch
  emulation, by drag and by pinch; record the frames and what goes wrong
  (stutter, lag behind the finger, jumps, a pan taken as a tap or a mark,
  pieces cut at the view's edge)
- [ ] 1.3 Measure frame times during a pan, and how much of each frame is the
  board's repaint
- [ ] 1.4 Send a subagent for prior art: how well-regarded web canvas apps
  and map viewers keep panning fluid (transform during the gesture,
  repaint after; momentum; edge clamping)
- [ ] 1.5 Write what was found and the fix into `proposal.md` and a
  `design.md`; ask the owner only about a change to how a gesture behaves

## 2. Make it fluid

- [ ] 2.1 Tasks written after 1.5
