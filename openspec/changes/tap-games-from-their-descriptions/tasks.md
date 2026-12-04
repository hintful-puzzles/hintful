## Next

1.6, Flood flipped, from design.md § "Flood's draft (1.1)" and the "What
1.N built" notes after it, which say where the draft changed. Its desc keys
are the `pouring` fixture's, from the corner and three ahead. Say with the
flip what the player sees differ: the short params form writes `c`, a lost
board takes no fill and its hint refuses, and `GAME_OVER`'s comment, which
still says Flood plays on. design.md has no § "Flood's flip (1.6)", which
1.6 names: write it first, from decisions 5 and 6 and § "Risks".

## 1. Flood

Each capability lands on a fixture of its own, with a plant for
`npm run probe`, its schema text and the guide a porter would look it up in.

- [x] 1.1 Draft Flood in design.md against the compiler, and measure the
      compiled fill (decision 1). Verify: every gap has a key and parses.
- [x] 1.2 The free-values segment, a size the desc writes, and a count
      left blank. Verify: Flood's fixture descs and params strings read and
      written back unchanged (design.md § "What 1.2 built").
- [x] 1.3 The count on the board in the status bar, `lose`, and the defeat
      blink. Verify: its tests, and a lost board in the browser.
- [x] 1.4 `draw: colors` with its bounds, and the cursor on a tile. Verify:
      the render tests, and the board beside the hand-written game in both
      schemes (design.md § "What 1.4 built").
- [x] 1.5 `looks`, its Solve, and the deal that runs it for the limit
      (`deal.random`, `deal.limit`, the setting `extra`), on `pouring`
      (design.md § "What 1.5 built").
- [ ] 1.6 Flood flipped, its tests as data, and its spec delta: compared,
      counted and played as design.md § "Flood's flip (1.6)" says.

## 2. The change so far

- [ ] 2.1 Record Flood's lines, what it used and its cost in design.md,
      and read Same Game's gap list again against the engine it left.
      Verify: each gap is marked met or new at that commit.

## 3. Same Game

- [ ] 3.1 Draft Same Game, and measure the compiled removal against
      `solver.ts`'s (decision 1). Verify: as 1.1.
- [ ] 3.2 Its settings, the comma segment, and the score on the board.
      Verify: as 1.2.
- [ ] 3.3 The press that selects first, the other button, the wrapping
      cursor and the status bar's selection. Verify: its tests press,
      remove and let go by each control.
- [ ] 3.4 `bounds: joined`, the selected tile, the stuck flash and the timer
      held. Verify: the render tests, and the board beside the hand-written
      game in both schemes.
- [ ] 3.5 `deal.backward`. Verify: every dealt board is cleared by the
      planner, on every menu board.
- [ ] 3.6 `clears`, its rival judging and its facts. Verify: the fixture's
      hint, asked again after each move, finishes its boards.
- [ ] 3.7 Same Game flipped. Verify: as 1.6, for Same Game.

## 4. Judged

- [ ] 4.1 Judge the two by `docs/descriptions.md` § "Judging a family moved
      onto its description" in design.md, say why no new game was born or
      which was, and record what they showed in `describe-the-whole-catalog`'s
      gaps.md. Verify: `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
