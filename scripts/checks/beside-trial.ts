/**
 * Plays `scripts/beside.ts` through its failures, in a throwaway repository
 * with a remote beside it. The repository's commit hook is this one's own, over
 * a stand-in gate that refuses a file holding `BAD` and waits while told to.
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SCRIPT = path.join(ROOT, "scripts/beside.ts");
/** Longer than any step here takes on a loaded machine. */
const PATIENCE = 60_000;

const GATE = `echo $$ >"$TRIAL/started"
while [ -e "$TRIAL/hold" ]; do sleep 0.05; done
! grep -q BAD a.txt
`;
const TEN = Array.from({ length: 10 }, (_, i) => `line ${i}\n`).join("");

/** A repository of its own for one trial. */
class Repo {
  readonly dir = realpathSync(mkdtempSync(path.join(tmpdir(), "beside-")));
  readonly main = path.join(this.dir, "main");
  readonly tree = path.join(this.main, "scratchpad/beside/tree");
  readonly env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        ([k]) => !/^(GIT|GATE|HUSKY|INIT_CWD)/.test(k),
      ),
    ),
    TRIAL: this.dir,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_NAME: "trial",
    GIT_AUTHOR_EMAIL: "trial@localhost",
    GIT_COMMITTER_NAME: "trial",
    GIT_COMMITTER_EMAIL: "trial@localhost",
  };

  constructor() {
    mkdirSync(path.join(this.main, ".husky/_"), { recursive: true });
    mkdirSync(path.join(this.main, "scripts"));
    mkdirSync(path.join(this.main, "node_modules"));
    this.git("init", "-q", "-b", "main");
    this.write(".gitignore", "node_modules\n/scratchpad/\n/.husky/_/\n");
    this.write("a.txt", TEN);
    this.write("b.txt", "b\n");
    this.write("scripts/gate.sh", GATE);
    this.write(
      "package.json",
      JSON.stringify({ scripts: { "test:hint-sweeps": '! grep -q SWEEP "a.txt"' } }),
    );
    copyFileSync(
      path.join(ROOT, ".husky/pre-commit"),
      path.join(this.main, ".husky/pre-commit"),
    );
    this.git("add", "-A");
    this.git("commit", "-q", "-m", "first");
    this.git("init", "-q", "--bare", "../remote.git");
    this.git("remote", "add", "origin", path.join(this.dir, "remote.git"));
    this.git("push", "-q", "-u", "origin", "main");
    this.write(".husky/_/pre-commit", "#!/bin/sh\nsh -e .husky/pre-commit\n");
    spawnSync("chmod", ["+x", path.join(this.main, ".husky/_/pre-commit")]);
    this.git("config", "core.hooksPath", ".husky/_");
  }

  git(...args: string[]): string {
    const r = spawnSync("git", args, {
      cwd: this.main,
      env: this.env,
      encoding: "utf8",
    });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  }
  read(file: string, dir = this.main): string {
    return readFileSync(path.join(dir, file), "utf8");
  }
  write(file: string, text: string, dir = this.main): void {
    writeFileSync(path.join(dir, file), text);
  }
  stage(file: string, text: string): void {
    this.write(file, text);
    this.git("add", file);
  }
  hold(): void {
    this.write("hold", "", this.dir);
  }
  letGo(): void {
    rmSync(path.join(this.dir, "hold"));
  }
  /** Start the command; `ended` gives its status and all it printed. */
  start(...args: string[]): Run {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      cwd: this.main,
      env: this.env,
    });
    let said = "";
    child.stdout.on("data", (d) => {
      said += d;
    });
    child.stderr.on("data", (d) => {
      said += d;
    });
    const ended = new Promise<Ended>((resolve, reject) => {
      const late = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error(`${args.join(" ")} did not end:\n${said}`));
      }, PATIENCE);
      child.on("close", (code) => {
        clearTimeout(late);
        resolve({ code, said });
      });
    });
    // A trial that fails first never comes to ask how the command ended.
    ended.catch(() => {});
    return { child, ended, said: () => said };
  }
  run(...args: string[]): Promise<Ended> {
    return this.start(...args).ended;
  }
  /** Wait for the stand-in gate to start, and give its process. */
  async gating(): Promise<number> {
    const started = path.join(this.dir, "started");
    await until("the gate to start", () => existsSync(started));
    await until("its process id", () => readFileSync(started, "utf8") !== "");
    const pid = Number(readFileSync(started, "utf8"));
    rmSync(started);
    return pid;
  }
}
interface Ended {
  readonly code: number | null;
  readonly said: string;
}
interface Run {
  readonly child: ChildProcess;
  readonly ended: Promise<Ended>;
  readonly said: () => string;
}

async function until(what: string, holds: () => boolean): Promise<void> {
  const end = Date.now() + PATIENCE;
  while (!holds()) {
    if (Date.now() > end) throw new Error(`waited too long for ${what}`);
    await sleep(20);
  }
}
function same(what: string, got: unknown, want: unknown): void {
  if (JSON.stringify(got) !== JSON.stringify(want))
    throw new Error(`${what}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
}
function refused(run: Ended, why: string): void {
  if (run.code !== 1 || !run.said.includes(why))
    throw new Error(
      `should be refused with "${why}", but ended ${run.code}:\n${run.said}`,
    );
}
function passed(run: Ended): void {
  if (run.code !== 0) throw new Error(`ended ${run.code}:\n${run.said}`);
}
function running(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const TRIALS: Readonly<Record<string, (r: Repo) => Promise<void>>> = {
  "edits made while the gate runs are left as they are": async (r) => {
    r.stage("a.txt", `${TEN}sent\n`);
    r.hold();
    const run = r.start("commit", "-m", "sent");
    await r.gating();
    r.write("a.txt", `${TEN}sent\nlater\n`);
    r.stage("b.txt", "later, staged\n");
    r.write("c.txt", "later, untracked\n");
    r.letGo();
    passed(await run.ended);
    same(
      "the commit",
      r.git("show", "--format=%s", "--name-only", "HEAD"),
      "sent\n\na.txt",
    );
    // Named by the environment here, and by nothing at all on CI's runners.
    same("its author", r.git("log", "-1", "--format=%an"), "trial");
    same("its file", r.git("show", "HEAD:a.txt"), `${TEN}sent`);
    same("the later edit", r.read("a.txt"), `${TEN}sent\nlater\n`);
    same("what is staged", r.git("diff", "--cached", "--name-only"), "b.txt");
    same("what is untracked", r.git("ls-files", "-o", "--exclude-standard"), "c.txt");
  },
  "a fix is carried back under a later edit, and staged alone": async (r) => {
    const head = r.git("rev-parse", "HEAD");
    r.stage("a.txt", `BAD\n${TEN}`);
    r.write("a.txt", `BAD\n${TEN}later\n`);
    refused(await r.run("commit", "-m", "mended"), "was refused");
    same("the branch", r.git("rev-parse", "HEAD"), head);
    r.write("a.txt", `good\n${TEN}`, r.tree);
    r.write("new.txt", "new\n", r.tree);
    refused(await r.run("commit"), "not carried back");
    passed(await r.run("carry"));
    same("the working copy", r.read("a.txt"), `good\n${TEN}later\n`);
    passed(await r.run("commit"));
    same("the message", r.git("log", "-1", "--format=%s"), "mended");
    same("the commit", r.git("show", "HEAD:a.txt"), `good\n${TEN}`.trim());
    same("its new file", r.git("show", "HEAD:new.txt"), "new");
    same("what is left", r.git("status", "--short"), "M a.txt");
  },
  "a fix that meets a later edit is staged, and the merge is named": async (r) => {
    r.stage("a.txt", `BAD\n${TEN}`);
    r.write("a.txt", `BAD later\n${TEN}`);
    refused(await r.run("commit", "-m", "mended"), "was refused");
    r.write("a.txt", `good\n${TEN}`, r.tree);
    refused(await r.run("carry"), "finish the merge");
    same("what is staged", r.git("show", ":a.txt"), `good\n${TEN}`.trim());
    const here = r.read("a.txt");
    same("both sides", [/^BAD later$/m.test(here), /^good$/m.test(here)], [true, true]);
    passed(await r.run("commit"));
  },
  "a second commit waits for the first, and a third is refused": async (r) => {
    r.stage("a.txt", `${TEN}one\n`);
    r.hold();
    const one = r.start("commit", "-m", "one");
    await r.gating();
    r.stage("b.txt", "two\n");
    const two = r.start("commit", "-m", "two");
    await until("the second to wait", () => two.said().includes("waiting"));
    r.stage("c.txt", "three\n");
    refused(await r.run("commit", "-m", "three"), "already waits");
    r.letGo();
    passed(await one.ended);
    passed(await two.ended);
    same("the commits", r.git("log", "--format=%s"), "two\none\nfirst");
    same("the second", r.git("show", "--format=", "--name-only", "HEAD"), "b.txt");
    same("what is staged", r.git("diff", "--cached", "--name-only"), "c.txt");
  },
  "a second commit stops where the first failed": async (r) => {
    r.stage("a.txt", "BAD\n");
    r.hold();
    const one = r.start("commit", "-m", "one");
    await r.gating();
    r.stage("b.txt", "two\n");
    const two = r.start("commit", "-m", "two");
    await until("the second to wait", () => two.said().includes("waiting"));
    r.letGo();
    refused(await one.ended, "was refused");
    refused(await two.ended, "did not land");
    same("the commits", r.git("log", "--format=%s"), "first");
  },
  "a push stops where the commit it waited for failed": async (r) => {
    r.stage("a.txt", `${TEN}landed\n`);
    passed(await r.run("commit", "-m", "landed"));
    await r.gating();
    r.stage("a.txt", "BAD\n");
    r.hold();
    const one = r.start("commit", "-m", "one");
    await r.gating();
    const push = r.start("push");
    await until("the push to wait", () => push.said().includes("waiting"));
    r.letGo();
    refused(await one.ended, "was refused");
    refused(await push.ended, "did not land");
    same("the remote", r.git("log", "-1", "--format=%s", "origin/main"), "first");
    same("the refused commit", r.read("a.txt", r.tree), "BAD\n");
  },
  "a branch that moved is not landed on": async (r) => {
    r.stage("a.txt", `${TEN}sent\n`);
    r.hold();
    const run = r.start("commit", "-m", "sent");
    await r.gating();
    const tree = r.git("rev-parse", "HEAD^{tree}");
    const other = r.git("commit-tree", tree, "-p", "HEAD", "-m", "other");
    r.git("update-ref", "refs/heads/main", other);
    r.letGo();
    refused(await run.ended, "update-ref");
    same("the branch", r.git("rev-parse", "HEAD"), other);
  },
  "an interrupted commit leaves no gate running, and can be made again": async (r) => {
    r.stage("a.txt", `${TEN}sent\n`);
    r.hold();
    const run = r.start("commit", "-m", "sent");
    const gate = await r.gating();
    run.child.kill("SIGTERM");
    same("its status", (await run.ended).code, 130);
    same("the gate runs on", running(gate), false);
    same("the commits", r.git("log", "--format=%s"), "first");
    r.letGo();
    passed(await r.run("commit"));
  },
  "a command killed outright is not run over": async (r) => {
    r.stage("a.txt", `${TEN}sent\n`);
    r.hold();
    const run = r.start("commit", "-m", "sent");
    const gate = await r.gating();
    run.child.kill("SIGKILL");
    // Its gate holds its output open, so its end is the process's own.
    await until("the kill", () => run.child.signalCode !== null);
    refused(await r.run("commit"), "still going");
    r.letGo();
    await until("the gate to end", () => !running(gate));
    await run.ended;
    passed(await r.run("commit"));
  },
  "a commit no gate passed is not landed": async (r) => {
    r.stage("a.txt", `${TEN}sent\n`);
    r.write(".husky/_/pre-commit", "#!/bin/sh\nexit 0\n");
    refused(await r.run("commit", "-m", "sent"), "it was not landed");
    rmSync(path.join(r.main, ".husky/_/pre-commit"));
    refused(await r.run("commit", "-m", "sent"), "no gate would run");
    same("the commits", r.git("log", "--format=%s"), "first");
  },
  "a push carries what landed, once its sweeps pass": async (r) => {
    r.stage("a.txt", `${TEN}SWEEP\n`);
    passed(await r.run("commit", "-m", "one"));
    refused(await r.run("push"), "sweeps failed");
    same("the remote", r.git("log", "-1", "--format=%s", "origin/main"), "first");
    r.stage("a.txt", `${TEN}two\n`);
    passed(await r.run("commit", "-m", "two"));
    r.write("a.txt", "SWEEP, a later edit\n");
    passed(await r.run("push"));
    same("the remote", r.git("log", "-1", "--format=%s", "origin/main"), "two");
  },
};

const failures = (
  await Promise.all(
    Object.entries(TRIALS).map(async ([name, trial]) => {
      const repo = new Repo();
      try {
        await trial(repo);
        return [];
      } catch (e) {
        return [`✗ beside: ${name}\n  ${(e as Error).message}`];
      } finally {
        // A trial that failed may have left its gate waiting.
        rmSync(path.join(repo.dir, "hold"), { force: true });
        rmSync(repo.dir, {
          recursive: true,
          force: true,
          maxRetries: 5,
          retryDelay: 200,
        });
      }
    }),
  )
).flat();
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(
  `✓ beside: ${Object.keys(TRIALS).length} trials of a commit made in a worktree.`,
);
