## Next

4.4b3: design.md § "The gaps, by concept", gap 5, says what was found for the
marks, and what 4.4b and 4.4b2 built (`waits.ts`, the move `{ wait, on }`;
`wait-input.ts`, the `Ui`'s `picked` and `pressed`). Then 4.4d, each its own
commit, and 4.4, Thrums itself. It takes its genre's mechanics only: its
name, look and boards are its own.

Read first: `specs/thrums/spec.md`, and design.md § "The arrow game is
Thrums", with § "The deal of paths" for what 4.3 built: `deal.lay` names the
definition of the way out, which is the relation a mark claims, and
`leavingLine` is the line Solve plays. Thrums' draft has not been compiled;
its `snag` is `{ blank: snag }` in the `id`.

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
- [x] 4.2 Paths, and leaving at the edge, as engine capabilities (gaps 1, 2
      and 4, and the rule of gap 3), with their `moving-pieces` delta, on the
      `departing` fixture (`paths.test.ts`; `npm run probe` plants it).
- [x] 4.2a The drawing of gap 3: a `draw` of paths, each followed whole out
      over the edge and back on an undo (`path-draw.ts`, on the `departing`
      fixture; `npm run probe` plants it; gap 3 says what was looked at).
- [x] 4.3 Its deal, the refusal of a board that cannot be emptied, and a
      `blank` segment, on the `departing` fixture (`npm run probe` plants
      the deal; design.md § "The deal of paths").
- [x] 4.4a The status bar's count of the paths left (gap 7), on the
      `departing` fixture (`paths.test.ts`; `npm run probe` plants it).
- [x] 4.4b Marks between two paths (gap 5), on the `departing` fixture: in
      the state, with their moves and mistakes, and a board with no solution
      refused in its words (`waits.test.ts`; `npm run probe` plants it).
- [x] 4.4b2 Their input: the drag, the two presses of the right button or
      Space, the pull on the release, and `ignoresSecondaryButton` left out
      (`wait-input.test.ts`; `npm run probe` plants it).
- [ ] 4.4b3 Their drawing: the knots, and the lines of one path, a hint or a
      mistake. Verify: its tests, with `npm run probe` planting it, and the
      fixture's frames looked at.
- [x] 4.4c Solve's line (gap 6), on the `departing` fixture
      (`paths.test.ts`; `npm run probe` plants it).
- [ ] 4.4d The planner that follows the relation (gap 6), on the `departing`
      fixture, once 4.4b has its marks. Verify: its tests, with
      `npm run probe` planting it.
- [ ] 4.4 Its description, compiled, with its look (a snag's included, which
      nothing draws yet), mark, hint, help page and credits.
      Verify: `npm run game -- thrums`, and played on a large board with
      zoom, by touch, mouse and keyboard, in the light and dark schemes.

## 5. Judged

- [ ] 5.1 Record both games in `docs/descriptions.md` and in
      `describe-the-whole-catalog`. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
