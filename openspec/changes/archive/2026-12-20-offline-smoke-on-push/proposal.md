## Why

On 2026-12-20 an offline update failed on every device, because the live
host altered a page and the service worker refused it. No test under vitest
has a service worker, so `npm run offline-smoke` was written to install and
update the app in Chrome from a server that behaves as the host does. Run
by hand it guards only the changes whose author remembers it. The owner
asked for it to run when the updater changes, and not on every push: it
takes about five minutes.

## What Changes

- The push hook runs `npm run offline-smoke` when the push changes a file
  the updater's roots reach: the service worker, `pwa.ts`, the offline
  build's plugins, the worker chunk naming and the smoke itself. The roots
  are declared in the smoke, and the files they reach are found by the
  gate's own import walk (`scripts/checks/reach.ts`), so no list of files
  is kept.
- The offline build's Vite plugins move out of `vite.config.ts` into
  `vite-plugins/offline.ts`, so the walk can start there: from the config
  it reaches the whole description compiler.

## Capabilities

### Modified Capabilities

- `build-pipeline`: the push hook's offline smoke.

## Impact

- `scripts/gate.sh`, a new `scripts/checks/updater-changed.ts`,
  `scripts/offline-smoke.ts`, `vite.config.ts`, a new
  `vite-plugins/offline.ts`, `docs/testing.md`.
- A push that changes the updater takes about five minutes longer, and
  needs Chrome and `playwright-cli`, as the browser checks already do.
