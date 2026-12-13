## Next

2.2e: the paths dealt, with the fixture 2.2c's wiring is tested on. 2.1,
2.2a and 2.2b are done.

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
- [ ] 2.2 Path born.
  - [x] 2.2a `play.trace.takes` as a formula of the clues (Path 1), on
        `threading`.
  - [x] 2.2b Walls drawn on an edge board, `play.walls`, rim unwalled
        (Path 7), on `threading`.
  - [ ] 2.2c A drag that replaces the line ahead, over numbered chains
        (Path 2). The concept is `mechanics/line-ahead.ts`, which Path
        uses. Left: the fill board's `play.trace` names the clue kind the
        lines are numbered by, and the size that says they run in order
        (`step`), and hands `lineAhead` to `LineRules.restarts`; tested on
        2.2e's fixture, which threading's counts are not.
  - [ ] 2.2d Chain color (9), the clue disc over line ends filled when its
        chain is whole (8), the live error over a whole piece (10; read what
        `breaches` already does first), the win wave along the lines (11).
  - [ ] 2.2e Paths dealt: joined paths and a backbite Hamiltonian path
        (3). A new fixture for chained paths starts here, and takes 2.2c's
        and 2.2d's tests if they are built without one.
  - [ ] 2.2f The deal mends and strips the sample (4) and the walls (5).
  - [ ] 2.2g IDs: walls as wall runs after a comma (6), and a desc refused
        for a gap or an unpaired number (12).
  - [ ] 2.2h The flip. The `supplied` terms of `forced`, `pairBreaks` and
        `weighed` (`path/hint.ts`, whose `why` reads each ruled-out pair's
        break) and the plan's continuity along a number's line
        (`numbersRead`) need an answer here.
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
