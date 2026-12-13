## Next

Wordtrail (2.4), split below: 2.4d is next.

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
- [ ] 2.4 Wordtrail born. Read against the tree 2026-12-13: the directed rules
      are already in `mechanics/line-drawing.ts` (gap 2), and nothing else of
      its entry is on the born board.
  - [x] 2.4a Lines that run one way (2, 3): `play.trace.back`, on `flowing`.
        The flip looks at the arrows and the start ring in the app.
  - [x] 2.4b The trail clue: `deal.spelled`, read as a board loads, on
        `spelling`, which is undealable until 2.4c's deal.
  - [x] 2.4c The deal (`sample.words`) and desc (`repeated`, `letterRuns`),
        with a rule holding the lengths to `words`, on `spelling`. The flip's
        size refusal is `words`' `noBoard`, its wording the engine's.
  - [ ] 2.4d A piece of line colored by the list slot it fills, and the word
        boxes beneath the board filled from the drawn lines (4, 5).
        Read on 2026-12-13: what to reproduce is `wordtrail/render.ts`'s
        `piecesOf`, `listedRoots` and `drawList` (a piece is a word where its
        lines run as a `trail` record does; slots are the lengths ascending,
        filled by the pieces in reading order; a slot's color is its own on
        the board and in the boxes). The fill board draws beneath itself
        through `metrics.beneathAt` and `depthOf` (`fill/render.ts`).
  - [ ] 2.4e The dictionary as a reference over the enumerated clue (10).
  - [ ] 2.4f The flip, its hint's word terms stated as terms (9).
- [ ] 2.5 Spokes born.
- [ ] 2.6 Bridges born.
- [ ] 2.7 Signpost born.
- [ ] 2.8 Ascent born.
- [ ] 2.9 Loopy born.
- [ ] 2.10 Net born.

## 3. Judged

- [ ] 3.1 The family judged, in design.md § "The figures (3.1)".
- [ ] 3.2 Archive with the last commit; mark the route's task 1.4 done.
