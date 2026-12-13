## Why

Stage 3 of the route (`describe-the-whole-catalog`, task 1.3): the games
whose answer is a partition of the cells or a value on the edges, not a
value a cell. Palisade, Separate, Rect, Galaxies, Filling, Dominosa and
Wordtrail are still hand-written (about 17,300 lines of TypeScript beside
their descriptions at filing, 2026-12-11), against `docs/doctrine.md`'s
heading that a game is its description. `a-fill-board-of-any-slot` gave
the fill board an answer on the edges and a partition as walls (the
`fencing` fixture); what each game brings beyond that is this change's.
The lines-and-loops group (task 1.4) builds on what this one settles.

## What Changes

- **Each game becomes its description alone**, one commit a game, in the
  order the gap list (task 1.1) sets; each directory keeps no TypeScript
  but tests.
- **The fill engine gains what they need, each as a concept** another game
  could adopt: division samplers beyond equal parts, a deal mended until
  the ladder finishes, clues dealt one a part from the sampled answer,
  edge painters and edges of more than two values, drags on an edge
  answer, marks on an edge answer, clue sites off the cells, a closed
  region shaded. Task 1.1 reads which of these are already met.
- **Placement** (task 1.1): whether Wordtrail goes here or to lines and
  loops, and whether Slant comes here.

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
  `src/render/layers/`.
- `src/games/<game>/` for each game moved; the `game-lines` ceiling falls
  by each game's lines.
- Saves of the moved games break.
