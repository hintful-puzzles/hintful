## 1. The engine's question

- [x] 1.1 `InputSession.dragAddsNothing`, on a scratch session; `Midend`,
  the worker surface and `Puzzle` pass it on
- [x] 1.2 Tests: Solo's and Light Up's drags add nothing, Mosaic's paints and
  Thrums' marks; asking leaves
  every game's board, `Ui` and history as they were (a cross-game guard over
  the registry)

## 2. The view

- [x] 2.1 `board-view.ts`: where a line from the press leaves the view
- [x] 2.2 `view-interactive.ts`: past the threshold on a zoomed board, ask;
  hold the events meanwhile; pan with the press canceled, or hand them on. A
  declined press pans at once. A second finger takes over a one-finger pan
- [x] 2.3 Tests in `view-interactive.test.ts` for both answers, a release
  while asking, and a fitted board

## 3. Check

- [x] 3.1 In the browser, zoomed, at a phone's size: Thrums pans with one
  finger where no thread is in reach, marks from thread to thread, and still
  pulls a thread on a tap; Light Up still puts a bulb; Bridges
  still builds from an island and pans from water; a mouse drag likewise
- [x] 3.2 Help: the controls page that says how to pan
