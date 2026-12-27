## Measured, 2026-12-27

- **One game's cases in every guard**: 27 s of tests in a run of 234 s and 254 s of CPU. 97
  files were loaded and 11,507 cases listed, and 35 of the files had a case to run.
- **Of those 27 s, 20 are one test**: `input-parity.test.ts`, "declares
  ignoresSecondaryButton iff it has no secondary action".
- **A small guard alone** spends 70% on imports and 24% on transforming code.
- **Already done**: a run scoped to one game walks the split guards in one share and not
  four, since each share is a project that loads everything again. 208 s to 99 s of wall
  clock and 412 to 217 s of CPU, on the same 403 tests (557522ed3).
- **The hint sweeps** take 305 to 363 s on a quiet machine, 948 tests, and 770 s under load.
- **Load is real too**: a fixed piece of work took 0.86 s to 2.64 s in one afternoon, so
  measure CPU, or both sides in turn.

## What to weigh

- Two workers is the owner's choice (2026-09-09): this is one of about four repos in use.
- Whether the four shares pay for themselves with two workers, when each loads the whole
  collection.
- Whether a guard scoped to one game has to load the others at all.
- Whether a session needs the whole sweeps after a planner only one game uses: what a change
  reaches is known to `scripts/checks/select-tests.ts`.
