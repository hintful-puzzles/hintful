/**
 * Every description compiled before a dev server, a build or a test run reads
 * a module, and again in a dev server whenever a description changes. A
 * schema edit restarts the server, since the config imports the loader. The
 * modules are generated and never committed (`scripts/describe.ts`).
 *
 * A test run also reads every module that globs afresh (`glob-cache.ts`), so a
 * game added since the last run is found. It is done here because every config
 * that reads the games must have this plugin, and one without the other passes
 * on a list with the new games missing.
 *
 * It runs the script in a process of its own, so the config imports no line
 * of the compiler (`game-code.ts` says why a config keeps its imports small).
 */

import { execFile, execFileSync } from "node:child_process";
import path from "node:path";
import type { Plugin } from "vite";
import { globCacheKey } from "./glob-cache.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const SCRIPT = path.join(ROOT, "scripts", "describe.ts");

/** Once a process: a test run's projects each apply the config's plugins. */
let generated = false;

/** Compile every description now. A description that does not compile throws,
 * with the compiler's message printed. */
export function describeNow(): void {
  execFileSync(process.execPath, [SCRIPT, "--quiet"], { stdio: "inherit" });
}

/** Whether this process already serves: a restart imports the config afresh,
 * so the mark is the process's, not this module's. */
const SERVING = Symbol.for("hintful.describe-first.serving");
const marks = globalThis as unknown as Record<symbol, true | undefined>;

/** Compile every description, unless this process has. */
function describeOnce(): void {
  if (generated) return;
  try {
    // A description that does not compile fails the command here, with the
    // compiler's message, before anything imports a missing module.
    describeNow();
  } catch (error) {
    // A restart (on a schema edit: the config imports the loader) that failed
    // would leave the server reading the old schema until the config next
    // changed. Every module but a broken description's is there, and the
    // failure was printed above.
    if (marks[SERVING] !== true) throw error;
  }
  generated = true;
}

export function describeFirst(): Plugin {
  return {
    name: "describe-first",
    config() {
      // Another commit's tree, extracted whole by the deal comparison: the
      // server serves none of it, and each extraction is a hundred
      // descriptions changing at once. And the worktree commits are made in
      // (`scripts/beside.ts`), by its path from here, since a server may run
      // in a tree that is itself under a directory of that name.
      const ignored = ["**/.deal-compare/**", `${ROOT}/scratchpad/**`];
      const watching = { server: { watch: { ignored } } };
      describeOnce();
      return watching;
    },
    configureVitest: ({ defineCacheKeyGenerator }) =>
      defineCacheKeyGenerator(({ sourceCode }) => globCacheKey(sourceCode)),
    configureServer(server) {
      marks[SERVING] = true;
      const rerun = runsOf(process);
      const regenerate = (file: string): void => {
        if (!file.endsWith(".description.yaml")) return;
        rerun.request((done) =>
          // A module it writes is an edit the server already reloads on. A
          // description mid-edit may not compile: say so, and keep serving.
          execFile(
            process.execPath,
            [SCRIPT, "--quiet"],
            { timeout: RUN_TIMEOUT, killSignal: "SIGKILL" },
            (error, stdout, stderr) => {
              if (stdout) server.config.logger.info(stdout.trimEnd());
              if (error) server.config.logger.error(stderr.trimEnd() || error.message);
              done();
            },
          ),
        );
      };
      server.watcher.on("change", regenerate);
      server.watcher.on("add", regenerate);
      server.watcher.on("unlink", regenerate);
    },
  };
}

/** How long a burst of edits is gathered before one run compiles them all. */
const DEBOUNCE = 200;
/** How long a run may take before it is killed and reported. A full compile
 * takes seconds. */
const RUN_TIMEOUT = 5 * 60_000;

/** One compile at a time: every description is compiled by each run, so an
 * edit while one runs only asks for one more after it. Without this a branch
 * switch or a stash, a change event per description, started a compile each
 * at once, which swapped the machine to a halt. */
interface Runs {
  request(run: (done: () => void) => void): void;
}

/** The process's runs, kept on the process: a restart imports this module
 * afresh, and must not start a second compile beside one still running. */
const RUNS = Symbol.for("hintful.describe-first.runs");

function runsOf(proc: NodeJS.Process): Runs {
  const held = proc as unknown as Record<symbol, Runs | undefined>;
  const known = held[RUNS];
  if (known !== undefined) return known;
  let running = false;
  let again: ((done: () => void) => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const start = (): void => {
    timer = null;
    if (running || again === null) return;
    const run = again;
    again = null;
    running = true;
    run(() => {
      running = false;
      if (again !== null) start();
    });
  };
  const runs: Runs = {
    request(run) {
      again = run;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(start, DEBOUNCE);
    },
  };
  held[RUNS] = runs;
  return runs;
}
