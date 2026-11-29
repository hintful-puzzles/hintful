## Next

3.4a and 3.4b, two defects 3.4's look in the browser found, each in shared
code and its own commit; then 3.5. All that Netslide needs but the terms of
words is built on the `wiring` fixture: its settings, desc and deal
(design.md § "Netslide's settings, desc and deal (3.2)"), its finished board,
distance and facts (§ "Netslide's finished board, distance and facts (3.3)")
and its drawing (§ "Netslide's drawing (3.4)"). Each has what differs from the
draft, what was compared and what was not, and its net lines, which have
passed the 1,300 guessed: judge Netslide and Twiddle together before
Twiddle's draft. Netslide is drafted in § "Netslide's draft (3.1)", with each
new key, what comes from what is stated and the differences at its flip.
§ "After Sixteen (2.1)" has the lines the engine may still gain, and what
Twiddle still needs, which replaces its gap list. To compare
a hint (decision 5), record the hand-written game through the `Game` contract
before it goes, and run the same test on the born one. The order is
Sixteen, Netslide, Twiddle (design.md § "Context"). No question is open for
the owner: saves may break, game IDs and controls may not.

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
- [ ] 3.4a The app's overlay of a hint's marks (`hint-presentation.ts`,
      `view.ts` `showHintColors`) is measured at rest and stays where it was
      while the hinted move plays, so a ring that rides its piece is seen
      twice. Seen in the hand-written Netslide and on `wiring`; read from the
      code, it is every game whose marks ride (`docs/hints-marks.md` § "Marks
      on tiles vs marks on cells"). The words' colors must not change while
      it is away. Verify: frames of a hinted slide in the browser.
- [ ] 3.4b `drawRaisedTile` paints its tile opaque and inside its body. Its
      two antialiased triangles have no ground under them, so a repaint
      blends onto the last one: 1.7's 3 pixels, which every row slide of
      Sixteen and its undo leave (12 of 12, at 4 window sizes; 0 of 8 column
      slides). In a scratch copy, a clip to `body` and a rect of `lowlight`
      under the bevel left none (10 slides, 2 sizes, with 6 of 10 differing
      before). Verify: the same slides, and the other games' tiles looked at.
- [ ] 3.5 Netslide flipped, with the terms of words its steps need (3.1).
      Verify: as 1.7, for Netslide.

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
