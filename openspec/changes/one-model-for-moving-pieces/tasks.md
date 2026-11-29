## Next

4.2, paths and leaving at the edge, for the arrow game, which is Thrums. It
takes its genre's mechanics only: its name, look and boards are its own.

Read first: `specs/thrums/spec.md`, and design.md § "The arrow game is
Thrums", whose gaps 1 to 4 are this task's. Its draft has not been compiled.
Then the archived `a-position-game-from-its-description` design.md
§ "Decisions", whose board this adds to.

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
- [x] 2.3 Pieces drawn, with a held piece shown where it would land, and
      the hint's marks on a whole piece (`position/pieces.ts`;
      `npm run probe` plants it; gap 5 says what was played).
- [x] 2.4 The `at` and `number` segments, the deal and the full search, as
      capabilities, on the `hauling` fixture (`npm run probe` plants them;
      gaps 4 and 6 to 8 say what was compared and counted).
- [x] 2.5 Slide flipped, with its `slide` delta (design.md § "What the flip
      was compared with" says what was compared, counted and played).

## 3. Slide's one-axis ruleset

- [x] 3.1 The rule, a guard on `shift` (`slide.cases.yaml`), with the search
      held to it under each ruleset (`journey-search-games.test.ts`).
- [x] 3.2 Its deal, presets and params code (`scatter.ts`, `deal.starts`;
      design.md § "The Lengthwise ruleset": what was sampled and counted).
- [x] 3.3 Its hint, over a seeded sample (`slide.cases.yaml`), and its help
      page, with the ruleset played by mouse, touch and keyboard.

## 4. The arrow game

- [x] 4.1 Its name, its spec, its mark decided, and its rules drafted with
      the gaps by concept (design.md § "The arrow game is Thrums"). The
      description's file is 4.4's, which has all it names.
- [ ] 4.2 Paths, and leaving at the edge, as engine capabilities (gaps 1 to
      4), with their `moving-pieces` delta. Verify:
      engine tests on a fixture: a blocked piece loses, undo takes it back,
      and a piece leaves whole or not at all.
- [ ] 4.3 Its deal: an acyclic "waits on", and no ray that meets its own
      body. Verify: a seeded sample is cleared in any clear order, and a
      planted cycle fails the check.
- [ ] 4.4 Its description, compiled, with its look, mark, hint (gaps 5 to
      7), help page and credits. Verify: `npm run game -- thrums`, and
      played on a large board with zoom, by touch, mouse and keyboard.

## 5. Judged

- [ ] 5.1 Record both games in `docs/descriptions.md` and in
      `describe-the-whole-catalog`. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
