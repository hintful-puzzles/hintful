## Why

Route: `ready-the-engine-for-next-games`, step 2.

The owner's promise (2026-10-07, `docs/work-management.md` § "What the owner
accepts"): what a player holds today opens in every later version. Nothing
checks it for saves (read 2026-12-19):

- A save (`src/engine/midend/save.ts`, envelope `v: 3`, with an upgrade chain
  for the envelope) holds the params, the desc and the raw move log
  (`moves: unknown[]`). Loading replays the moves.
- Move shapes are the engine's: `FillMove` serves every fill game (51 on
  2026-12-19), and the position games share their own. A move carries no
  version, and there is no hook to upgrade one; a move that no longer fits
  falls back to the opening position with "Could not restore".
- `src/guards/save-round-trip.test.ts` saves and loads within one build. No
  save written by an earlier build is committed anywhere.

`fill-modes-own-their-board`, next on the route, rewrites exactly the edits and
moves a save replays. A slip there would lose the moves of every fill game's
saves, and no check would see it.

## What Changes

- One save per game, written by today's build, committed as a fixture, and a
  guard that opens each in the current build and checks it reaches the
  position it was saved at.
- A save from a game added later joins by being written once, by a script,
  when the game lands: the population is derived from the registry, and a game
  with no committed save fails the guard.
- A per-move-kind upgrade step in the save envelope, so the next change to a
  move's shape upgrades the old ones instead of dropping them.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `testing`: a save written by an earlier build opens in the current one.

## Impact

`src/engine/midend/save.ts`, `src/engine/midend/midend-save.ts`,
`src/guards/`, a fixture directory of saves, a script to write one, and
`docs/testing.md`.
