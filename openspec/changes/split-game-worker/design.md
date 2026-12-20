# Design

## Context

Found on 2026-12-20, to re-check before relying on:

- `src/puzzle/worker/worker.ts` imports `src/generated/games.ts`, which
  imports every game's module for its registration side effect; the registry
  (`getTsGame`, `createTsEngine`) is synchronous, with 3 callers outside tests.
- The worker is started as `new Worker(..., { type: "module" })`, but Vite's
  default worker format is `iife`, which cannot code-split: `worker.format`
  must become `"es"`.
- Of the worker bundle's source (from its source map), about 53% sits under a
  game's directory and about 45% in the shared engine (`engine/fill` 16%,
  `engine/generate` 7%, `engine/position` 7%).
- Of the last 296 commits that changed what goes in the worker, 290 touched
  the shared engine or the worker and 6 touched only games.

## Goals / Non-Goals

**Goals:** a worker that parses only the engine and its own game; offline play
and every guard unchanged.

**Non-Goals:** smaller updates. A chunk's hashed name is written into each
chunk that imports it, so an engine change renames every game chunk too; with
nearly every deploy touching the engine, an update would still fetch nearly
every chunk. Making names stable (content revisions in the precache manifest
instead of hashed names) conflicts with `/assets/*` being cached as immutable,
and is its own decision.

## Decisions

- **Measure before building.** Time a worker's start and its first deal at
  HEAD, per game, in Chrome, and decide on the split from that; record the
  figure here. If the gain is small, close this change with the measurement.
- **Registration stays declarative.** `npm run describe` writes the games'
  index; it would write a map from id to `() => import(...)` for the worker,
  and tests keep the eager import. A hand-kept list is refused.

## Risks / Trade-offs

- **A tab left open across a deploy, offline use off**, starts a worker whose
  game chunk the host no longer serves: the game fails to load. The single
  worker file has the same exposure today, so this widens it rather than adds
  it; a worker that fails to load its game reports it like a worker that
  failed to start (`unlessWorkerFailsToStart`).
- **Never brick an installation**: every chunk must be precached, which the
  build's precache-coverage check already enforces; an install missing one
  fails and leaves the installed version in place.
