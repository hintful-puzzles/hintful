## Why

The restructuring met its goal in the letter: no engine line names a game.
But "no game name in the code" does not show that a capability is shared.
A runtime measure taken during the architecture review on 2026-12-15 is the
evidence. It used a scratch harness under the session's scratchpad, not
committed, and is described below so that it can be rebuilt.

- The harness took V8 precise coverage while each of the 67 games ran. Each
  game dealt a board, then did a redraw, a save and load, a lattice of left
  and right press/drag/release, the cursor keys, up to 25 hint steps and a
  solve. The measure is how many games execute a named function in each
  module of `src/engine/fill/` and `src/engine/position/`.
- **162 of the 333 modules run for exactly one game.** Of the rest, 22 run
  for two games, 25 for 3–9, 106 for ten or more, and 18 for none
  (constants, and code that runs only while a game is built). The
  single-user modules are about 37k lines, half the layer.
- Several single-user "modes" are whole games carried as capabilities,
  each with its own input, drawing, hint and wording. `play.sequence` is
  Ascent (11 files, about 4k lines), `play.turns` is Net, and the tiling
  modules are Loopy. Fourteen planner kinds serve 16 position games. The
  games with the most single-user modules are Loopy (12), Ascent (10), Net,
  Thrums and Map (7 each), and Slide and Blackbox (6 each).
- The description schema shows the same thing. **215 of its 626 property
  names are used by exactly one game** (`src/describe/description.schema.json`,
  counted across the 67 descriptions).

**The owner's decision (2026-12-15), recorded in `docs/doctrine.md`:** the
single-user capabilities set the priority for the next round of new games.
The aim is for every capability to be used by at least two games. A second
user is the only real test that a capability is adoptable, so new games
chosen this way buy the engine's generality and the catalog's growth in the
same session.

The measure exists only as a scratch harness, it was shallow, and it has no
home. Its count of one-user modules is only an upper bound: no Custom
params, no preference toggles, only the first board, and build-time-only
modules not counted.

## What Changes

- **A committed tool, `npm run fan-in`.** It reports, for each engine
  capability module under `src/engine/fill/` and `src/engine/position/`,
  and for each description key, how many games use it and which ones. The
  keys are read from the loaded descriptions, not from the schema, so the
  tool outlives `descriptions-in-typescript`, which removes the schema. The single-user ones are ranked by the lines they hold. The report
  is printed or written under the scratchpad, and is never committed.
- **A deeper driver.** Each game runs every preset and a sample of Custom
  params, with every preference toggled. A module that runs while a game
  is built is counted from the compiled module's imports (a static
  inclusion), and is reported apart from the modules that ran.
- **The report proposes adopters.** For each single-user capability it
  names the kinds of puzzle (genres beyond the catalog, prior art cited)
  that would use it as written, so the next-games list is drawn from the
  report and not from memory.
- **The next-games list.** design.md says how it is drawn from the report,
  and the change ends with the first list written into this change's
  design, for the owner to pick from.

## Capabilities

### New Capabilities

(none: a development tool; no behavior a player or a game relies on)

### Modified Capabilities

(none)

## Impact

`scripts/` (the tool), `package.json` (the script), `docs/testing.md` or
`docs/method.md` (where the tool is listed). No engine or game code.
