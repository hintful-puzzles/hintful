## Next

Tracks (2.3), at 2.3g, the deal. The drawing (2.3e) is on the `laying`
fixture, which holds Tracks' shape of board and whose exits only an ID puts
there until that deal.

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
- [ ] 2.3 Tracks born. Read against the tree 2026-12-13: its rail drag is
      the edge verbs' sweep (`buttons.ts`, `Sweep.reaches`), not
      `play.trace`, so its line is found built there; gap entry 4 needs no
      second line drawing.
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
  - [ ] 2.3g The deal (11): a track walked rim to rim through every line,
        detoured round a refused clue, givens added while the ladder
        progresses and then stripped. The consecutive-ones flag comes with
        it, the deal being what reads it: a deal flag, default on, whose
        letter `o` is written alone where it is off (Mosaic's `written: off`
        writes `o0`).
  - [ ] 2.3h The flip. An ID with two exits on columns, or on rows, is to
        be refused by the description's rules. Set
        against Tracks' own (2.3e left these): a cited side on the board's
        rim has no mark (`SIDE` names edges alone), the text copy shows no
        exit and puts the columns' numbers below, and a marking drag previews
        without upstream's add and remove colors. A counted row's number is
        hatched with its row, not recolored (a recolored one looked
        dark in the app, though the board canvas held the hint color; the
        `hint-colors` layer over it is the likely cause).
- [ ] 2.4 Wordtrail born.
- [ ] 2.5 Spokes born.
- [ ] 2.6 Bridges born.
- [ ] 2.7 Signpost born.
- [ ] 2.8 Ascent born.
- [ ] 2.9 Loopy born.
- [ ] 2.10 Net born.

## 3. Judged

- [ ] 3.1 The family judged, in design.md § "The figures (3.1)".
- [ ] 3.2 Archive with the last commit; mark the route's task 1.4 done.
