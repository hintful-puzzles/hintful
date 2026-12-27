import { globSync, readdirSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import {
  configDefaults,
  defineConfig,
  type TestProjectInlineConfiguration,
} from "vitest/config";
import { otherGamesFilter, scopeFromEnv } from "./src/engine/testing/game-scope.ts";
import { ofShard, shardFromEnv, sharesOf } from "./src/engine/testing/gate-shard.ts";
import { describeFirst } from "./vite-plugins/describe.ts";
import { draftPuzzles } from "./vite-plugins/draft-puzzles.ts";
import { gameCodeLoader } from "./vite-plugins/game-code.ts";

const INCLUDE = ["src/**/*.test.ts", "vite-plugins/**/*.test.ts"];

/**
 * The files run once per share, each run walking its share of the cases
 * (`src/engine/testing/sweep-share.ts`). vitest runs one file's tests in turn,
 * so a file is listed here when it alone would set the suite's wall clock: on
 * CI's four cores the two hint walks took 33 and 26 minutes of a 35-minute
 * run (Gate run 40517483254, 2026-10-27). And a share is held to a file's cost
 * budget (`scripts/checks/test-cost.ts`), which the warm-repaint sweep, one
 * case per game, was over whole, and so was the near-miss sweep, charged for
 * a board of every game (Gate run 42690070962, 2026-11-09), and so was the
 * skip comparison, which deals Loopy's boards twice (Gate run 42732884245,
 * 2026-11-10), and so is the mark-collision sweep, which solves a board of
 * every mode of every game (110 s here, 2026-11-20), and so is the gesture
 * walk, which plays every game's hints (134 s, Gate run 51473042354,
 * 2026-12-24), and so is input parity, which tries every key on every game's
 * board (up to 143 s in CI runs of that day), and so are the declared verbs,
 * each key held to its button at every target of every game (180 s, Gate run
 * 51628211833, 2026-12-24), and so is the example played out, a board of every
 * type of every game (156 s, Gate run 51645868316, 2026-12-24).
 */
const SPREAD = [
  "src/guards/born-game-cases.test.ts",
  "src/guards/hint-resume.test.ts",
  "src/guards/hint-quality.test.ts",
  "src/guards/warm-repaint.test.ts",
  "src/guards/desc-error-games.test.ts",
  "src/guards/ladder-skip.test.ts",
  "src/puzzle/mark-collisions.test.ts",
  "src/engine/solve/hint-frontier.test.ts",
  "src/engine/input/hint-gesture.test.ts",
  "src/engine/input/target-verb.test.ts",
  "src/guards/input-parity.test.ts",
  "src/guards/play-out.test.ts",
];

/** How many shares of a spread file one of CI's runners walks: its core count,
 * so each file can take every worker. A shard of CI's suite walks shares of its
 * own, numbered after the shards before it (`sharesOf`). */
const SHARES = 4;

/** The shard of CI's suite this run is, or `null` for the whole suite. */
const SHARD = shardFromEnv(process.env);

/** How many shards CI's suite runs in (the matrix of `gate.yml`), and whether
 * a run of the whole suite walks each spread file in as many shares as they do
 * together, few games to a share: `GATE_CI_SHARES=1`, which `scripts/gate.sh`
 * sets for a commit that stages one. */
const CI_SHARDS = ciShards();
const AS_CI = SHARD === null && process.env["GATE_CI_SHARES"] === "1";

/** The shards `gate.yml`'s matrix lists, the one place their count is
 * written. */
function ciShards(): number {
  const workflow = readFileSync(".github/workflows/gate.yml", "utf8");
  const listed = /^\s*shard: \[([\d, ]+)\]$/m.exec(workflow);
  if (listed === null) throw new Error("vitest.config: gate.yml lists no shards");
  return listed[1].split(",").length;
}

/**
 * The suite as vitest projects: the spread files once per share, every other
 * file once. A project's own `include` and `exclude` are kept apart from the
 * root's, which `extends` would concatenate onto them.
 *
 * A shard of CI's suite names its files one by one, since a glob cannot say
 * which shard a file is in. An empty `include` reads as vitest's default, so
 * a shard holding no file names one that does not exist.
 */
function projects(): TestProjectInlineConfiguration[] {
  const shares = sharesOf(SHARD, AS_CI ? SHARES * CI_SHARDS : localShares());
  // A sweep walked in one share is a file like any other, and a second project
  // would load every game again beside the first.
  if (SHARD === null && shares.length === 1)
    return [{ extends: true, test: { name: "main", include: INCLUDE } }];
  let own = { include: INCLUDE, exclude: [...configDefaults.exclude, ...SPREAD] };
  if (SHARD !== null) {
    const files = ofShard(globSync(own.include, { exclude: own.exclude }), SHARD);
    own = { include: files.length > 0 ? files : [NO_FILE], exclude: [] };
  }
  return [
    { extends: true, test: { name: "main", ...own } },
    ...shares.map(
      (share): TestProjectInlineConfiguration => ({
        extends: true,
        test: {
          name: `share ${share.index + 1} of ${share.of}`,
          include: SPREAD,
          provide: { sweepShare: share },
        },
      }),
    ),
  ];
}

const NO_FILE = "a shard with no file";

/** How many shares a run here walks: one a worker at most, and one a game of a
 * scoped run. Each share is a project, whose workers load every game's code for
 * themselves, so a share past the workers buys no wall clock and pays for
 * another load. */
function localShares(): number {
  const scope = scopeFromEnv(process.env);
  return Math.min(SHARES, maxWorkers(), Math.max(1, scope?.length ?? SHARES));
}

/**
 * The name filter that skips every other game's cross-game cases, when the
 * pre-commit hook scoped this run to the games a commit touched. `slow.ts`
 * reads the same variable for the assertions that span a sweep, so the cases
 * skipped here and the ledgers narrowed there cannot disagree about which games
 * ran. Unset everywhere but the hook, so CI never narrows.
 */
function gameScopeFilter(): { testNamePattern?: string } {
  const scope = scopeFromEnv(process.env);
  if (scope === null) return {};
  const directories = (dir: string) =>
    readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  const pattern = otherGamesFilter(
    scope,
    directories("src/games"),
    directories("src/engine/testing/fixtures"),
  );
  return pattern === null ? {} : { testNamePattern: pattern };
}

/** How many checkouts the developer typically has open at once (owner,
 * 2026-09-09). A dated environmental fact, not a tuning constant: if that stops
 * being true the division below is wrong in a way no test can notice, so it is
 * written down with who said it and when. */
const CONCURRENT_REPOS = 4;

/**
 * How many worker processes the suite may take.
 *
 * This box **runs deliberately busy with the developer's own work**, and vitest
 * otherwise spawns one worker per logical core at normal priority — so a full
 * run (or even an ad-hoc single-file run) saturates the machine and slows
 * everything else down. Leaving two cores free costs a quiet box very little
 * wall clock (the pool is already sharing a warm module graph, `isolate: false`
 * below) and stops a test run from being the thing that makes the box
 * unusable.
 *
 * It also protects the run itself. `scripts/gate.sh` used to argue that
 * contention can only make a test *slower*, never *failed*, now that nothing is
 * clock-gated — but that is only true up to the ceiling below, and at load ~81
 * on 8 cores two Sixteen hint tests (~50s each solo) blew straight through the
 * then-600s value and failed the gate. Not oversubscribing in the first place is
 * the fix that does not involve re-guessing a timeout. (It is not sufficient on
 * its own: the box is shared, so a run can be starved by work this config has no
 * say over — hence the deliberately absurd ceiling below.)
 *
 * **The two-core reservation is for a human, so CI does not get it.** That
 * sentence used to read "`VITEST_MAX_WORKERS` overrides it — set it to the core
 * count in CI", which described an intention rather than a fact: nothing set it.
 * `.github/workflows/gate.yml` passes the run no variable at all, so CI
 * silently inherited a courtesy written for a developer's laptop and ran on a
 * 4-core runner with **two** workers. Reading `CI` here is what makes the
 * comment true, and it needs nobody to remember anything — a rule that depends
 * on external cooperation is the shape this repo keeps refusing.
 *
 * **The local share is a quarter of the machine, and the unit is the MACHINE,
 * not this suite.** Owner, 2026-09-09: *"this is one of ~4 repos I'm typically
 * working on in parallel"*. Eight logical cores and 16 GB of RAM divided four
 * ways is two workers and ~4 GB each; at the old `cores - 2` it was **24 worker
 * processes and ~10.8 GB of module graph** competing for eight cores and 16 GB,
 * which is why the box sits ~24 GB into swap.
 *
 * **This is deliberately not what a single-suite benchmark recommends, and the
 * benchmark is recorded so the disagreement is visible rather than surprising.**
 * Run alone, on the whole suite, in both orders to control for a settling box:
 *
 *     workers=4   117.6 s / 126.7 s
 *     workers=6    96.7 s /  96.7 s
 *
 * Six was identical to a tenth of a second across two runs an hour apart, and
 * four was 21–31% slower even going first on the quieter box. So *this suite in
 * isolation* is throughput-bound and wants every core it can get. That figure
 * answers a question nobody here is asking: the suite is never alone. Optimizing
 * one tenant's latency on a shared box is how the box ends up thrashing, and a
 * measurement that holds the other three tenants at zero cannot see it.
 *
 * Two things soften the local cost. `isolate: false` below means a worker's
 * module graph is paid once and reused across files, so the marginal worker is a
 * whole extra graph rather than a slice of one — which is exactly the term that
 * multiplies by four here. And the pre-commit hook no longer runs the whole
 * suite anyway (`scripts/checks/select-tests.ts`), so the common case is ~47
 * files rather than 302.
 *
 * `VITEST_MAX_WORKERS` overrides, and is the right tool when the box *is* free
 * and you want the 96.7 s number back.
 */
function maxWorkers(): number {
  const override = Number(process.env["VITEST_MAX_WORKERS"]);
  if (Number.isInteger(override) && override > 0) return override;
  const cores = availableParallelism();
  // A dedicated runner has no developer to leave room for, and no sibling repo
  // to share with — it gets the machine.
  if (process.env["CI"]) return Math.max(2, cores);
  // One repo's share of a machine that typically has about four in flight.
  return Math.max(2, Math.floor(cores / CONCURRENT_REPOS));
}

export default defineConfig({
  // The home screen's labels, so a test importing it resolves them as a build does.
  plugins: [describeFirst(), gameCodeLoader(), draftPuzzles()],
  test: {
    // `vite-plugins/` is included because the build side is real logic now, not
    // configuration: it decides what the About box credits and refuses to ship
    // an asset outside the offline cache. Both were written without tests
    // because there was nowhere to put them — `src/**` was the only pattern —
    // and both had bugs their first run caught. They are typechecked by
    // `tsconfig.node.json`, so they may use Node types the browser-shaped
    // `src/` project does not have.
    projects: projects(),
    ...gameScopeFilter(),
    environment: "node",
    snapshotSerializers: ["./src/engine/testing/draw-op-snapshot.ts"],
    // The directory through which the workers share the boards they deal.
    globalSetup: ["./scripts/checks/dealt-store.ts"],
    // Dexie reads `globalThis.indexedDB` once, when its module is first
    // evaluated, and with `isolate: false` that module is shared by every file
    // in a worker. So the fake has to be in place before any test file's
    // imports run: a file that reached Dexie first, through `puzzle.ts`, left
    // the store's own tests without a database whenever it ran ahead of them.
    setupFiles: [
      "./scripts/checks/dealt-store.ts",
      "./scripts/checks/test-cost-setup.ts",
      "./src/test-setup/indexeddb.ts",
      "./src/test-setup/dom.ts",
    ],
    maxWorkers: maxWorkers(),
    // ONE generous ceiling for the whole suite; no test sets its own.
    //
    // A timeout here is a backstop against a runaway test, NOT a performance
    // assertion — the `testing` determinism requirement forbids failing a
    // test as a function of CPU contention, and this box is deliberately busy,
    // so an otherwise-good commit must never be rejected merely for elapsed
    // time. The heaviest suites are correct-but-slow by nature (Sixteen's exact
    // bidirectional BFS explores ~1.5M states; the hint planners and generators
    // run over many boards), and every one of them already asserts its real
    // guarantee deterministically — `hintCalls === 1`, `fallbackEngaged`, a
    // solved board — never by the clock.
    //
    // History: this was 5s, then 60s, with five per-test overrides bumped
    // 30s -> 60s -> 120s as the suite grew, and it still failed a green commit
    // at load ~32 on 8 cores. Chasing that number per test was the bug; the
    // overrides are gone and this single ceiling replaces them. Then 600s was
    // *itself* blown through: at load ~95, `bricks-differential` took **783s**
    // and failed a commit whose tree had already gated green minutes earlier
    // (2026-07-30). Re-running it would only have added load — the failure mode
    // is self-compounding, which is what makes it worth over-provisioning.
    //
    // So the number is now an hour: ~4.6x the worst elapsed time ever observed
    // here, chosen to be *absurd* rather than merely generous, because every
    // previous value was picked to be "obviously enough" and was not.
    //
    // Over-provisioning is close to free, because this ceiling was never the
    // real hang guard: these tests are synchronous, so a runaway loop blocks the
    // event loop and this `setTimeout` cannot fire (the same mechanism that
    // orphans workers — see scripts/reap-orphaned-workers.sh). Actual runaway
    // protection lives where it can work: `engine/contract/retry-limit.ts` bounds every
    // generator retry, and `stepBudget` bounds the solver/hint loops. What the
    // ceiling *can* do is reject a good commit for being unlucky about when it
    // ran, which is the only thing it has actually done so far.
    //
    // If a run ever legitimately approaches this, the answer is still not a
    // bigger number: it is that something became genuinely non-terminating, and
    // the bound that catches that lives in retry-limit.ts.
    testTimeout: 3_600_000,
    hookTimeout: 3_600_000,
    // Reuse each worker's loaded module graph across test files instead of
    // re-importing it per file. The default `forks` pool isolates every file,
    // re-paying import+transform (~50s cumulative here) 169 times; turning
    // isolation off cut a full run from ~180s to ~60s on an 8-core box AND
    // removed the load-induced 60s-timeout flakes (re-importing was itself
    // starving the seed-deterministic heavy tests). See
    // `optimize-test-suite-performance`.
    //
    // Safe ONLY because the suite is order-independent under shared module
    // state (the `testing` "deterministic under parallel load"
    // requirement). There are **two** shared mutable singletons, not one:
    //
    //  - the game `registerGame` registry, which each game module fills once
    //    as it loads; nothing empties it, and the one test that registers a
    //    game of its own (`untiered-load`) takes it back out;
    //  - **vitest's own per-worker module registry, which `vi.mock` writes
    //    into.** A mock reaches only the modules evaluated after it, so it
    //    missed whatever an earlier file in the worker had already loaded: two
    //    files mocking one module got each other's spies, and a file mocking
    //    the dialogs under `puzzle-screen.ts` lost them to any earlier file
    //    importing the screen, on trees that had gated clean minutes earlier.
    //    `lint/no-module-mocks.grit` keeps `vi.mock` out of the suite; tests
    //    spy on the real export, which every importer reads at call time.
    //
    // Verified: full suite green 3× under file-order shuffle
    // (`sequence.shuffle.files`) with isolation off. Note what that did *not*
    // catch — two shuffled runs missed the mock collision, because shuffling
    // file order rarely co-locates a specific pair in one worker. To localize a
    // suspected cross-file leak, force the suspects into one worker
    // (`VITEST_MAX_WORKERS=1 vitest run <a> <b>`) rather than reaching for the
    // shuffle. Do not "fix" it by re-enabling isolation.
    isolate: false,
  },
});
