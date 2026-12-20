## 1. The updater's reach

- [x] 1.1 `vite-plugins/offline.ts` holds the offline build's plugins, which `vite.config.ts` spreads in.
- [x] 1.2 `scripts/offline-smoke.ts` declares `UPDATER_ROOTS`; `scripts/checks/updater-changed.ts` answers whether a change set reaches them.

## 2. The push hook

- [x] 2.1 `scripts/gate.sh` runs the smoke on a push that reaches the updater, ahead of the push's early exits, refusing over uncommitted changes.
- [x] 2.2 `docs/testing.md` says when the push runs it.

## 3. Check

- [x] 3.1 The selector on sample change sets: the worker, a rebuild module, a precache plugin and the chunk naming answer yes; a game, a guide and the Preferences dialog answer no.
- [x] 3.2 This change's own push runs the smoke and passes.
