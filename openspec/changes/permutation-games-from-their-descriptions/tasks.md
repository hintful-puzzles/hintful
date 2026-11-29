## Next

1.6, on the `rolling` fixture, which has its `play:` and `id:` but no `hint:`
yet. 1.5 built the Solve that places a board, and nothing compiles it yet:
the compiler is to write `play.places`, the planner's layer, where the
planner is `slides`, and `finishedLayers` with it. `positionParts` then has
the Solve, which `positionGame` takes before a planner's. The compiler is to
hold that layer to be the one a move assigns, as `shuffleBlock` does.
`tiles.ts` fills the arrow of a hint whose move is a line's slide. It marks
tiles, not squares, which 1.6 needs. `positionGame`'s call of `shuffled` is
run by no test until the fixture has a planner (1.6), and a hint's gesture
knows no slide until then. A fixture is looked at in the browser by
registering its `positionParts` in a game's place, for the look alone.
`engine/render/line-arrow.ts` is the arrow Sixteen, Netslide and the engine
draw. The order is Sixteen, Netslide, Twiddle (design.md § "Context"). No
question is open for the owner: saves may break, game IDs and controls may
not.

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
- [ ] 1.6 `slides`, with its distance and facts, the journeys its steps go
      on with, and a step kept by part of its slide. Verify: the fixture's
      hint, asked again after each move, finishes its boards.
- [ ] 1.7 Sixteen flipped, its tests as data, its help and any spec delta.
      Verify: the comparison of decision 5, its descs and params read and
      written back, `npm run flip -- sixteen`, `compare-cost --quick`,
      `npm run play-smoke -- sixteen`, and a game played by mouse, touch and
      keys, light and dark.

## 2. The change so far

- [ ] 2.1 Record Sixteen's lines, what it used and its cost in design.md,
      and read the Netslide and Twiddle gap lists again against the engine
      it left. Verify: each gap is marked met or new at that commit.

## 3. Netslide

- [ ] 3.1 Draft Netslide, and decide where its finished board comes from
      (decision 2). Verify: the recovered board compared with the deal's on
      dealt boards of every menu board, the counts in design.md.
- [ ] 3.2 Its settings, the wire desc and the deal. Verify: descs and params
      strings from before the flip are read and written back unchanged.
- [ ] 3.3 Its distance, and its facts for `slides`. Verify: the fixture's
      hint finishes boards that hold identical pieces.
- [ ] 3.4 Wires, barriers, the source and power, drawn from the layer, the
      table and the view. Verify: the render tests, and a board looked at in
      the browser beside the hand-written game.
- [ ] 3.5 Netslide flipped. Verify: as 1.7, for Netslide.

## 4. Twiddle

- [ ] 4.1 Draft Twiddle. Verify: as 1.1.
- [ ] 4.2 Variations from a board's settings, the finished board where
      values repeat, the block's size and the desc. Verify: the fixture is
      played with each variation on and off, and old descs load unchanged.
- [ ] 4.3 A block as the target, a move on each button, the hover and the
      fixed keys. Verify: a test of each on the fixture.
- [ ] 4.4 Tiles that turn with their block, with the pivots and the hint's
      arrow. Verify: the render tests, and a turn each way looked at in the
      browser.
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
