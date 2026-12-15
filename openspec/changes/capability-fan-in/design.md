## Context

This change is part of the route `clean-after-the-restructuring`, which
orders the changes filed from the 2026-12-15 architecture review. It is the
only change on that route that serves new games, not cleanliness. It can go
at any point on the route, because it only measures.

The scratch harness from the review shows the method. It made one Node
inspector `Session`, called `Profiler.startPreciseCoverage` with
`detailed: false`, took coverage once to clear what game construction had
run, then took it again after each game's script and kept the modules in
which any named function had a nonzero count. The script per game was a
new `Midend`, `newGame`, `redraw` into a `RecordingDrawing`, `saveGame` /
`loadGame`, presses on a lattice, keys, up to 25 hint steps and solve. It
ran as a vitest file, since node's type stripping does not load the engine
(the project memory's scratch-runner note says the same: throw the report
from a temp vitest file).

## Goals / Non-Goals

**Goals:**

- A count per capability that is a lower bound as much as an upper one. A
  module is reported as used by a game when the game runs it, or when the
  game's compiled module statically includes it only for a path the driver
  did not reach. The two are reported separately.
- Description-schema keys counted per game, read from the loaded
  descriptions (after `load.ts`'s rewrites, so a key the loader adds is
  counted where it lands).
- A ranked list of single-user capabilities, each with candidate adopter
  genres.

**Non-Goals:**

- No guard in the gate. The figure is meant to fall as games are added. A
  failing threshold would push sessions to fake a second user.
- No decision on the schema's shape (below, open question).

## Decisions

- **Runtime coverage, not the import graph.** Every fill game imports
  `fillGame` and every position game `positionParts`, and those import
  every module, so a static graph says every module has every user.
  Coverage is the instrument; static inclusion is only the fallback for
  build-time code.
- **The driver goes deeper than the review's.** It covers every preset
  from `getPresets`, three Custom params sampled from `paramConfig`'s
  ranges, each preference toggled one at a time from
  `getPreferencesConfig`, and three seeds per configuration. The hint
  walk runs to the end of the board, not 25 steps. Cost is counted, not
  timed (the machine is always busy). The tool prints a line per game as
  it goes, as AGENTS.md requires of a run allowed more than ten minutes.
- **A crash in the driver is a finding, not noise.** The review's driver
  hit a redraw crash on Word Trail's default board
  (`render/layers/live-errors.ts:153`), filed as its own change. The tool
  reports every error with its game and step, and keeps going.
- **Adopters come from a subagent's prior-art search, credited.** For
  each single-user capability the report gives one to three puzzle genres
  that would use it as written, citing where the genre is described (for
  example a puzzle wiki or a publisher's rules page). The tool itself
  holds no list of genres: the mapping is written into this design as the
  next-games list, and the tool prints only the counts.
- **How the next-games list is drawn.** Rank candidate games by how many
  single-user capabilities each would adopt, weighted by the lines those
  capabilities hold. Break ties by player value (a well-known genre over an
  obscure one). A candidate that would need a new capability of its own
  counts that against it. The list goes into this design under "Next
  games", for the owner to choose from. It is not filed as changes from
  here.

## Open Questions

- **One engine-plugin slot instead of one-game keys?** The review proposed
  splitting the schema into language keys (quantifiers, sets, marks,
  clues) and engine-plugin selectors such as `untangles`, `pushes` and
  `tubes`. A selector would be replaced by one generic slot, for example
  `planner: { use: untangle, … }`, whose module declares its own parameter
  type and documentation. This is not decided. The fan-in report is the
  evidence for it: if the next round of games gives most selectors a second
  user, the case is weaker. Raise it with the owner with the report in
  hand.

## Risks / Trade-offs

- [Coverage counts a function that ran but did nothing the game needed]
  → Accepted: the count is of reach, not of need. A module whose only
  "user" is incidental shows up as reached by many games, which errs
  toward sharing, so the single-user list stays conservative.
- [The deeper driver is slow] → One game per line of progress, and a
  `--game` filter for one game.

## Next games

(written when the tool's first full report is in)
