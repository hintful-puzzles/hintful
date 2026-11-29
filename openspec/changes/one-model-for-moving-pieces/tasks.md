## Next

2.3, pieces drawn (design.md § "Slide's draft", gap 5). `ui.held` (`HeldPiece`
in `journey.ts`) has the position at each place the piece can reach, so
`held.reach.get(held.at)` is the board to draw it on. The `hauling` fixture
draws its walls alone as a `pair` until there is a way to draw `pieces`. A
game that holds its pieces does not typecheck as a whole game yet
(`BornPosition`'s `gesture`): 2.4's planner lifts that, and its hint gives
the drag as its `gesture`. Nothing waits on the owner until 4.1, whose
dependency-mark options may go to them (design.md § "Open, for task 4.1").

Read first: design.md § "Decisions" 1 to 5 and § "Slide's draft" here, and
the archived `a-position-game-from-its-description` design.md § "Decisions",
whose board this adds to. Gap 7's table is not measured; 2.4 counts it
before anything rests on it.

## 1. The shape of a game of pieces

- [x] 1.1 Slide's draft, its nine gaps by concept, and where each of its
      modules goes (design.md § "Slide's draft (task 1.1)").

## 2. Slide, on the model

- [x] 2.1 A layer of pieces: a piece is the cells that hold its number, a
      move takes it whole, and its reach is a line of one compiled move
      (`journey.ts`, on the `hauling` fixture; `npm run probe` plants it).
- [x] 2.2 The hold gesture, by drag and by keyboard, one move a journey, with
      a cancel (`hold.ts`, on the `hauling` fixture; `npm run probe` plants
      it); and the `pieces` segment, which the fixture's `play:` needs.
- [ ] 2.3 Pieces drawn, with a held piece shown where it would land, and
      the hint's marks on a whole piece. Verify: render tests in both
      schemes at the smallest tile, and a look in the browser, where 2.2's
      hold is played for the first time.
- [ ] 2.4 The `at` and `number` segments, the deal and the full search, as
      capabilities.
      Verify: Slide's existing game IDs load, and the search is held to the
      compiled move, with its cost counted against today's.
- [ ] 2.5 Flip Slide, with its `slide` delta. Verify: compared with the
      hand-written game on the same boards, played in the browser by touch,
      mouse and keyboard, and the gate.

## 3. Slide's one-axis ruleset

- [ ] 3.1 The rule, in the compiled move and in the search alike
      (decisions 2 and 3). Verify: a test that a block is refused off its
      axis and an equal-sided one is refused every way, with the search
      held to the compiled move under the rule.
- [ ] 3.2 Its deal (decisions 4 and 5), presets and params code. Verify:
      every board of a seeded sample is solved both ways by the game's own
      search and needs the rule, its cost is counted, and every params
      string read today still reads the same.
- [ ] 3.3 Its hint and help page. Verify: the hint finishes a seeded sample
      of boards, and the ruleset is played in the browser.

## 4. The arrow game

- [ ] 4.1 Its spec, its description and its dependency mark. Search the
      chosen name for existing apps. Options for the mark go to the owner
      only where the better one is unclear. Verify: the spec validates.
- [ ] 4.2 Paths, and leaving at the edge, as engine capabilities. Verify:
      engine tests on a fixture: a blocked piece loses, undo takes it back,
      and a piece leaves whole or not at all.
- [ ] 4.3 Its deal: an acyclic "waits on", and no ray that meets its own
      body. Verify: a seeded sample is cleared in any clear order, and a
      planted cycle fails the check.
- [ ] 4.4 Its look, mark, hint, help page and credits. Verify: played on a
      large board with zoom, by touch, mouse and keyboard.

## 5. Judged

- [ ] 5.1 Record both games in `docs/descriptions.md` and in
      `describe-the-whole-catalog`. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
