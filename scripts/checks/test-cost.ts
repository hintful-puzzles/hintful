/**
 * The gate's cost budget: what each test file may cost, what the suite may,
 * and what a hook's run may, all in CPU time (`build-pipeline`, "The gate
 * holds each test file to a cost budget" and "A hook's run is held to a
 * ceiling").
 *
 *     node scripts/checks/test-cost.ts report <log>
 *
 * reads the costs `test-cost-setup.ts` appended to the log the gate names in
 * `TEST_COST_RUN`, prints the dearest files, records the costs for the hooks'
 * next plans, and fails when a file is over its budget.
 *
 *     node scripts/checks/test-cost.ts shard <log> <shard>/<shards>
 *
 * is `report` for a shard of CI's suite (`src/engine/testing/gate-shard.ts`),
 * which also writes
 * the shard's costs, in reference seconds, where CI's last job reads them:
 *
 *     node scripts/checks/test-cost.ts suite
 *
 * sums the shards, and fails when the shards' mean is over a shard's budget.
 *
 *     node scripts/checks/test-cost.ts fit <commit|push>
 *
 * reads a plan `select-tests.ts` printed and prints the part of it that fits
 * the hook's ceiling, from the costs the last runs recorded. What a commit
 * leaves out is CI's, and a push's that is asked to run tests (the list in
 * {@link DEFERRED}); what a push leaves out is CI's, which runs everything.
 *
 * **Every cost is in reference seconds**: CPU seconds scaled by how much
 * slower or faster this machine runs `cpu-unit.ts`'s workload than the
 * runner of Gate run 40553996591 did, so that one table holds on every
 * runner GitHub hands out.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { shardFromEnv } from "../../src/engine/testing/gate-shard.ts";
import { cpuUnit } from "./cpu-unit.ts";

/**
 * The budgets in reference seconds (design D3 of `enforce-test-time-budgets`):
 * no one file is a fifth of a worker's share of a ten-minute run.
 *
 * A shard of CI's suite runs on a runner of its own, so the run's wall time is
 * its dearest shard's, and the suite as a whole has no budget: it grows a
 * shard at a time (the matrix in `.github/workflows/gate.yml`). What is held
 * is the shards' mean, since the placement of files is blind to their cost
 * (`gate-shard.ts`). A shard of 901 s took 7.8 minutes, its setup included
 * (Gate run 44877134962), so at a mean of 900 s a shard a third over it runs
 * about ten, the run's length before the shards. That run's mean was 603 s
 * over four shards.
 */
const BUDGET = { file: 120, shard: 900, commit: 90, push: 300 };

/** The workload's main-thread CPU seconds on the reference runner: its
 * process CPU there (Gate run 40553996591, the least of three, 1.458 s) times
 * the share of it the main thread spends (0.83 here, three rounds of three,
 * 2026-11-10). */
const REFERENCE_UNIT = 1.21;

/**
 * How far past its budget a cost is named, and still passes: the scaling's
 * error between runners. One tree on two runners (Gate runs 40572795933 and
 * 40574611255, units 1.470 and 2.238 s) read 1.20 times as dear in all on the
 * slower, and 1.16 to 1.36 times by file, since a lone workload does not see
 * what slows the suite's memory-heavy work most. A threshold the tree sits
 * just under would fail it on whichever runner it drew.
 */
const MARGIN = 1.25;

/** Past this share of its budget a cost is named as near it, and passes. */
const NEAR = 0.9;

const CACHE = "node_modules/.cache/test-cost";
/** The costs each file last recorded on this machine. */
const RECORD = path.join(CACHE, "costs.json");
/** The files a commit hook left out, one per line. */
const DEFERRED = path.join(CACHE, "deferred");
/** Each shard's costs in reference seconds, as `<shard>-of-<shards>.jsonl`:
 * where a shard of CI's suite writes them and CI's last job reads them, which
 * `.github/workflows/gate.yml` names to carry them between the two. */
const SHARDS = path.join(CACHE, "shards");

const TREATMENTS =
  'docs/testing.md § "Right-sizing the gate" gives the treatments: write down a ' +
  "board a search finds, turn a board count down where the property is " +
  "systematic, move more of the same to the slow tier, or retire what a cheaper " +
  "test already catches.";

/** One test file's cost in one run, as the setup file wrote it. A spread
 * file's share is its own entry, told apart by `project`. */
interface Line {
  file: string;
  project: string;
  /** User plus system CPU seconds, with {@link inherited}. */
  cpu: number;
  /** The seconds of the boards it used that an earlier file in its worker
   * dealt: charged to it, and counted once in the suite's total. */
  inherited: number;
  /** The seconds of the boards it dealt itself, part of {@link cpu}. */
  dealt: number;
  /** The seconds of the cases titled for each game. */
  games: Record<string, number>;
  /** Whether the run skipped some games' cases. */
  narrowed: boolean;
}

/** What a file's share costs, in seconds: the cases titled for no game, and
 * those of each game. */
interface Entry {
  base: number;
  games: Record<string, number>;
}

/** Per file, per project. */
type CostRecord = Record<string, Record<string, Entry>>;

function readRun(log: string): Line[] {
  return readFileSync(log, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as Line);
}

function readRecord(): CostRecord {
  if (!existsSync(RECORD)) return {};
  return JSON.parse(readFileSync(RECORD, "utf8")) as CostRecord;
}

/** A file and its share, as a reader names it. */
function label(file: string, project: string): string {
  return project === "main" ? file : `${file} (${project})`;
}

const seconds = (s: number): string => `${s.toFixed(0).padStart(5)} s`;

/** What a run's files cost together: a board one file dealt and others used
 * counts once, where it was dealt. */
const totalOf = (lines: readonly Line[]): number =>
  lines.reduce((sum, l) => sum + l.cpu - l.inherited, 0);

const minutes = (s: number): string => (s / 60).toFixed(1);

/** Prints the run's costs, records them, and says whether each file is within
 * its budget, beside the costs in reference seconds, dearest first. */
function report(log: string): { lines: Line[]; ok: boolean } {
  const unit = cpuUnit();
  const lines = readRun(log)
    .map((l) => toReference(l, REFERENCE_UNIT / unit))
    .sort((a, b) => b.cpu - a.cpu);
  const total = totalOf(lines);
  console.log(
    `Test CPU time: ${minutes(total)} minutes over ${lines.length} files, ` +
      `${minutes(lines.reduce((sum, l) => sum + l.dealt, 0))} of them dealing boards, ` +
      `in reference seconds (this machine's unit ${unit.toFixed(3)} s, the reference's ${REFERENCE_UNIT}).`,
  );
  const failed: string[] = [];
  for (const l of lines) {
    // What a cut can save is the file's own work, which a board another file
    // dealt is not: the suite counts that board once, where it was dealt.
    const elsewhere =
      l.inherited >= 1
        ? `  [${l.inherited.toFixed(0)} s of boards dealt elsewhere]`
        : "";
    const at = `${seconds(l.cpu)}  ${label(l.file, l.project)}${elsewhere}`;
    if (l.cpu > MARGIN * BUDGET.file) failed.push(at);
    else if (l.cpu > NEAR * BUDGET.file)
      console.log(`${at}  (${standing(l.cpu, BUDGET.file)} of ${BUDGET.file} s)`);
    else if (l.cpu >= 10) console.log(at);
  }
  record(lines);
  if (failed.length > 0) {
    console.log(
      `\n✗ over the budget of ${BUDGET.file} s a file by more than the runners differ:`,
    );
    for (const at of failed) console.log(at);
    console.log(TREATMENTS);
  }
  return { lines, ok: failed.length === 0 };
}

/** `report` for a shard of CI's suite, which also writes the shard's costs for
 * {@link reportSuite}. */
function reportShard(log: string, part: string): boolean {
  const shard = shardFromEnv({ GATE_CI_PART: part });
  if (shard === null) throw new Error(`not a shard: ${part}`);
  const { lines, ok } = report(log);
  mkdirSync(SHARDS, { recursive: true });
  writeFileSync(
    path.join(SHARDS, `${shard.index + 1}-of-${shard.of}.jsonl`),
    lines.map((l) => `${JSON.stringify(l)}\n`).join(""),
  );
  return ok;
}

/**
 * Sums the shards of CI's suite, and says whether their mean is within a
 * shard's budget. Refuses a set of shards with one missing, which would read
 * as a cheaper suite.
 */
function reportSuite(): boolean {
  const found = existsSync(SHARDS) ? readdirSync(SHARDS) : [];
  const shards = found.map((name) => {
    const match = /^(\d+)-of-(\d+)\.jsonl$/.exec(name);
    if (match === null)
      throw new Error(`not a shard's costs: ${path.join(SHARDS, name)}`);
    return {
      index: Number(match[1]),
      of: Number(match[2]),
      lines: readRun(path.join(SHARDS, name)),
    };
  });
  const of = shards[0]?.of ?? 0;
  const indices = shards.map((s) => s.index).sort((a, b) => a - b);
  if (
    of === 0 ||
    shards.some((s) => s.of !== of) ||
    indices.join() !== Array.from({ length: of }, (_, i) => i + 1).join()
  ) {
    console.log(
      `✗ the shards' costs in ${SHARDS} are not one whole set: ${found.join(", ") || "none"}.`,
    );
    return false;
  }
  const lines = shards.flatMap((s) => s.lines);
  const total = totalOf(lines);
  const mean = total / of;
  console.log(
    `Test CPU time: ${minutes(total)} minutes over ${lines.length} files in ${of} shards, ` +
      `in reference seconds; by shard ` +
      shards
        .sort((a, b) => a.index - b.index)
        .map((s) => `${minutes(totalOf(s.lines))}`)
        .join(", ") +
      ".",
  );
  let ok = true;
  if (mean > MARGIN * BUDGET.shard) {
    console.log(
      `\n✗ the shards cost ${minutes(mean)} minutes on average, over a shard's budget of ` +
        `${minutes(BUDGET.shard)} by more than the runners differ. Add a shard to the matrix ` +
        "in .github/workflows/gate.yml, or cut what costs most.",
    );
    ok = false;
  } else if (mean > NEAR * BUDGET.shard) {
    console.log(
      `The shards' mean is ${standing(mean, BUDGET.shard)} of ${minutes(BUDGET.shard)} minutes: ` +
        "the next growth wants a shard more in .github/workflows/gate.yml.",
    );
  }
  if (!ok) console.log(TREATMENTS);
  return ok;
}

/** Where a cost that passes stands against its budget, in words. */
function standing(cost: number, budget: number): string {
  return cost > budget
    ? "over its budget, within how much runners differ,"
    : "near its budget";
}

/** A line's seconds, scaled to the reference runner's. */
function toReference(l: Line, scale: number): Line {
  const games: Record<string, number> = {};
  for (const [id, s] of Object.entries(l.games)) games[id] = s * scale;
  return {
    ...l,
    cpu: l.cpu * scale,
    inherited: l.inherited * scale,
    dealt: l.dealt * scale,
    games,
  };
}

/** Keeps each file's costs for the hooks' next plans. A run that skipped some
 * games' cases keeps the other games' costs from before. */
function record(lines: readonly Line[]): void {
  const kept = readRecord();
  // A run of a file runs every share of it, so the shares it ran replace the
  // file's record whole: a file spread since keeps no stale entry.
  const before = { ...kept };
  for (const file of new Set(lines.map((l) => l.file))) kept[file] = {};
  const carried = new Set<string>();
  for (const l of lines) {
    // A narrowed run may walk fewer shares than the run before it did, and its
    // first then holds the costs of every game the others had.
    const was = before[l.file] ?? {};
    const own = was[l.project]?.games;
    const others =
      own ??
      (carried.has(l.file)
        ? {}
        : Object.assign({}, ...Object.values(was).map((e) => e.games)));
    carried.add(l.file);
    const games: Record<string, number> = l.narrowed ? { ...others } : {};
    let inGames = 0;
    for (const [id, s] of Object.entries(l.games)) {
      games[id] = s;
      inGames += s;
    }
    kept[l.file] = { ...kept[l.file], [l.project]: { base: l.cpu - inGames, games } };
  }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(RECORD, JSON.stringify(kept));
}

/** A plan's lines, as `select-tests.ts` prints them. */
interface Plan {
  scope: string[];
  whole: string[];
  narrow: string[];
  /** The test files a commit stages, which it runs `whole`: none in a push's
   * plan, nor in `ALL`, where every file is whole. */
  staged: string[];
  /** The files the plan says run whatever they cost, each also in one of the
   * lists above. */
  keep: string[];
}

function readPlan(role: "commit" | "push", text: string): Plan | "NOTHING" {
  const lines = text.split("\n").filter((l) => l !== "");
  if (lines.includes("NOTHING")) return "NOTHING";
  if (lines.includes("ALL")) {
    const files = execFileSync(
      "git",
      ["ls-files", ":(glob)src/**/*.test.ts", ":(glob)vite-plugins/**/*.test.ts"],
      { encoding: "utf8" },
    );
    const whole = files.split("\n").filter(Boolean);
    return { scope: [], whole, narrow: [], staged: [], keep: [] };
  }
  const of = (kind: string) =>
    lines.filter((l) => l.startsWith(`${kind} `)).map((l) => l.slice(kind.length + 1));
  const scope = of("scope")[0];
  return {
    scope: scope === undefined || scope === "-" ? [] : scope.split(","),
    whole: of("whole"),
    narrow: of("narrow"),
    staged: role === "commit" ? of("whole") : [],
    keep: of("keep"),
  };
}

function printPlan(plan: Plan): string {
  return [
    ...(plan.narrow.length > 0 ? [`scope ${plan.scope.join(",") || "-"}`] : []),
    ...plan.whole.map((f) => `whole ${f}`),
    ...plan.narrow.map((f) => `narrow ${f}`),
  ].join("\n");
}

/** What a file costs run whole (`scope` null), or narrowed to `scope`, in
 * seconds, or `null` when no run here has recorded it. */
function predicted(
  kept: CostRecord,
  file: string,
  scope: readonly string[] | null,
): number | null {
  const shares = kept[file];
  if (shares === undefined) return null;
  let s = 0;
  for (const entry of Object.values(shares)) {
    s += entry.base;
    for (const [id, g] of Object.entries(entry.games))
      if (scope === null || scope.includes(id)) s += g;
  }
  return s;
}

/**
 * The part of a hook's plan that fits its ceiling. A file no run has recorded
 * runs, and records; so does a test file a commit stages, which is what the
 * author just wrote, and one the plan says to `keep`. The rest is taken cheapest first while it fits, so the
 * most files run, and a commit writes what it left out to {@link DEFERRED}.
 *
 * The ceiling is the rest's alone. Charged with the files that run anyway, a
 * commit that staged dear tests ran nothing else: a game's commit staging
 * 142 s of its own tests left a 0.02 s snapshot of that game's capabilities to
 * CI, which found the capability the commit had removed.
 */
function fitPlan(role: "commit" | "push", text: string): string {
  const plan = readPlan(role, text);
  if (plan === "NOTHING") return "NOTHING";
  const kept = readRecord();
  const ceiling = BUDGET[role];
  const items = [
    ...plan.whole.map((file) => ({
      file,
      kind: "whole" as const,
      cost: predicted(kept, file, null),
    })),
    ...plan.narrow.map((file) => ({
      file,
      kind: "narrow" as const,
      cost: predicted(kept, file, plan.scope),
    })),
  ];
  const alwaysRuns = (i: (typeof items)[number]) =>
    i.cost === null || plan.staged.includes(i.file) || plan.keep.includes(i.file);
  const fitted: Plan = { ...plan, whole: [], narrow: [] };
  const left: typeof items = [];
  let forced = 0;
  for (const item of items.filter(alwaysRuns)) {
    fitted[item.kind].push(item.file);
    forced += item.cost ?? 0;
  }
  let spent = 0;
  const rest = items
    .filter((i) => !alwaysRuns(i))
    .sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0));
  for (const item of rest) {
    const cost = item.cost ?? 0;
    if (spent + cost <= ceiling) {
      fitted[item.kind].push(item.file);
      spent += cost;
    } else left.push(item);
  }
  const unmeasured = items.filter((i) => i.cost === null).length;
  process.stderr.write(
    `✓ this ${role}'s selected tests should cost ${spent.toFixed(0)} s of CPU, ` +
      `of its ceiling of ${ceiling.toFixed(0)}` +
      (forced > 0
        ? `, beside ${forced.toFixed(0)} s of files that run whatever they cost`
        : "") +
      (unmeasured > 0 ? `, and ${unmeasured} file(s) no run here has measured` : "") +
      ".\n",
  );
  if (left.length > 0) {
    const leftCost = left.reduce((sum, i) => sum + (i.cost ?? 0), 0);
    process.stderr.write(
      `  ${left.length} file(s), ${leftCost.toFixed(0)} s, are left to ` +
        `${role === "commit" ? "CI (and to `GATE_PUSH_TESTS=1 git push`)" : "the Gate workflow in CI"}. The dearest:\n` +
        left
          .slice(-5)
          .reverse()
          .map((i) => `  ${seconds(i.cost ?? 0)}  ${i.file}\n`)
          .join(""),
    );
    if (role === "commit") {
      mkdirSync(CACHE, { recursive: true });
      const before = existsSync(DEFERRED) ? readFileSync(DEFERRED, "utf8") : "";
      writeFileSync(DEFERRED, before + left.map((i) => `${i.file}\n`).join(""));
    }
  }
  return printPlan(fitted);
}

if (process.argv[1] === import.meta.filename) {
  const [command, arg] = process.argv.slice(2);
  const part = process.argv[4];
  if (command === "report" && arg !== undefined) {
    if (!report(arg).ok) process.exitCode = 1;
  } else if (command === "shard" && arg !== undefined && part !== undefined) {
    if (!reportShard(arg, part)) process.exitCode = 1;
  } else if (command === "suite") {
    if (!reportSuite()) process.exitCode = 1;
  } else if (command === "fit" && (arg === "commit" || arg === "push")) {
    process.stdout.write(`${fitPlan(arg, readFileSync(0, "utf8"))}\n`);
  } else {
    throw new Error(
      "usage: test-cost.ts report <log> | shard <log> <shard>/<shards> | suite | fit <commit|push>",
    );
  }
}
