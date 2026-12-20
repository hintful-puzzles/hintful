## 1. Measure

- [x] 1.1 In Chrome on a production build, time from `new Worker` to the first dealt board, for a few games of different sizes, at HEAD; record it in design.md.
- [x] 1.2 Prototype the split far enough to time the same (a worker importing the engine and one game); decide from the two figures, and record the decision.

## 2. Build (if 1.2 says so)

- [x] 2.1 `worker.format: "es"` in `vite.config.ts`; the worker loads its game by `import()` from a map `npm run describe` writes.
- [x] 2.2 The registry's lookup becomes asynchronous where the worker uses it; tests keep the eager index.
- [x] 2.3 Every chunk precached (the precache-coverage check passes), and an offline update and offline play checked in Chrome as in `docs/testing.md` § "Watching an offline update".
