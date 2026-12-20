# Proposal

## Why

The game worker is one file holding every game and the whole engine (on
2026-12-20: 3.8 MB raw, 1.1 MB gzipped, about half the offline download).
Every worker the app starts, including one per board dealt ahead, parses all of
it to run one game, and any change to any game renames it, so an update fetches
it whole. The owner approved experimenting with splitting it (2026-12-20), on
the condition that no update can leave an installation broken.

## What Changes

- The worker loads one game's code on demand instead of every game at start.
- The build emits the worker as an ES module with a chunk per game beside the
  shared engine; every chunk is precached, so offline play is unchanged.
- Measured first, before the split is built: how long a worker takes to start
  and deal a board today, so the change is judged on that, not on update size
  (see design.md for why update size will barely move for now).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `src/puzzle/worker/worker.ts`, `src/engine/midend/registry.ts` (a game is
  looked up asynchronously), `src/generated/games.ts` (written by
  `npm run describe`) and the `worker` options in `vite.config.ts`.
- No save, preference or link format changes.
