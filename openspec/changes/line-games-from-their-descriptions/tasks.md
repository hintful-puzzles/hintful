## Next

2.1f: Pearl's flip (the `d`-less ID is built: `unnamedTier`).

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

- [ ] 2.1 Pearl born.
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
  - [ ] 2.1f The `d`-less ID (9, built: the flip says `unnamedTier: Easy`),
        then the flip. It hides any pearl, and
        keeps that only if its boards' black and white counts hold up beside
        HEAD's; it times the loop's lean, a formula where the hand-written
        one kept flat arrays. Its hint:
        - `carries` for `blackRunsOn` and a `whiteRunsOn` stated below
          `square`, replacing `runs`, `through`, `several`, `runsOn`, `all`.
        - `across` and `blocked` need rows, which a tiling has none of: state
          them once Pearl's space is a grid with edges.
        - `board`, `line`, `pearlOff` as formulas (`|edges(c)| < 4`, a side
          of `k` that `turnFits` with no value 2, the pearls off the piece
          shown), `across` and `blocked` by `row()`.
        - Compare the step sentences and moves with HEAD's over a few
          hundred dealt boards, captured before the change.
- [ ] 2.2 Path born.
- [ ] 2.3 Tracks born.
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
