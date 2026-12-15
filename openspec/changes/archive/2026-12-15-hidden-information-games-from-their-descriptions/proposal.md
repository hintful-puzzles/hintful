## Why

Stage 6 of the route (`describe-the-whole-catalog`, task 1.6), and its last
group: the games whose answer the player cannot see and uncovers by
probing. Blackbox, Mines, Guess and Wordguess are the only hand-written
games left (about 8,700 lines of TypeScript beside their descriptions at
filing, 2026-12-14), against `docs/doctrine.md`'s heading that a game is its
description. Their rules and hint words, and three of their ladders, already
run from their descriptions. What no born game has is an answer the clues do
not give: the fill board takes its answer from the clues alone.

## What Changes

- **Each game becomes its description alone**, one commit a game: Blackbox,
  Mines, Guess, Wordguess (design.md § "Decisions" 1).
- **The fill engine gains what they share, each as a concept** another game
  could adopt: an answer held in the description and judged against, a move
  that probes it and reveals clues, and a hint whose move is a probe.
- **What each needs beside** (design.md § "The gap list (1.1)"): Blackbox's
  explicit check, Mines' deal at the first probe and undone deaths, Guess's
  and Wordguess's working row and scored rows, Wordguess's word list, keys
  and dictionary.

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
- `src/games/<game>/` for each of the four; the `game-lines` ceiling falls
  to what is left.
- `src/skeleton/code/`, a template of the hand-written kind, which goes with
  Guess (design.md § "Decisions" 5).
- Saves of the four games break.
