## Next

4.4, on the `whirling` fixture, from design.md § "The sizes judged, and
Twiddle's draft (4.1)", which replaces Twiddle's earlier gap lists, and then
the sections on 4.2 and 4.3, which correct it. They say why Twiddle goes
ahead though the three games will miss two to one, and that 4.4 and 4.5 each
record their net lines. 4.4 also draws the block the cursor is on and the one
the mouse is over (`ui.hovered`), which 4.3 keeps and does not draw. To compare
a hint (decision 5), record the hand-written game through the `Game` contract
before it goes, and run the same test on the born one. `hint-gesture.test.ts`
is near its CI budget (§ "Marks a move carries off (3.4a)", its end), and
§ "Netslide's flip (3.5)" has what was not checked there. No question is open
for the owner: saves may break, game IDs and controls may not. `notes-4.4.md`
holds what a session that read for 4.4 and wrote no code learned (2026-12-04):
what the engine has, what to port from Twiddle's renderer, and the points
4.4 has to settle. None of it is built or verified by running it.

## 1. Sixteen

Each capability lands on a fixture of its own, with a plant for
`npm run probe`, its schema text and the guide a porter would look it up in.

- [x] 1.1 Draft Sixteen's `play:`, `id:`, `deal:` and `hint:` in design.md,
      after checking its gap list against the compiler. Verify: every gap
      has a key, and every formula parses.
- [x] 1.2 The start made by a number of random moves, the arrangement from
      1, and the target in the status bar. Verify: the fixture's deals are
      unfinished, and the planted defects fail its tests.
- [x] 1.3 The gesture that slides a line: the arrows, the drag, the keys and
      the cursor (design.md decision 3). Verify: its tests slide a line by
      each control, and a line with no legal slide has no arrow.
- [x] 1.4 The arrows, and tiles that go round the edge, drawn. Verify: the
      render tests, and a slide and its undo looked at in the browser.
- [x] 1.5 Solve placing the finished board (decision 1). Verify: a test for
      each scenario of its requirement.
- [x] 1.6 `slides`, with its distance and facts, the journeys its steps go
      on with, and a step kept by part of its slide. Verify: the fixture's
      hint, asked again after each move, finishes its boards.
- [x] 1.7 Sixteen flipped, its tests as data, and its spec delta: compared,
      counted and played as design.md § "Sixteen's flip (1.7)" says.

## 2. The change so far

- [x] 2.1 Record Sixteen's lines, what it used and its cost in design.md,
      and read the Netslide and Twiddle gap lists again against the engine
      it left. Verify: each gap is marked met or new at that commit.

## 3. Netslide

- [x] 3.1 Draft Netslide, and decide where its finished board comes from
      (decision 2). Verify: the recovered board compared with the deal's on
      dealt boards of every menu board, the counts in design.md.
- [x] 3.2 Its settings, the wire desc and the deal. Verify: descs and params
      strings from before the flip are read and written back unchanged.
- [x] 3.3 Its distance, and its facts for `slides`. Verify: the fixture's
      hint finishes boards that hold identical pieces.
- [x] 3.4 Wires, barriers, the source and power, drawn from the layer, the
      table and the view. Verify: the render tests, the fixture's own
      `play:` and `hint:`, and a look beside the hand-written game.
- [x] 3.4a The app's overlay leaves out the marks a move carries off or
      takes down (design.md § "Marks a move carries off (3.4a)"). Verify:
      frames of a hinted slide in the browser.
- [x] 3.4b `drawRaisedTile` paints its body opaque and nothing past it (1.7's
      3 pixels). Verify: row slides and their undos compared in Chrome, and
      Fifteen's and Sixteen's tiles looked at.
- [x] 3.4c A carried mark is the color of its words during the move (design.md
      § "A carried mark's color (3.4c)"). Verify: frames of a hinted move of
      Untangle in the browser, both schemes, beside Sixteen's.
- [x] 3.4d `movedMarks` draws the board whole twice a move (design.md § "Marks
      a move carries off (3.4a)", its end). Verify: the old way agrees on every
      game, and `hint-gesture.test.ts` is back in its budget.
- [x] 3.5 Netslide flipped, with the terms of words its steps need: compared,
      counted and played as design.md § "Netslide's flip (3.5)" says.

## 4. Twiddle

- [x] 4.1 Judge Netslide's size with Twiddle's, and draft Twiddle. Verify: as
      1.1.
- [x] 4.2 Variations, the finished board, the shuffle and Solve with turns,
      the settings and the desc, on the `whirling` fixture: compared with
      Twiddle's as design.md's section on it says.
- [x] 4.3 A block as the target, a move on each button, the hover and the
      fixed keys, on the fixture: compared with Twiddle's as design.md's
      section on it says.
- [ ] 4.4 Tiles that turn with their block, the cursor's and the hover's
      outline, the pivots and the hint's arrow. Verify: the render tests,
      and a turn each way looked at in the browser.
- [ ] 4.5 `stages`, with its facts. Verify: the fixture's hint, asked again
      after each move, finishes its boards.
- [ ] 4.6 Twiddle flipped. Verify: as 1.7, for Twiddle.

## 5. Judged

- [ ] 5.1 Judge the three by `docs/descriptions.md` § "Judging a family
      moved onto its description" in design.md, say why no new game was
      born or which was, and record what they showed in
      `describe-the-whole-catalog`'s gaps.md. Verify:
      `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
