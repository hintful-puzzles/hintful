## Why

Stage 4 of the route (`describe-the-whole-catalog`, task 1.4): the games
whose play draws lines, loops, links and paths. Pearl, Path, Tracks,
Wordtrail, Spokes, Bridges, Signpost, Ascent, Loopy and Net are still
hand-written (about 35,000 lines of TypeScript beside their descriptions
at filing, 2026-12-13), against `docs/doctrine.md`'s heading that a game
is its description. Their ladders, rules and hint words already run from
their descriptions. What is hand-written is the deal, the ID, the drawing
and the input, and the fill board's answer on edges, which the region
games settled, is where most of them start.

## What Changes

- **Each game becomes its description alone**, one commit a game, in the
  order of the needs they share (design.md § "Decisions" 2), each saying
  which of them it expects to find built.
- **The fill engine gains what they need, each as a concept** another game
  could adopt: a line drawn square to square, readings of a finished loop
  or piece of line, paths and loops sampled as deals, clue discs and fixed
  walls on an edge board, marks on cells beside an edge answer, directed
  links and numbers derived from chains, a board on a tiling that is not a
  square grid.

Saves of every moved game break, pre-approved by the owner for the whole
initiative (`docs/descriptions.md`). Game IDs and links keep loading.

## Capabilities

### New Capabilities

None expected: what is added is `described-fill-game`'s.

### Modified Capabilities

- `described-fill-game`, for each capability a flip adds.
- Each moved game's own spec, where the born game differs.

## Impact

- `src/engine/fill/`, `src/describe/`, `src/engine/generate/`,
  `src/engine/mechanics/`, `src/render/layers/`.
- `src/games/<game>/` for each game moved; the `game-lines` ceiling falls
  by each game's lines.
- Saves of the moved games break.
