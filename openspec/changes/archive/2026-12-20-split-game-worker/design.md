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
- **Registration stays declarative.** `npm run describe` writes, beside the
  games' index, `src/generated/game-loaders.ts`: a map from id to
  `() => import(...)` for the worker. Tests and the build keep the eager
  import. A hand-kept list is refused.
- **A game chunk that will not load is a stale page.** The worker answers with
  a `StaleBuildError`, which `unlessWorkerFailsToStart` restores on the page
  (Comlink keeps only an error's name), so it ends in the one stale-page
  recovery: reload once, report if that did not help. A game module that
  throws as it loads would be reported the same way after one reload; the
  tests' eager import of every game meets such a bug first.

## Measurement (2026-12-20, desktop Chrome, a busy machine)

What a worker costs before it deals, timed as `new Worker` to the answer of
its first `deal` less the deal's own time, five runs after a warm-up, the
script already in the HTTP cache:

- The production worker at HEAD (every game, Sentry included): about 120 ms
  for each of mines, net, keen, loopy and fifteen, which deal in 2 to 100 ms.
  The start costs more than most deals.
- A prototype built the same way twice from scratch entries (`deal` alone, no
  Sentry): every game 75 to 82 ms; one game (mines, loopy or keen) 22 to 26 ms.
  A one-game worker is about 27% of the every-game one's bytes.

So about 55 ms of every worker's start is the other games, on a desktop; a
phone is several times slower, and a worker starts on every game opened and
every board dealt ahead. **Decision: build the split.**

Built, timed the same way on the production build: 40 to 44 ms for mines,
net, keen and loopy, 22 ms for fifteen, against about 120 ms before. Rollup's
own chunking is kept: a game's chunk and the shared chunks it imports, all
precached, so no grouping of the engine into one chunk is configured.

An offline update from one build to the next was checked in Chrome as in
`docs/testing.md` § "Watching an offline update", the second build made from
a one-string change to `worker.ts`: that change renamed 87 of the build's
files (every game chunk imports the worker's entry), which is the non-goal
above as measured. The update replaced the precache whole, and with the server
stopped Mines opened from its new chunk and played.

## Risks / Trade-offs

- **A tab left open across a deploy, offline use off**, starts a worker whose
  game chunk the host no longer serves: the game fails to load. The single
  worker file has the same exposure today, so this widens it rather than adds
  it; a worker that fails to load its game is recovered from like a worker
  that failed to start. Checked in Chrome with the chunk refused: one reload,
  then the report.
- **Never brick an installation**: every chunk must be precached, which the
  build's precache-coverage check already enforces; an install missing one
  fails and leaves the installed version in place.
