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

## Where it went

One game's verdict (Pair Down, 130 files), 609 s of CPU before:

- **About 100 s scanned text**: two guards stripped the comments of the fill and position
  families' modules once a game, and those are now source of every game. A text or a tree is
  now read once a worker.
- **About 100 s walked the fixtures**, whose titles name no game, so the filter ran them all.
  No file of a game's can turn one red.
- **The rest was mostly other games' boards**: dealt while listing cases, dealt again by each
  worker (`builtGames`), or walked inside one test for all games, which no title filter skips.
- **The spread guards were a project of their own**, so each worker loaded every game twice.

A dead end: loading only the games asked for. With the above gone, loading them all is about
3 s a worker, and a guard derives its population from the registry.

## Result, 2026-12-28

Both sides in turn on one loaded machine, tests alone:

| Run | Before | After |
| --- | --- | --- |
| One game's verdict | 374 s, 366 s | 80 s, 84 s |
| Hint sweeps, a planner changed (22 games) | 263 s | 34 s |
| Hint sweeps, every game | 263 s | 243 s |

The sweeps' cases cost the same 539 s of CPU on both sides, so the whole run is what it
walks: Loopy, Solo and Mosaic hold most of it, and a change to the fill board reaches all
three. Cutting further means walking fewer of their boards, which CI's coverage rests on.

By name, what a one-game run no longer runs is other games' and fixtures' cases, and checks
of the whole collection that now have a case a game. A sentence that lost its "must", planted
in `hint-text.ts`, still fails `hint-quality.test.ts` in a narrowed sweep.

**The `-more` pins are retired.** They held three more boards a preset, in the slow tier, and
52 of 78 had gone stale unseen. What they would catch, a step moved on a board past the
first, `research/hint-walk-dump/` compares on eight boards a preset, both sides fresh.

**Main was red** (Gate run 52177322197): the board of cells read an outlined push only to
refuse it, and `warm-repaint` takes any mark a renderer reads for one it can paint. The
refusal is gone, since `hint-quality` holds every named mark to being drawn.
