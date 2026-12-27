/**
 * The CPU time a test file costs, for the gate's cost budget
 * (`test-cost.ts`, beside this file), appended to the log the gate names in
 * `TEST_COST_RUN`. A run outside the gate names no log and records nothing.
 *
 * A vitest setup file runs before each test file's imports, and a forks-pool
 * worker runs one file at a time, so the main thread's CPU time between here
 * and the file's last `afterAll` is that file's work whatever else the machine
 * is doing. Wall time is no measure of it: contention inflates wall
 * several-fold and unevenly (`docs/testing.md` § "Timing anything under
 * vitest"). Nor is the process's CPU time, which counts V8's helper threads:
 * collecting the heap earlier files left, a gigabyte after the engine's
 * sweeps, they doubled what a game's file was charged (seismic-hint 10.5 s
 * after them, 5.1 s alone; its main thread 5.5 and 4.1, 2026-11-10).
 *
 * With `isolate: false` a worker's files share what one of them computed, so
 * a file's own CPU time depends on what its worker ran before it. The boards
 * the sweeps share are most of that, and a file is charged for each board it
 * used that an earlier file dealt (`dealt.ts`), so a cheap file stays cheap
 * whatever order it runs in. What remains is the module graph: a worker's
 * first file pays for importing the registry, about 20 seconds.
 *
 * Each case titled for a game (`<id>: …`, the title a hook narrows by) is
 * charged to that game, and a fixture's to the fixtures, so that a hook can price a run narrowed to some
 * games' cases before it starts.
 */
import { appendFileSync, readdirSync } from "node:fs";
import { afterAll, afterEach, beforeEach } from "vitest";
import {
  inheritedDealCost,
  openCostWindow,
  ownDealCost,
} from "../../src/engine/testing/dealt.ts";
import { FIXTURES, scopeFromEnv } from "../../src/engine/testing/game-scope.ts";

const log = process.env["TEST_COST_RUN"];
const recording = log !== undefined && log !== "";

/** User and system CPU microseconds, with the deals this file inherited. */
function cost(): number {
  const { user, system } = process.threadCpuUsage();
  return user + system + inheritedDealCost();
}

const directories = (dir: string): Set<string> =>
  new Set(
    recording
      ? readdirSync(dir, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
      : [],
  );
const GAMES = directories("src/games");
const FIXTURE_IDS = directories("src/engine/testing/fixtures");

/** What a scope lists to run the case, read as `game-scope.ts` reads its
 * title: `<id>: ` at the start of the full name or after a space. `null` for
 * a case every scope runs. */
function gameOf(fullName: string): string | null {
  for (const match of fullName.matchAll(/(?:^| )([a-z0-9-]+): /g)) {
    if (GAMES.has(match[1])) return match[1];
    if (FIXTURE_IDS.has(match[1])) return FIXTURES;
  }
  return null;
}

openCostWindow();
const start = cost();
const games: Record<string, number> = {};
let caseStart = 0;

if (recording) {
  beforeEach(() => {
    caseStart = cost();
  });

  afterEach(({ task }) => {
    // Without the file's path, which no title filter reads. A file's top
    // `describe` has no parent `suite`, so a walk up from the case that drops
    // the outermost name drops that describe's title instead.
    const id = gameOf(task.fullTestName ?? task.name);
    if (id !== null) games[id] = (games[id] ?? 0) + (cost() - caseStart) / 1e6;
  });

  // biome-ignore lint/correctness/noEmptyPattern: vitest refuses a hook whose context is not destructured, and the file is the second argument.
  afterAll(({}, file) => {
    const inherited = inheritedDealCost() / 1e6;
    const line = {
      file: file.name,
      project: file.file.projectName ?? "",
      cpu: (cost() - start) / 1e6,
      inherited,
      dealt: ownDealCost() / 1e6,
      games,
      narrowed: scopeFromEnv(process.env) !== null,
    };
    // One short line per write, so the workers' appends do not interleave.
    appendFileSync(log as string, `${JSON.stringify(line)}\n`);
  });
}
