## Next

2.10e onwards, the change's last game, then 3.1 and 3.2. For 2.10e: the
drawing reads `SQUARE` ring, outline and stripes marks, `ASKED_WIRE` and
`WIRE_SIDE`; the gesture takes an edit of one turn, one lock or one side.
For 2.10f: the
flip's description takes the `turning` fixture's `deal:` and `barriers`
setting. IDs to keep: `{w}x{h}[w][b{p}]d{e|u}`, no `d` Easy, `a` unused.
The size refusals (`state.ts` `validateParams`, `unreasonableRefusal`) and
the barriers' "N% barriers" label are still the flip's. Deals matched the
hand-written game's ID for ID on 55 of 56 seeds (2026-12-14, one walled
Unreasonable board apart); time 9x11 wrapping Unreasonable at the flip, its
uniqueness check running the whole ladder.
`born-game-cases.test.ts` ran at 117 of its 120 s file budget on
2026-12-14: with Net's cases, spread it (`docs/testing.md` § "A sweep too
long for one worker"), minding its one snapshot file.

## 1. Design

- [x] 1.1 The gap list and order against `de326444b`, in design.md
      (§ "The gap list (1.1)", § "Decisions" 1 to 5).

## 2. The games

Each its own commit, in design.md § "Decisions" 2's order: each capability
on a fixture first, with a plant for `npm run probe`, its schema text and
its guide; then the flip with its description's `play:`, `id:` and
`deal:`, cases, spec deltas, `npm run flip`, `play-smoke`,
`compare-cost --quick --times 12` (an unsettled board on 100 seeds),
`test:hint-sweeps`, and the guides updated for what it added. Each flip
reads its gap entry again against its tree and records how much of its
"expects to find built" it found. Subtasks are added as each game starts.

- [x] 2.1 Pearl born.
  - [x] 2.1a `play.trace`, on `threading` (Pearl 1). The flip writes the
        Controls paragraph (no `{{controls}}`) and looks at the frames.
  - [x] 2.1b A closed loop's and a full square's open edges read as none
        (2): `linesHeld`; `trace.loops` states the answer is one loop.
  - [x] 2.1c A loop grown as the deal (3): `sample.loop`, with `toward`.
        Hiding per value (4) is not built (see 2.1f).
  - [x] 2.1d `play.stones` (5), the loop's win wave (6), `play.lattice` (7,
        Pearl's `appearance` key). The flip looks at the frames in the app.
  - [x] 2.1e Carried lines in a step (8): `play.carries`, on `threading`,
        keep-track checked. The supplied terms move to 2.1f's flip.
  - [x] 2.1f The `d`-less ID (`unnamedTier: Easy`), then the flip. Black
        pearls all stay, and the loop leans to both colors (design.md § "What
        each flip changed for a player"). Found built: the edge answer.
- [x] 2.2 Path born.
  - [x] 2.2a `play.trace.takes` as a formula of the clues (Path 1), on
        `threading`.
  - [x] 2.2b Walls drawn on an edge board, `play.walls`, rim unwalled
        (Path 7), on `threading`.
  - [x] 2.2c A drag that draws the line ahead again (2): `play.trace.redraws`,
        `numbers` and `ordered`, on `mechanics/line-ahead.ts`.
  - [x] 2.2d Chain color, discs, red pieces and the win wave (8-11):
        `play.trace.numbered`, on `mechanics/line-chains.ts`. The flip looks
        at the frames, in both schemes.
  - [x] 2.2e Paths dealt (3): `sample.paths`, `generate/paths.ts`, the
        `chaining` fixture, which takes 2.2c's and 2.2d's tests.
  - [x] 2.2f The deal mends and strips the sample (4, 5): `deal/paths.ts`.
        Path's flip compares its deals' times with it.
  - [x] 2.2g Walls as wall runs (6, `wallRuns`), and a gap or an unpaired
        number refused (12) by `rules.numbers`, as "clues contradict": the
        flip lists that wording change.
  - [x] 2.2h The flip. Also needed: a choice's `bounds.tiers` `none`, thin
        tried edges, the plan along a number's line, walls `#` in text.
        Found built: the line, readings, disc and wave.
- [x] 2.3 Tracks born. Its rail drag was found built, as the edge verbs'
      sweep (`buttons.ts`, `Sweep.reaches`), not `play.trace`.
  - [x] 2.3a A mark on a square beside an answer on the edges (gaps 1, 2):
        `play.squares`, on `flagging`.
  - [x] 2.3b What the marks and lines settle (5, 14): `play.lines`, moved out
        of `play.trace`. A cross over a line stays the player's, which
        upstream refused: list it at 2.3h.
  - [x] 2.3c The drags (3, 4), `fill/square-drag.ts`: a click acts on its
        release, as in Tracks.
  - [x] 2.3d Sides dealt as givens (6, 10): `play.lifted`, a stream's
        `alphabet` and a line number's `ends`, on `laying`.
  - [x] 2.3e The drawing (7-9, 13): `paint: rail`, exits and their line
        numbers read off `ends`, the win along the line, a bar on a blocked
        side.
  - [x] 2.3f Walk roles stated (12): a technique's `asked: first | last`,
        carried by the compiled ladder and read by `ladderWalk`, which takes
        no roles from a caller. Tracks' description states them.
  - [x] 2.3g The deal (11): `sample.walk` (`generate/rim-walk.ts`, which the
        hand-written generator now walks with), a hidden kind `added`
        (`fill/deal/add.ts`) and the flag `written: offAlone`, on `laying`.
  - [x] 2.3h The flip. What a player sees differently is in design.md, and
        what it found in the engine in its commit.
- [x] 2.4 Wordtrail born. Read against the tree 2026-12-13: the directed rules
      are already in `mechanics/line-drawing.ts` (gap 2), and nothing else of
      its entry is on the born board.
  - [x] 2.4a Lines that run one way (2, 3): `play.trace.back`, on `flowing`.
        The flip looks at the arrows and the start ring in the app.
  - [x] 2.4b The trail clue: `deal.spelled`, read as a board loads, on
        `spelling`, which is undealable until 2.4c's deal.
  - [x] 2.4c The deal (`sample.words`) and desc (`repeated`, `letterRuns`),
        with a rule holding the lengths to `words`, on `spelling`. The flip's
        size refusal is `words`' `noBoard`, its wording the engine's.
  - [x] 2.4d Pieces of line filling word boxes beneath the board (4, 5):
        `play.boxes`, on `spelling`, spelled letters drawn as capitals.
        The flip looks at the frames.
  - [x] 2.4e The dictionary as a reference over the enumerated clue (10):
        `play.dictionary`, on `spelling`.
  - [x] 2.4f The flip: word terms (`spells`) with each step's `reference`,
        and what the app showed missing (design.md § "What each flip changed").
- [x] 2.5 Spokes born: a board of hubs, drawn and aimed by its own modules,
      on the `hubbing` fixture and then the flip.
- [x] 2.6 Bridges born. A board of spans is drawn and aimed by its own modules
      beside the square ones, and its hint walks `describedEdgeHint`.
  - [x] 2.6a The board of spans (gaps 1-4, 7): `play.spans`, its readings,
        Solve and the mistake check, on a `spanning` fixture.
  - [x] 2.6b Its drawing, input, text and preferences (5, 6, 8), after the
        deal of 2.6d (10): a fixture with no deal builds no game.
  - [x] 2.6c Its hint steps, keep-track and gesture (9): `spans-hint.ts`. A
        step that limits is untried, the fixture's techniques none lowering.
  - [x] 2.6d The deal that grows islands (10), the settings and the desc's
        grammar, on the fixture: `engine/generate/islands.ts`
        (`sample: { spans }`). Boards no tier deals are `deal.unreached`.
  - [x] 2.6e The flip: `deal.unreached`, unbounded sizes, number fields.
- [x] 2.7 Signpost born. Read against the tree 2026-12-13: the answer is a
      cell value (a distance along the arrow), so a move is the fill
      board's `set`, and `to`, `chain()` and the search tier are met.
  - [x] 2.7a `value.to` exported by the compiler; the numbers and letters
        derived from chains, and the links between consecutive numbers the
        board makes (gaps 3, 6, 7), on a `stringing` fixture.
  - [x] 2.7b The trail deal and its strip (1), and a desc of an optional
        number and a letter a square (2).
  - [x] 2.7c Drawing, drag and keyboard linking and unlinking, preview,
        text, win flash (4, 5, 8-10), in modules of their own as the
        hubs' and spans' are.
  - [x] 2.7d The hint: the technique's `says` states `rivals` and `why`;
        the arrow marked apart from the square, keep-track, gesture (11).
  - [x] 2.7e The flip, cases from its tests and a look in the app; what it
        found and changed is design.md § "What each flip changed for a player".
- [x] 2.8 Ascent born. Read against the tree 2026-12-13: the ladder, rules,
      callouts and hint words run from the description; the board, deal, ID,
      drawing, input and hint planner (design.md § "Decisions" 6) do not.
  - [x] 2.8a A wide domain on the fill board (gap 1): values `Int16Array`,
        compiled `domainHolds` and `domainMost`, `WideCellMarks`, and
        `play.sequence` naming the given numbers, on a `winding` fixture.
  - [x] 2.8b The deal (gap 2): `sample.tour`, numbers as a `stream` apart
        `_`, a wide `aux`, on `winding`. Walled squares came with 2.8c;
        Ascent's ladder is timed at 2.8h (the fixture's 9x9: under 40 ms).
  - [x] 2.8c Shapes a setting gives: `space.grid.outline`, walls as capital
        runs and a size off the clues, on `winding` (gaps 4, 5's walls). The
        rim's numbers go with the arrows at 2.8d.
  - [x] 2.8c2 The ID's mode letter (gap 6), on `winding`. Ascent's flip states
        its codes (`mundefined` read as `R`), `lacksTier` and Edges' least size.
  - [x] 2.8d Numbers moved out to rim arrows by a matching (gap 3):
        `deal.move` and a stream's `rim` kind, on `winding`.
  - [x] 2.8e Drawing (gaps 7, 8): `fill/sequence-render.ts`, on `winding`.
        What input holds (candidates, typed numbers, drawn lines) is 2.8f's.
  - [x] 2.8f Input (`fill/sequence-input.ts`, gaps 9, 10, 12; no `Ui` codec,
        the saved positions being read off the board). The flip lists that a
        number dragged from an arrow is written on its line, no arrow drawn.
  - [x] 2.8g The hint planner, `fill/sequence-hint.ts`, on `winding`. It
        matched Ascent's hand-written one step for step (2026-12-14), so the
        flip copies Ascent's `steps` unchanged.
  - [x] 2.8h The flip (design.md § "What each flip changed for a player"),
        `keep` holding both shown ends.
- [x] 2.9 Loopy born. A board on a tiling is a board beside the square ones,
      as spans and hubs are: it holds its `Grid`, `spaceOf` gives
      `tilingSpace` of it, and modules of its own draw and aim it.
  - [x] 2.9a The board on a tiling (gaps 1, 4, 5): its `Grid`, the grid
        type as a size choice, the desc `<grid>_<clues>`, answer check,
        Solve and mistakes, on the `tessellating` fixture.
  - [x] 2.9b The deal (gap 6): `generate/patch.ts`, `sample.loop` over a
        tiling's faces and `fill/deal/patches.ts`. What it leaves the flip is
        at 2.9g.
  - [x] 2.9c Drawing and text: `fill/tiling-render.ts`, no note marks yet.
        2.9g lists its "Clues left" line and the square tiling's boxed text.
  - [x] 2.9d Input (gaps 2, 3, 9, 10), in `fill/tiling-input.ts` and
        `tiling-aid.ts`; the hint's marks and gesture came with it (2.9f).
  - [x] 2.9e Candidate notes on angles and edge pairs (gap 7): `play.noted`,
        `fill/tiling-notes.ts` and `tiling-notes-render.ts`. Their frames are
        looked at in the app at 2.9g.
  - [x] 2.9f The hint (gaps 7, 8): `play.reasoning`, `fill/tiling-walk.ts`
        and `tiling-hint.ts`, notes' gestures, rings and cited notes
        (design.md § "Decisions" 7). The fixture carries Loopy's ladder.
  - [x] 2.9g The menu's "More..." group (gap 4) and the flip (design.md
        § "What each flip changed for a player").
- [ ] 2.10 Net born. Read against the tree 2026-12-14: the answer is on the
      sides, so a side note is the fill board's `set`; the pieces' turning and
      locks are state beside it, read with the notes and walls (`solver.ts`
      `recordedMarks`). The board is modules of its own (`fill/turning-*.ts`)
      on a `turning` fixture, under `play.turns`, its code the hand-written
      game's, said over the description's names.
  - [x] 2.10a The board (gaps 1-3, 5, 6): `play.turns`, `fill/turning.ts`,
        the `turning` fixture. The barrier rate goes with the deal.
  - [x] 2.10b The deal and search (7, 8): `sample.turned`
        (`fill/deal/turned.ts`), on `turning`; the rewiring and scrambling
        moved to the engine, where the hand-written generator takes them.
  - [x] 2.10c The drawing (9): `fill/turning-render.ts`, the view in
        `ui.turns`, marks `ASKED_WIRE` and `WIRE_SIDE`, no text copy.
        Its frames are looked at in the app at 2.10f.
  - [x] 2.10d The input (10): `fill/turning-input.ts`. The flip drops
        Net's `noteVerbs` case from `drag-marks.test.ts`, the fixture's test
        holding the sweep.
  - [ ] 2.10e The hint (11): `explain.ts` and `hint.ts` as engine modules, the
        description naming which techniques give which reason.
  - [ ] 2.10f The flip.

## 3. Judged

- [ ] 3.1 The family judged, in design.md § "The figures (3.1)".
- [ ] 3.2 Archive with the last commit; mark the route's task 1.4 done.
