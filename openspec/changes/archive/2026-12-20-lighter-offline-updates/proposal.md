## Why

An installation with offline use on downloads about 1.5 MB (gzipped) on every
deploy that touches the engine, out of a 2.3 MB whole. Most of it is renames:
a chunk's hashed name is written into every chunk that imports it, so one
changed chunk renames its importers, theirs, and so on. Measured 2026-12-20 on
real builds, the content that actually changed in such an update is 0.2 to
0.5 MB. The owner chose to take this on now (2026-12-20), with the
condition of the change it follows, `split-game-worker`, still binding: no
update may leave an installation broken.

## What Changes

- The service worker builds a file it would download from the copy of that
  file it already holds, where the two differ only in the hashed names they
  cite, and keeps the result only when it matches the new build's digest of
  the file. Anything else is downloaded as now.
- Every precached file's manifest entry carries its digest (`integrity`), which
  also checks every file that is downloaded.
- The worker build keeps cross-chunk export names (`minifyInternalExports:
  false`), so an engine change that adds an export does not change the text of
  every chunk importing the shifted names.
- Every chunk's name, less its hash, is unique in the build, and the build
  fails otherwise.

## Capabilities

### New Capabilities

### Modified Capabilities

- `app-shell`: an update rebuilds from the cache what differs only in the
  names it cites, and only Workbox writes the precache apart from a file so
  rebuilt.
- `build-pipeline`: each precached file carries its digest, and a name less its
  hash that no other precached file has.

## Impact

- `src/sw.ts`, `src/services/precache-rebuild.ts` (the rebuild),
  the precache manifest transform in `vite.config.ts`, the worker's output
  options, and the download meter's figures in Preferences.
- `src/store/kept-boards.ts` reads the build label from `app-version.ts`, so a
  new label no longer changes the page's own 92 KB chunk on every deploy.
- Hosting and cache headers are unchanged, and so are file names but the
  worker's shared chunks': online play without the
  service worker caches exactly as it does now.
- No save, preference or link format changes.
