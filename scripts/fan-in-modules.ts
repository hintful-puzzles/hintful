/**
 * How much of the engine's code hangs on one game:
 * `npm run fan-in:modules -- [--game <id>]… [--out <file>] [--state <dir>]`.
 *
 * It plays every game and reports the modules of `src/engine/fill/` and
 * `src/engine/position/` by the games that run a function of each while played,
 * and apart from them the games that run one only while they are built. It is
 * measured with V8's precise coverage and not read off imports: a fill or a
 * position game imports every module of its kind. `scripts/checks/fan-in.test.ts`
 * says what playing is.
 *
 * **To choose the next games, read `npm run fan-in`**, which counts the
 * capabilities the descriptions name and answers in a second.
 *
 * **How to read it.** The count is of reach, not of need: a module a game runs
 * and gets nothing from still counts it. A module one game shows may have a
 * second the driver did not reach, so look before calling one single-user.
 *
 * The whole collection is over an hour. It prints a line as each game ends and
 * one a minute naming the games in flight. `--state <dir>` keeps each game's
 * result there, so a run that was stopped goes on from the games it finished;
 * give it a new directory to measure again. `--out <file>` writes the full
 * report, and the summary is printed either way. Neither is committed.
 *
 * Each game runs in a process of its own, which this watches: a step that has
 * not ended in `FAN_IN_KILL_MS` (300,000) is killed, written down as an error,
 * and the game goes on from its next configuration. `FAN_IN_JOBS` games run at
 * once (3).
 */
import { type ChildProcess, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { COUNTED, emptyState, type FanInState } from "./fan-in-report.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const VITEST = path.join(ROOT, "node_modules/vitest/vitest.mjs");
const GAMES = path.join(ROOT, "src/games");
const KILL_MS = Number(process.env["FAN_IN_KILL_MS"] ?? 300_000);
const JOBS = Number(process.env["FAN_IN_JOBS"] ?? 3);

const { values: args } = parseArgs({
  options: {
    game: { type: "string", multiple: true },
    out: { type: "string" },
    state: { type: "string" },
  },
});

const all = readdirSync(GAMES, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();
const games = args.game ?? all;
const unknown = games.filter((id) => !all.includes(id));
if (unknown.length > 0) throw new Error(`no such game: ${unknown.join(", ")}`);

const stateDir = args.state ?? mkdtempSync(path.join(tmpdir(), "fan-in-"));
mkdirSync(stateDir, { recursive: true });

const running = new Map<ChildProcess, string>();
process.on("exit", () => {
  for (const child of running.keys()) child.kill("SIGKILL");
  if (args.state === undefined) rmSync(stateDir, { recursive: true, force: true });
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => process.exit(1));
}

const statePath = (id: string): string => path.join(stateDir, `${id}.json`);
const readState = (id: string): FanInState =>
  JSON.parse(readFileSync(statePath(id), "utf8")) as FanInState;

/** Run one process over `id` to its end, however it ends; how it ended. */
function runOnce(id: string, died: string | null): Promise<string> {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [
        VITEST,
        "run",
        "-c",
        "scripts/checks/diff.vitest.config.mts",
        "--pool=threads",
        "fan-in",
      ],
      {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          FAN_IN_GAME: id,
          FAN_IN_STATE: statePath(id),
          ...(died === null ? {} : { FAN_IN_DIED: died }),
        },
      },
    );
    let output = "";
    const keep = (chunk: Buffer): void => {
      output = (output + chunk.toString()).slice(-2000);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    running.set(child, id);
    let killed = false;
    // The state file is written as each step starts, so its age is how long
    // the step in flight has run.
    const watch = setInterval(() => {
      const written = Math.max(started, statSync(statePath(id)).mtimeMs);
      if (Date.now() - written < KILL_MS) return;
      killed = true;
      child.kill("SIGKILL");
    }, 1000);
    child.on("close", (code, signal) => {
      clearInterval(watch);
      running.delete(child);
      if (killed) resolve(`no answer in ${KILL_MS / 1000} s`);
      else resolve(`the process ended (${signal ?? `exit ${code}`})\n${output}`);
    });
  });
}

async function measure(id: string): Promise<FanInState> {
  if (!existsSync(statePath(id)))
    writeFileSync(statePath(id), JSON.stringify(emptyState()));
  let died: string | null = null;
  for (;;) {
    const before = readState(id);
    if (before.done) return before;
    const ended = await runOnce(id, died);
    const state = readState(id);
    if (state.done) return state;
    // Only a configuration in flight is stepped over by the next run.
    const at = state.inFlight?.config ?? null;
    if (at === null || at.startsWith("("))
      throw new Error(`${id}: stopped outside any configuration: ${ended}`);
    died = ended;
  }
}

const results = new Map<string, FanInState>();
const queue = [...games];
const beat = setInterval(() => {
  for (const id of running.values()) {
    const s = readState(id);
    const at =
      s.inFlight === null ? "starting" : `${s.inFlight.config}, ${s.inFlight.step}`;
    console.log(`  … ${id}: ${s.finished.length} configurations done, at ${at}`);
  }
}, 60_000);
const worker = async (): Promise<void> => {
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    const state = await measure(id);
    results.set(id, state);
    console.log(
      `[${results.size}/${games.length}] ${id}: ${state.boards} boards ` +
        `(${state.solvedByHint} solved by hints), ${state.ran.length} modules ran, ` +
        `${state.errors.length} errors`,
    );
  }
};
await Promise.all(Array.from({ length: JOBS }, worker));
clearInterval(beat);

interface Module {
  path: string;
  lines: number;
  ran: string[];
  /** The games that ran it only while they were built. */
  built: string[];
}

function modules(): Module[] {
  const out: Module[] = [];
  for (const dir of COUNTED)
    for (const rel of readdirSync(path.join(ROOT, dir), {
      recursive: true,
    }) as string[]) {
      if (!rel.endsWith(".ts") || rel.endsWith(".test.ts")) continue;
      const file = `${dir}/${rel}`;
      const lines = readFileSync(path.join(ROOT, file), "utf8").split("\n").length - 1;
      out.push({ path: file, lines, ran: [], built: [] });
    }
  const byPath = new Map(out.map((m) => [m.path, m]));
  const of = (file: string): Module => {
    const m = byPath.get(file);
    if (!m) throw new Error(`coverage named ${file}, which is not a counted module`);
    return m;
  };
  for (const id of games) {
    const state = results.get(id);
    if (!state) throw new Error(`no result for ${id}`);
    for (const file of state.ran) of(file).ran.push(id);
    for (const file of state.built)
      if (!state.ran.includes(file)) of(file).built.push(id);
  }
  return out.sort((a, b) => b.lines - a.lines || a.path.localeCompare(b.path));
}

const BUCKETS: [string, (n: number) => boolean][] = [
  ["no game", (n) => n === 0],
  ["one game", (n) => n === 1],
  ["two games", (n) => n === 2],
  ["3 to 9 games", (n) => n >= 3 && n <= 9],
  ["10 or more", (n) => n >= 10],
];

const measured = modules();
const single = measured.filter((m) => m.ran.length === 1);
const sum = (ms: Module[]): number => ms.reduce((n, m) => n + m.lines, 0);

const summary: string[] = [
  `# Fan-in over ${games.length} of ${all.length} games`,
  "",
  "| Played by | Modules | Lines |",
  "| --- | ---: | ---: |",
  ...BUCKETS.map(([name, is]) => {
    const ms = measured.filter((m) => is(m.ran.length));
    return `| ${name} | ${ms.length} | ${sum(ms)} |`;
  }),
  `| **all** | **${measured.length}** | **${sum(measured)}** |`,
  "",
  `Of the modules no game runs while played, ${measured.filter((m) => m.ran.length === 0 && m.built.length > 0).length} run while a game is built.`,
  "",
  "## Games by the single-user modules they hold",
  "",
  "| Game | Modules | Lines |",
  "| --- | ---: | ---: |",
  ...games
    .map((id) => ({ id, ms: single.filter((m) => m.ran[0] === id) }))
    .filter((g) => g.ms.length > 0)
    .sort((a, b) => sum(b.ms) - sum(a.ms))
    .map((g) => `| ${g.id} | ${g.ms.length} | ${sum(g.ms)} |`),
];

const name = (file: string): string => file.replace(/^src\/engine\//, "");
const errors = games.flatMap((id) =>
  (results.get(id)?.errors ?? []).map(
    (e) => `- ${id}, \`${e.config}\`, ${e.step}: ${e.message.replaceAll("\n", "\n  ")}`,
  ),
);
const full: string[] = [
  ...summary,
  "",
  "## Single-user modules, largest first",
  "",
  "| Module | Lines | Played by | Built only by |",
  "| --- | ---: | --- | ---: |",
  ...single.map(
    (m) => `| ${name(m.path)} | ${m.lines} | ${m.ran[0]} | ${m.built.length || ""} |`,
  ),
  "",
  "## Every other module",
  "",
  "| Module | Lines | Played by | Built only by |",
  "| --- | ---: | --- | --- |",
  ...measured
    .filter((m) => m.ran.length !== 1)
    .sort((a, b) => a.ran.length - b.ran.length || b.lines - a.lines)
    .map(
      (m) =>
        `| ${name(m.path)} | ${m.lines} | ${m.ran.length}: ${m.ran.join(" ")} | ${m.built.length}: ${m.built.join(" ")} |`,
    ),
  "",
  `## Errors (${errors.length})`,
  "",
  ...errors,
];

console.log(`\n${summary.join("\n")}\n\n${errors.length} errors.`);
if (args.out !== undefined) {
  mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  writeFileSync(args.out, `${full.join("\n")}\n`);
  console.log(`Full report: ${path.resolve(args.out)}`);
}
