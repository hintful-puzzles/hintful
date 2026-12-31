# Credits

Hintful Puzzles (repository `hintful`) has its own engine and its own games, and
it began with other people's: many of its puzzles were first ported from the
collections below, and its shell from a web app. This file is a thank-you to the people
whose work this project stands on. The legal terms of reuse are in [`LICENSE.md`](./LICENSE.md);
this file is the graceful gesture.

## Simon Tatham's Portable Puzzle Collection

The first games here were ports of Simon Tatham's, and without them this project
would not have started.
The collection is roughly forty puzzles, decades of careful design and
implementation, MIT-licensed, and still actively maintained.

- Source: <https://git.tartarus.org/?p=simon/puzzles.git>
- Mirror / website: <https://www.chiark.greenend.org.uk/~sgtatham/puzzles/>
- Contributors: see
  [`licenses/sgt-puzzles-LICENSE`](./licenses/sgt-puzzles-LICENSE) for the
  canonical list (Simon Tatham plus a long roster of contributors).

This repository used to carry a `puzzles/` subtree of upstream's C sources,
read as a reference while porting. The C is gone (`retire-c-engine`). Of the
help material it was left holding, the per-puzzle overview text was adopted
into this project's own pages, each in its game's description
(`src/games/<id>/<id>.description.yaml`), keeping
Simon's words (`retire-the-upstream-help-tree`); the long-form desktop manual
was deleted rather than served, because it documents his desktop builds and not
this app. The MIT notice is preserved verbatim in [`licenses/`](./licenses) to
honor the obligation.

## Third-party puzzles: `puzzles-unreleased` by Lennard Sprong (x-sheep)

Thirteen of the games here — ABCD, Ascent, Boats, Bricks, Clusters, Mathrax,
Number Fill-In, Rome, Salad, Seismic, Spokes, Sticks and Subsets — are ports of
Lennard Sprong's `puzzles-unreleased`, a collection of contributions to
Simon Tatham's puzzles written over more than a decade and MIT-licensed.
Their in-app help pages, in each game's description, are adapted from
the documentation shipped with that project.

- Source: <https://github.com/x-sheep/puzzles-unreleased>
- Copyright © 2011–2025 Lennard Sprong. License:
  [`licenses/puzzles-unreleased-LICENSE`](./licenses/puzzles-unreleased-LICENSE).

## Where the app's shell began: `puzzles-web` by Mike Edmunds

The PWA shell — Vite + Lit + Web Awesome, Comlink-wrapped WASM worker,
Embind/`webapp.cpp` frontend adapter, the drawing/JS bridging that
replaced upstream's Emscripten glue, and much else — is Mike Edmunds'
work in [`puzzles-web`](https://github.com/medmunds/puzzles-web). This
project forked from there and pushed the TS/WASM seam progressively deeper
into the C code until no C was left; the shell it inherited is still the
shell it ships.

- Source: <https://github.com/medmunds/puzzles-web>

## Word lists

The word games' answers and accepted guesses (`src/engine/generate/word-list/data.ts`,
built by `scripts/word-list.ts`) come from three lists:

- **SCOWL** by Kevin Atkinson, the accepted words and how common each is.
  <https://github.com/en-wl/wordlist>; notice:
  [`licenses/scowl-LICENSE`](./licenses/scowl-LICENSE).
- **12dicts** by Alan Beale, whose 2of12 list of headwords chooses the
  answers. Public domain. <http://wordlist.aspell.net/12dicts/>
- **List of Dirty, Naughty, Obscene, and Otherwise Bad Words** (LDNOOBW),
  used to keep words out of the answers; none of it ships. CC BY 4.0.
  <https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words>

## Ideas from other projects

Where a technique here came from someone else's work, it is credited in the
code that uses it and listed here.

- **Plugs and fixed ends in Knots**: carrying each rope's ends to sockets of its
  own is the goal of phone games such as "Plug Em All" and "Untie Tangled Wires
  Puzzle", and ends that cannot be moved are the pins of Rollic's
  [Twisted Tangle](https://rollic.helpshift.com/hc/en/11-twisted-tangle/faq/559-what-are-the-obstacles).
  In `src/engine/position/hooked-ropes/task.ts`.
- **Norinori's domino placement**: the `dominoes` sample packs its dominoes
  by taking one away and filling the grid again, which is how
  [sen-ltd/norinori](https://github.com/sen-ltd/norinori) (MIT) places
  them, and the measurement there that density decides how often a board
  comes right. In `src/engine/fill/sample.ts`.
- **Fourfold** is LITS, a puzzle of Nikoli's. Its boards are dealt pieces
  first, a region grown round each where it leaves the fewest ways to lay a
  piece, and only clear squares moved between regions after, as
  [sen-ltd/lits](https://github.com/sen-ltd/lits) (MIT) does. In
  `src/engine/fill/deal/tetromino-regions.ts`.
- **Two fingers zoom and pan the board, and drop a stroke they interrupt**:
  as in [Chris Boyle's Android port](https://github.com/chrisboyle/sgtpuzzles).
  The idea only. In `src/puzzle/main/two-fingers.ts`.
- **A zoomed board pans only as far as shows the cursor or the hint, with a
  margin**: as `panInside` does in [Leaflet](https://leafletjs.com/), and
  Chris Boyle's Android port for its cursor. The idea only. In
  `src/puzzle/main/board-view.ts`.
- **A Lengthwise board starts as far from its finish as its blocks can get**:
  as [Michael Fogleman](https://www.michaelfogleman.com/rush/) picks the
  boards of his sliding-block database. The idea only. In
  `src/engine/position/scatter.ts`.
- **A board of paths is emptied by taking off any path that can leave**: no
  search is needed, since a clear way out stays clear, as
  [goarrows](https://github.com/sergev/goarrows) (MIT) notes of its solver.
  The idea only. In `src/engine/position/paths.ts`.
- **Pentominoes** is Pentominous, which Grant Fikes created in 2013 and
  [GMPuzzles](https://www.gmpuzzles.com/blog/pentominous-rules-info/) first
  published. The rules only; no board of theirs is used. In
  `src/games/pentominoes/pentominoes.description.yaml`.
- **Bypass** is Yajilin, a puzzle of [Nikoli](https://www.nikoli.co.jp/en/puzzles/yajilin/)'s.
  The rules only; no board of theirs is used. Its deal draws the loop first and
  asks that it be the only one round its gaps before it chooses a clue, as the
  generator of [JoshMermel/yajilin](https://github.com/JoshMermel/yajilin) (MIT)
  does, whose board also shades by a click and draws by a drag. The ideas only.
  In `src/engine/fill/deal/gaps.ts`.
- **Backstop** is the puzzle of the board game Ricochet Robots, by Alex
  Randolph. The rules only; no board of its is used. Its hint's search is
  steered by the moves the marked piece would need if it could stop anywhere,
  as [fogleman/Ricochet](https://github.com/fogleman/Ricochet), a solver of the
  board game, is. That the other pieces' help forms a tree on nearly every
  board, which is why a line can be told backward from its target, was found by
  Hula, Adamczyk and Janota ("Fast Heuristic for Ricochet Robots", ICAART
  2023). The ideas only. In `src/engine/position/movers-search.ts` and
  `src/engine/position/movers-deal.ts`.
- **Lamps** is satisfiability solved by resolution, the rule that joins two
  clauses that disagree on one variable into a third, which John Alan Robinson
  named ("A Machine-Oriented Logic Based on the Resolution Principle", Journal of
  the ACM, 1965) after Martin Davis and Hilary Putnam had solved by it ("A
  Computing Procedure for Quantification Theory", 1960). The idea only. In
  `src/engine/fill/lamps/`.
- **Pair Down** is the puzzle of LinkedIn's daily game Sumbreak. The rules only;
  no board of its is used. In `src/games/pairdown/pairdown.description.yaml`.

## This project

Hintful Puzzles is maintained by Yoni Lavi, who does its product management and
technical direction. The code this project adds to the work credited above (the
engine, the games' descriptions, the hints, mistake checking and play aids) and
its documentation are written by AI coding agents, chiefly Anthropic's Claude,
under that direction. The puzzles themselves are the designs of the people credited above.
See `git log` for the contribution history.
