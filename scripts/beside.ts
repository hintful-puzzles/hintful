/**
 * Commits and pushes from a worktree of this repository's own, so that the main
 * tree can be edited while the gate runs:
 *
 *     npm run beside -- commit -m <message> | -F <file>
 *     npm run beside -- carry
 *     npm run beside -- push
 *
 * **`commit`** takes what is staged, commits it in the worktree through the
 * ordinary hook, and moves the main tree's branch onto the commit once it has
 * passed. It rewrites no file and no index of the main tree: what was edited or
 * staged since is left as it was. With no message it takes the last one again,
 * for a commit the gate refused.
 *
 * **`carry`** brings a fix made in the worktree, after a refusal, back to the
 * main tree: into the index, and into the files under their later edits.
 *
 * **`push`** walks the hint sweeps over what the push carries, then pushes.
 *
 * What to do after each way it can stop is `docs/testing.md` § "Committing
 * while you work". One runs at a time and one more waits. The worktree is kept between runs, and
 * links to the main tree's `node_modules`, so no dependency changes while one
 * runs.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** Git tells a hook's children which repository they are in, and would tell
 * every git run here the same. Those variables and no others: the author and
 * the credentials can come from the environment too. */
const REPOSITORY = spawnSync("git", ["rev-parse", "--local-env-vars"], {
  encoding: "utf8",
}).stdout.split("\n");
const ENV = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !REPOSITORY.includes(name)),
);

class Refusal extends Error {}
function refuse(message: string): never {
  throw new Refusal(message);
}

function tryGit(cwd: string, args: readonly string[], input = "") {
  return spawnSync("git", args, {
    cwd,
    env: ENV,
    input,
    encoding: "utf8",
    maxBuffer: 1 << 30,
  });
}
function git(cwd: string, args: readonly string[], input = ""): string {
  const r = tryGit(cwd, args, input);
  if (r.status !== 0) refuse(`git ${args.join(" ")}:\n${r.stderr.trim()}`);
  return r.stdout;
}
const line = (cwd: string, ...args: string[]) => git(cwd, args).trim();

/** The main tree, wherever in the repository this was called from. */
const MAIN = path.dirname(
  line(process.cwd(), "rev-parse", "--path-format=absolute", "--git-common-dir"),
);
const HOME = path.join(MAIN, "scratchpad/beside");
const TREE = path.join(HOME, "tree");
const HOOKS = ".husky/_";
const at = (name: string) => path.join(HOME, name);

/** What the last run left. `sent` is the tree the worktree was given, and
 * `null` while it is being given one. */
interface State {
  readonly sent: string | null;
  readonly landed: string | null;
}
function state(): State {
  if (!existsSync(at("state.json"))) return { sent: null, landed: null };
  return JSON.parse(readFileSync(at("state.json"), "utf8")) as State;
}
function remember(change: Partial<State>): void {
  replace("state.json", { ...state(), ...change });
}
function replace(name: string, value: unknown): void {
  const next = at(`${name}.${process.pid}`);
  writeFileSync(next, JSON.stringify(value));
  renameSync(next, at(name));
}

/** Who holds a lock: `base` is the commit its run began from, and `group` the
 * process group of the command it is running. */
interface Holder {
  readonly pid: number;
  readonly verb: string;
  readonly base: string;
  readonly group: number | null;
}
const held = new Set<string>();

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function holderOf(lock: string): Holder | null {
  try {
    return JSON.parse(readFileSync(at(lock), "utf8")) as Holder;
  } catch {
    return null; // Released since it was seen.
  }
}

/** Take `lock`, or return who has it. Linking a file already written makes the
 * lock appear whole. */
function take(lock: string, mine: Holder): Holder | null {
  const written = at(`${lock}.${process.pid}`);
  writeFileSync(written, JSON.stringify(mine));
  try {
    for (;;) {
      try {
        linkSync(written, at(lock));
        held.add(lock);
        return null;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
      const holder = holderOf(lock);
      if (holder === null) continue;
      if (alive(holder.pid)) return holder;
      if (holder.group !== null && alive(-holder.group))
        refuse(
          `a ${holder.verb} was cut short and what it ran is still going: ` +
            `end it with \`kill -- -${holder.group}\`, then run this again`,
        );
      rmSync(at(lock), { force: true });
    }
  } finally {
    rmSync(written);
  }
}
function release(lock: string): void {
  if (held.delete(lock)) rmSync(at(lock), { force: true });
}

/** Take the worktree, waiting for the run that has it. Returns the commit the
 * main tree is on by then. */
async function takeTurn(verb: string): Promise<string> {
  const base = line(MAIN, "rev-parse", "HEAD");
  const mine: Holder = { pid: process.pid, verb, base, group: null };
  const first = take("lock", mine);
  if (first === null) return base;
  // Two waiting commits could land in either order, and the later one's tree
  // holds the earlier's.
  if (take("waiting", mine) !== null)
    refuse(`a ${first.verb} is running and another run already waits for it`);
  console.log(`beside: waiting for the ${first.verb} that is running`);
  while (take("lock", mine) !== null) await sleep(500);
  release("waiting");
  const now = line(MAIN, "rev-parse", "HEAD");
  if (now === base) {
    if (first.verb === "commit" && first.base === base)
      refuse(
        "the commit this waited for did not land, so this stopped too: mend that one first",
      );
    return base;
  }
  // A push carries whatever has landed. A commit's tree was made over one HEAD.
  if (verb === "push") return now;
  if (now !== state().landed || line(MAIN, "rev-parse", `${now}^`) !== base)
    refuse(
      "the branch moved while this waited: look at what is staged, and run it again",
    );
  return now;
}

/** The tree the worktree holds where it is not the one it was given: a fix
 * nobody carried back. */
function uncarried(): string | null {
  const { sent } = state();
  if (sent === null || !existsSync(TREE)) return null;
  git(TREE, ["add", "-A"]);
  const now = line(TREE, "write-tree");
  return now === sent ? null : now;
}

function branch(): string {
  const r = tryGit(MAIN, ["symbolic-ref", "--short", "HEAD"]);
  if (r.status !== 0) refuse("the main tree is on no branch");
  return r.stdout.trim();
}

/** Make the worktree hold `tree` as staged changes over `base`. */
function give(base: string, tree: string): void {
  if (uncarried() !== null)
    refuse(
      `the worktree holds a fix that was not carried back: \`npm run beside -- carry\`, ` +
        `or drop it with \`git -C ${path.relative(MAIN, TREE)} read-tree --reset -u ${state().sent}\``,
    );
  if (!existsSync(path.join(MAIN, HOOKS, "pre-commit")))
    refuse(
      `${HOOKS}/pre-commit is missing, so no gate would run: npm install writes it`,
    );
  if (!existsSync(TREE)) {
    git(MAIN, ["worktree", "prune"]);
    git(MAIN, ["worktree", "add", "--detach", TREE, base]);
  }
  remember({ sent: null });
  // What an interrupted run left untracked goes with the checkout once staged.
  git(TREE, ["add", "-A"]);
  git(TREE, ["checkout", "-q", "-f", "--no-track", "-B", "beside", base]);
  const upstream = tryGit(MAIN, [
    "rev-parse",
    "--abbrev-ref",
    `${branch()}@{upstream}`,
  ]);
  // The sweeps compare with the upstream of the branch they run on.
  if (upstream.status === 0)
    git(TREE, ["branch", "-q", `--set-upstream-to=${upstream.stdout.trim()}`]);
  git(TREE, ["read-tree", "--reset", "-u", tree]);
  // Both are ignored, so no commit brings them.
  cpSync(path.join(MAIN, HOOKS), path.join(TREE, HOOKS), { recursive: true });
  const modules = path.join(TREE, "node_modules");
  if (lstatSync(modules, { throwIfNoEntry: false }) === undefined)
    symlinkSync(path.join(MAIN, "node_modules"), modules);
  remember({ sent: tree });
}

let running: number | null = null;
/** Run in a process group of its own, since ending git alone leaves its hook
 * running. */
function runInTree(
  command: string,
  args: readonly string[],
  env = {},
): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: TREE,
      env: { ...ENV, ...env },
      detached: true,
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      running = null;
      resolve(code ?? 1);
    });
    if (child.pid === undefined) return;
    running = child.pid;
    const lock = holderOf("lock");
    if (lock !== null) replace("lock", { ...lock, group: child.pid });
  });
}

function endGroup(signal: NodeJS.Signals): void {
  if (running === null) return;
  try {
    process.kill(-running, signal);
  } catch {
    // It ended by itself.
  }
}
async function interrupted(): Promise<void> {
  const group = running;
  endGroup("SIGTERM");
  // A test worker inside a long computation never reads the first signal.
  for (let i = 0; i < 20 && group !== null && alive(-group); i++) await sleep(100);
  if (group !== null && alive(-group)) process.kill(-group, "SIGKILL");
  for (const lock of [...held]) release(lock);
  console.error("beside: interrupted");
  process.exit(130);
}
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
  process.on(signal, () => {
    if (!stopping) void interrupted();
    stopping = true;
  });

/** The message asked for, or the last one's. */
function message(args: readonly string[]): string {
  const [flag, value, ...rest] = args;
  if (flag === undefined) {
    if (!existsSync(at("message"))) refuse("say -m <message> or -F <file>");
    return readFileSync(at("message"), "utf8");
  }
  if (value === undefined || rest.length > 0 || (flag !== "-m" && flag !== "-F"))
    refuse("commit takes one -m <message> or one -F <file>, and nothing else");
  if (flag === "-m") return value;
  // npm runs a script at the root, and says where it was called from.
  return readFileSync(path.resolve(process.env["INIT_CWD"] ?? "", value), "utf8");
}

async function commit(args: readonly string[]): Promise<void> {
  const text = message(args);
  const onto = branch();
  const tree = line(MAIN, "write-tree");
  if (tree === line(MAIN, "rev-parse", "HEAD^{tree}")) refuse("nothing is staged");
  const base = await takeTurn("commit");
  give(base, tree);
  writeFileSync(at("message"), text);
  rmSync(at("gated"), { force: true });
  const code = await runInTree("git", ["commit", "-F", at("message")], {
    GATE_PROOF: at("gated"),
  });
  if (stopping) return;
  if (code !== 0)
    refuse(
      `the commit was refused, and the main tree is as it was. Fix it in ` +
        `${path.relative(MAIN, TREE)}, then \`npm run beside -- carry\` and ` +
        "`npm run beside -- commit`",
    );
  const made = line(TREE, "rev-parse", "HEAD");
  const gated = existsSync(at("gated")) ? readFileSync(at("gated"), "utf8").trim() : "";
  if (gated !== tree || line(TREE, "rev-parse", `${made}^{tree}`) !== tree)
    refuse(`${made} is not what was staged, passed by the gate: it was not landed`);
  // Git makes the move only where the branch is still on `base`.
  git(MAIN, ["update-ref", "-m", "beside: land", `refs/heads/${onto}`, made, base]);
  remember({ landed: made });
  rmSync(at("message"));
  console.log(`beside: landed ${line(MAIN, "log", "-1", "--format=%h %s", made)}`);
}

/** Bring one file's fix under the main tree's later edits. Returns whether a
 * person has to finish it. */
function carryFile(file: string, sent: string, fixed: string): boolean {
  const patch = git(TREE, [
    "diff",
    "--binary",
    "--no-renames",
    sent,
    fixed,
    "--",
    file,
  ]);
  if (tryGit(MAIN, ["apply", "-"], patch).status === 0) return false;
  const before = tryGit(TREE, ["show", `${sent}:${file}`]);
  const after = tryGit(TREE, ["show", `${fixed}:${file}`]);
  const here = path.join(MAIN, file);
  if (before.status !== 0 || after.status !== 0 || !existsSync(here)) return true;
  writeFileSync(at("before"), before.stdout);
  writeFileSync(at("after"), after.stdout);
  const labels = ["-L", "later edits", "-L", "sent", "-L", "the fix"];
  const merged = tryGit(MAIN, [
    "merge-file",
    ...labels,
    here,
    at("before"),
    at("after"),
  ]);
  return merged.status !== 0;
}

function carry(): void {
  const base = line(MAIN, "rev-parse", "HEAD");
  const mine: Holder = { pid: process.pid, verb: "carry", base, group: null };
  if (take("lock", mine) !== null) refuse("a run is using the worktree");
  const { sent } = state();
  const fixed = uncarried();
  if (sent === null || fixed === null) refuse("the worktree holds no fix to carry");
  const whole = git(TREE, ["diff", "--binary", "--no-renames", sent, fixed]);
  const staged = tryGit(MAIN, ["apply", "--cached", "-"], whole);
  if (staged.status !== 0)
    refuse(
      `what is staged has changed under the fix, and nothing was carried:\n${staged.stderr.trim()}`,
    );
  const files = git(TREE, ["diff", "--name-only", "--no-renames", "-z", sent, fixed])
    .split("\0")
    .filter((f) => f !== "");
  const unfinished = files.filter((f) => carryFile(f, sent, fixed));
  remember({ sent: fixed });
  console.log(`beside: carried and staged ${files.join(", ")}`);
  if (unfinished.length > 0)
    refuse(
      `the fix is staged, and meets a later edit in the working copy of ` +
        `${unfinished.join(", ")}: finish the merge there. The commit does not wait for it`,
    );
}

async function push(): Promise<void> {
  const onto = branch();
  const upstream = tryGit(MAIN, ["config", "--get", `branch.${onto}.remote`]);
  if (upstream.status !== 0) refuse(`${onto} has no remote to push to`);
  const base = await takeTurn("push");
  give(base, line(MAIN, "rev-parse", `${base}^{tree}`));
  if ((await runInTree("npm", ["run", "test:hint-sweeps"])) !== 0)
    refuse("the hint sweeps failed, and nothing was pushed");
  const to = [upstream.stdout.trim(), `HEAD:refs/heads/${onto}`];
  if ((await runInTree("git", ["push", ...to])) !== 0) refuse("the push was refused");
  console.log(`beside: pushed ${line(MAIN, "log", "-1", "--format=%h %s", base)}`);
}

const [verb, ...args] = process.argv.slice(2);
try {
  mkdirSync(HOME, { recursive: true });
  if (verb === "commit") await commit(args);
  else if (verb === "carry" && args.length === 0) carry();
  else if (verb === "push" && args.length === 0) await push();
  else
    refuse("usage: npm run beside -- commit [-m <message> | -F <file>] | carry | push");
} catch (e) {
  if (!(e instanceof Refusal)) throw e;
  if (!stopping) console.error(`beside: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (!stopping) for (const lock of [...held]) release(lock);
}
