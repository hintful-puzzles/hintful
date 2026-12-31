#!/usr/bin/env node
/**
 * Which tests does a commit run, and which does the push that carries it?
 *
 * Prints the plan `scripts/gate.sh` runs, one line per fact:
 *
 *     ALL                    run every test file, every game's cases
 *     NOTHING                (a push only) the commits already ran all of it
 *
 * or any number of
 *
 *     scope <id>,<id>,…      the games whose cross-game cases run, and `fixtures`
 *                            for the fixtures'; `-` for none
 *     whole <test file>      run this file with every game's cases
 *     narrow <test file>     run this file with only the `scope` games' cases
 *     keep <test file>       (a commit only) a file above that runs whatever it
 *                            costs (`test-cost.ts`'s `fitPlan`)
 *
 * where `narrow` lines appear only beside a `scope` line. **`ALL` is every
 * unknown answer**; a list is produced only when every changed path is one this
 * script can reason about.
 *
 * ## Two plans: a commit's, and a push's
 *
 * **A push's plan is what its commits can have broken.** `--since <rev>` reads
 * the paths changed between `<rev>` and `HEAD`, selects every test file that
 * reaches one, and narrows the cross-game cases to the games that reach one
 * (`reach.ts`'s `commitPlan`, which says when that is sound).
 *
 * **A commit's plan is the part of that which is its own.** With no flag the
 * paths are the staged ones, and per-game work runs for the games the commit
 * stages and for no other: the `<id>: …` cases of the cross-game guards
 * (`build-pipeline`, "A commit runs the per-game work of the games it
 * stages"). A game is staged by its description and by any commit to the code
 * it is made of, since it has no other. One kind of file still runs `whole` in
 * a commit: a test file that is itself staged, since it is what the author
 * just wrote. Every test in a
 * selected file that is not titled for a game runs too, which is where a scan
 * of the engine's own text reports.
 *
 * A push prints `NOTHING` when its commits' own plans left none of it out, so a
 * session that touched only games pushes without a second run.
 *
 * ## Which files: a union of two channels
 *
 * `vitest --changed` walks the **static import graph**, and this repo's
 * cross-game guards do not reach their subjects through imports. They read game
 * source as *text* through `import.meta.glob(..., "?raw")`, because `AGENTS.md`
 * requires a guard to find its population by reading what a game **is** rather
 * than from a manifest. A file read as text forms no import edge, so the graph
 * cannot see the coupling. Measured 2026-09-09 (`measure-test-impact-selection`):
 * on a change to a `help/` page, `vitest related` selected **nothing at all**,
 * against three guards that exist to check those files.
 *
 * So a file is selected when either channel reaches a changed path:
 *
 *   1. the import graph, via `vitest list --changed --filesOnly`;
 *   2. `reach.ts`'s walk, which follows imports and reads the globs of every
 *      module it visits. That second half matters: a guard reading source
 *      through a helper (`engine/testing/engine-source.ts`) reaches what the
 *      helper's globs reach, which a scan of the test file alone cannot see.
 *
 * ## A change to comments alone
 *
 * A source file outside the game directories whose code tokens are the same
 * before and after (`sameCode`) has changed nothing a module importing it can
 * observe. It selects only the tests that read it as text. The graph cannot say
 * which path selected a file, so it is consulted only when some path changed
 * in more than its comments. A test file is never read this way: a comment in
 * one can be an instruction to the runner.
 *
 * ## Fail closed
 *
 * A push's plan is `ALL` when any changed path lies outside the directories
 * below (a config file, `package.json`, a template, a script: anything whose
 * blast radius this script does not model), when the union comes out empty, or
 * when anything at all goes wrong. A commit with such a path runs every test
 * file outside the game directories, and the push runs the rest. A wrong `ALL`
 * costs minutes. A wrong list costs a guard.
 *
 * **The hooks use this; CI never does.** `.github/workflows/gate.yml` runs the
 * whole suite on every push to `main`, which is the backstop under both plans.
 *
 * `lint/no-fs-in-tests.grit` and `lint/literal-glob.grit` keep the channels
 * honest: they refuse a test a read channel neither can see. `--verify` holds
 * the walk and both plans to known positives on the real tree.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { compiledPath, GENERATED } from "../../src/describe/sources.ts";
import { FIXTURES } from "../../src/engine/testing/game-scope.ts";
import {
  allTestFiles,
  commitPlan,
  gameIds,
  gameOf,
  ROOT,
  reach,
  readsAsText,
  snapshotOf,
  testReads,
} from "./reach.ts";

/** Directories whose blast radius this script models. Anything else → ALL. */
const SELECTABLE = ["src/", "vite-plugins/", "help/"];

/** The `scope` of a plan that runs no game's cases. Not a game id: an id is a
 * directory name, and `src/engine/testing/game-scope.ts` reads this back. */
const NO_GAME = "-";

/** What a fixture's case can depend on, outside the games: code, and what is
 * compiled to it. A picture, a page or a stored snapshot is none. */
const CODE = /\.(?:[mc]?[jt]s|ya?ml|json)$/;

/** The `scope` line of a plan: `ids`, and the fixtures where the change
 * reaches code outside the games. */
function scopeLine(ids: Iterable<string>, change: Change): string {
  const code = change.paths.some(
    (p) => gameOf(p) === null && CODE.test(p) && !change.prose.has(p),
  );
  const listed = [...[...ids].sort(), ...(code ? [FIXTURES] : [])];
  return `scope ${listed.join(",") || NO_GAME}`;
}

/** Where the `Game` interface is declared, and the list of its optional
 * members that is read off it. */
const CONTRACT = "src/engine/contract/game.ts";
/** Where every game registers, and every guard that sweeps them looks. */
const REGISTRY = "src/engine/midend/registry.ts";
const MEMBER_LIST = {
  file: "src/engine/testing/enrollment.ts",
  name: "OPTIONAL_GAME_MEMBERS",
};

/** The paths a plan is made for. */
interface Change {
  /** Every changed path, repo-relative. */
  paths: readonly string[];
  /** Those among them that changed in comments and spacing only. */
  prose: ReadonlySet<string>;
}

function git(args: string[]): string {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** A file's text at a git object name, or `null` where it has none. */
function show(spec: string): string | null {
  try {
    return git(["show", spec]);
  } catch {
    return null;
  }
}

/** Every token of `text` that is code: the parser's own leaves, so a `/*`
 * inside a regular expression or a template is not taken for a comment. */
function codeTokens(text: string): string[] {
  const source = ts.createSourceFile("a.ts", text, ts.ScriptTarget.Latest, false);
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJSDoc(node)) return;
    const children = node.getChildren(source);
    if (children.length === 0) out.push(`${node.kind} ${node.getText(source)}`);
    else children.forEach(visit);
  };
  visit(source);
  return out;
}

/** Whether two versions of a TypeScript file differ in nothing but comments
 * and spacing. */
function sameCode(before: string, after: string): boolean {
  const a = codeTokens(before);
  const b = codeTokens(after);
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/** `paths` and each description's compiled module. The module is generated
 * and never in a diff or the index, and the code reaches the description only
 * through it: a description is its module. */
function withCompiled(paths: readonly string[]): string[] {
  return [
    ...paths,
    ...paths
      .filter((p) => p.startsWith("src/") && p.endsWith(".description.yaml"))
      .map(compiledPath)
      .filter((p) => existsSync(path.join(ROOT, p))),
  ];
}

/**
 * The change a plan is made for: the staged one, or with `since` everything
 * between that commit and `HEAD`. A deleted file is listed by its path and a
 * moved one by both.
 */
function changeOf(since: string | null): Change {
  const range = since === null ? ["--cached"] : [since, "HEAD"];
  const listed = git(["diff", "--name-only", "--no-renames", ...range])
    .split("\n")
    .filter(Boolean);
  return changeBetween(
    withCompiled(listed),
    (p) => show(`${since ?? "HEAD"}:${p}`),
    (p) => show(since === null ? `:${p}` : `HEAD:${p}`),
  );
}

/** The change to `paths`, telling by each one's two versions which changed in
 * comments and spacing alone. */
function changeBetween(
  paths: readonly string[],
  was: (p: string) => string | null,
  is: (p: string) => string | null,
): Change {
  const prose = new Set(
    paths.filter((p) => {
      if (!p.endsWith(".ts") || p.endsWith(".test.ts") || gameOf(p) !== null)
        return false;
      const before = was(p);
      const after = is(p);
      return before !== null && after !== null && sameCode(before, after);
    }),
  );
  return { paths, prose };
}

/** The import-graph channel. Vitest reads git itself: with no `since` it sees
 * staged and unstaged alike, a superset of the commit, which is the safe
 * direction. */
function graphSelected(since: string | null): Set<string> {
  const out = execFileSync(
    "npx",
    [
      "vitest",
      "list",
      since === null ? "--changed" : `--changed=${since}`,
      "--filesOnly",
      "--passWithNoTests",
    ],
    { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  // Each line names its vitest project first, `[main] src/…`, and a spread
  // file once per share.
  return new Set(
    out
      .split("\n")
      .map((l) => l.trim().replace(/^\[[^\]]*\] /, ""))
      .filter((l) => l.endsWith(".test.ts"))
      .map((l) => path.relative(ROOT, path.resolve(ROOT, l))),
  );
}

type Graph = () => Set<string>;
const NO_GRAPH: Graph = () => new Set();

/** Every test file either channel selects for `change`, sorted. */
function selected(change: Change, graph: Graph): string[] {
  const code = change.paths.filter((p) => !change.prose.has(p));
  const byReach = allTestFiles().filter((test) => {
    const walk = reach(test);
    return (
      code.some((p) => testReads(test, walk, p)) ||
      [...change.prose].some((p) => readsAsText(walk, p))
    );
  });
  return [...new Set([...(code.length > 0 ? graph() : []), ...byReach])].sort();
}

/**
 * The test files outside the game directories that read a changed path as
 * text themselves, without going through a game, and every changed test file
 * among them.
 */
function ownTextReaders(paths: readonly string[]): Set<string> {
  const outside = paths.filter((p) => gameOf(p) === null);
  return new Set(
    allTestFiles().filter((test) => {
      if (outside.includes(test)) return true;
      const own = reach(test, { cutAtGames: true });
      return outside.some((p) => readsAsText(own, p));
    }),
  );
}

/** A push's plan, before asking whether the commits already ran it. */
function wholePlan(change: Change, graph: Graph): string[] {
  if (change.paths.length === 0) return ["ALL"];
  // A path this script does not model — a config file, a template, a script,
  // a license. Its blast radius is unknown, so the answer is everything.
  if (!change.paths.every((p) => SELECTABLE.some((s) => p.startsWith(s))))
    return ["ALL"];

  const files = selected(change, graph);
  // Empty means the two channels agree that nothing depends on the change.
  // That is possible, but it is also what a broken selector looks like.
  if (files.length === 0) return ["ALL"];

  const cases = commitPlan(change.paths.filter((p) => !change.prose.has(p)));
  if (cases === null) return files.map((f) => `whole ${f}`);
  const textReaders = ownTextReaders([...change.prose]);
  return [
    scopeLine(cases.scope, change),
    ...files.map(
      (f) => `${cases.whole.has(f) || textReaders.has(f) ? "whole" : "narrow"} ${f}`,
    ),
  ];
}

/** Whether `file` imports the list of `Game`'s optional members by name. */
function readsMemberList(file: string): boolean {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  if (!text.includes(MEMBER_LIST.name)) return false;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  return source.statements.some((s) => {
    if (!ts.isImportDeclaration(s) || !ts.isStringLiteral(s.moduleSpecifier))
      return false;
    const from = path.join(path.dirname(file), s.moduleSpecifier.text);
    const names = s.importClause?.namedBindings;
    return (
      from === MEMBER_LIST.file &&
      names !== undefined &&
      ts.isNamedImports(names) &&
      names.elements.some((e) => (e.propertyName ?? e.name).text === MEMBER_LIST.name)
    );
  });
}

/** The files of a commit's plan that run whatever they cost. A test that holds
 * `Game`'s whole list of members to something fails on any new one, and the
 * ceiling once left such a test to CI on the commit that added a member. */
function keptWhateverTheCost(change: Change, files: readonly string[]): string[] {
  if (!change.paths.includes(CONTRACT) || change.prose.has(CONTRACT)) return [];
  return files.filter(readsMemberList);
}

/** A commit's plan: the header says what it leaves to the push. */
function commitLines(change: Change, graph: Graph): string[] {
  if (change.paths.length === 0) return ["ALL"];
  const staged = new Set(change.paths.map(gameOf).filter((id) => id !== null));
  const cases = commitPlan(change.paths.filter((p) => !change.prose.has(p)));
  const modeled = change.paths.every((p) => SELECTABLE.some((s) => p.startsWith(s)));
  // No game reaches the change (a help page, a stylesheet), so no game's
  // boards are at stake and there is nothing to leave to the push.
  if (modeled && cases === null) return wholePlan(change, graph);
  // A game has no file of its own that an engine or compiler change stages:
  // the change is the game's code, so its cases are this commit's.
  const mine = new Set([...staged, ...(cases?.scope ?? [])]);
  let files = modeled ? selected(change, graph) : [];
  // Nothing selected, or a path with an unknown blast radius: every file, with
  // the per-game cases left to the push.
  if (files.length === 0) files = allTestFiles();
  // A staged test file is what the author just wrote, and runs whole. A guard
  // that reads a staged path as text does not: the narration sweep reads
  // `game.ts` through a helper, and its walk of every game is the push's.
  return [
    scopeLine(mine, change),
    ...files.map((f) => `${change.paths.includes(f) ? "whole" : "narrow"} ${f}`),
    ...keptWhateverTheCost(change, files).map((f) => `keep ${f}`),
  ];
}

/** A plan's lines, read back. */
function facts(lines: readonly string[]) {
  const of = (kind: string) =>
    lines.filter((l) => l.startsWith(`${kind} `)).map((l) => l.slice(kind.length + 1));
  return {
    lines,
    scope: (of("scope")[0] ?? "")
      .split(",")
      .filter((id) => id !== "" && id !== NO_GAME),
    whole: of("whole"),
    narrow: of("narrow"),
    keep: of("keep"),
  };
}

/**
 * Whether a commit's plan left out any of a push's: a file it did not run, a
 * file it narrowed that the push runs whole, or a game whose cases it skipped.
 */
function leavesOut(commit: readonly string[], push: readonly string[]): boolean {
  if (push.includes("ALL")) return true;
  if (commit.includes("ALL")) return false;
  const ran = facts(commit);
  const owed = facts(push);
  const ranFiles = new Set([...ran.whole, ...ran.narrow]);
  return (
    owed.whole.some((f) => !ran.whole.includes(f)) ||
    owed.narrow.some((f) => !ranFiles.has(f)) ||
    (owed.narrow.length > 0 && owed.scope.some((id) => !ran.scope.includes(id)))
  );
}

/** A push's plan: what its commits left out, or `NOTHING`. */
function pushLines(change: Change, graph: Graph): string[] {
  const push = wholePlan(change, graph);
  return leavesOut(commitLines(change, graph), push) ? push : ["NOTHING"];
}

/**
 * The part of a push's plan that a push runs unasked: the guards outside the
 * game directories that hold a snapshot. A snapshot records what every game
 * is, so an engine change moves it in games no commit staged, and it costs
 * seconds where the rest of the plan costs minutes.
 */
function snapshotGuards(lines: readonly string[]): string[] {
  const all = lines.includes("ALL")
    ? allTestFiles().map((f) => `whole ${f}`)
    : lines.filter((l) => !l.startsWith("scope "));
  const kept = all.filter((l) => {
    const file = l.slice(l.indexOf(" ") + 1);
    return existsSync(path.join(ROOT, snapshotOf(file)));
  });
  if (kept.length === 0) return ["NOTHING"];
  return [...lines.filter((l) => l.startsWith("scope ")), ...kept];
}

/** The paths that are one game's, tracked or not: its directory, its
 * description and help page among them, and its icons. */
function gamePaths(id: string): string[] {
  return withCompiled(
    git([
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      `src/games/${id}/`,
      `src/assets/icons/${id}-*`,
    ])
      .split("\n")
      .filter(Boolean),
  );
}

/**
 * The test files that hold one game's verdict, for `scripts/game.ts`: every
 * file that reaches a path of the game.
 *
 * Every file here is run with the scope set to the game, a file that reads the
 * game's help page itself included: a push runs such a file whole because the
 * change might have broken another game's case, and a verdict on one game asks
 * only for its own.
 */
export function gameTestFiles(id: string): string[] {
  const change: Change = { paths: gamePaths(id), prose: new Set() };
  return selected(change, NO_GRAPH);
}

/**
 * The games whose hint walks the working tree could have changed since
 * `since`, for `scripts/hint-sweeps.ts`: those whose code reaches a changed
 * path, or `null` for every game, where `sweeps` read a changed path that no
 * game does (the midend, a sweep's own helper).
 *
 * A module a sweep and some games both read narrows to those games, which a
 * push's plan does not do: a hint is its game's code, and CI walks the rest.
 */
export function gamesToSweep(
  since: string,
  sweeps: readonly string[],
): string[] | null {
  return sweepScope(workingChange(since), sweeps);
}

function sweepScope(change: Change, sweeps: readonly string[]): string[] | null {
  const code = change.paths.filter((p) => !change.prose.has(p));
  const scope = new Set<string>();
  for (const p of code) {
    const reached = commitPlan([p])?.scope ?? [];
    for (const id of reached) scope.add(id);
    if (
      reached.length === 0 &&
      sweeps.some((test) => testReads(test, reach(test, { cutAtGames: true }), p))
    )
      return null;
  }
  return [...scope].sort();
}

/** Everything the working tree changed since `since`, committed or not. */
function workingChange(since: string): Change {
  const listed = [
    ...git(["diff", "--name-only", "--no-renames", since]).split("\n"),
    ...git(["ls-files", "--others", "--exclude-standard"]).split("\n"),
  ].filter(Boolean);
  const onDisk = (p: string): string | null =>
    existsSync(path.join(ROOT, p)) ? readFileSync(path.join(ROOT, p), "utf8") : null;
  return changeBetween(withCompiled(listed), (p) => show(`${since}:${p}`), onDisk);
}

/**
 * Known positives on the real tree, each one a way this script has been, or
 * could be, blind: a walk that finds nothing reports a narrow plan and looks
 * like health. Exit 1 naming each that fails.
 */
function verify(): void {
  const problems: string[] = [];
  const changed = (paths: string[], prose: string[] = []): Change => ({
    paths,
    prose: new Set(prose),
  });
  const probe: Probe = {
    expect: (ok, what) => {
      if (!ok) problems.push(what);
    },
    changed,
    push: (paths, prose = []) => facts(wholePlan(changed(paths, prose), NO_GRAPH)),
    commit: (paths) => facts(commitLines(changed(paths), NO_GRAPH)),
    owed: (paths) => pushLines(changed(paths), NO_GRAPH),
    games: gameIds(),
    keen: withCompiled(["src/games/keen/keen.description.yaml"]),
  };
  verifyPushes(probe);
  verifyCommits(probe);
  verifyBornBoards(probe);
  verifyUnknownReach(probe);
  verifyVerdictAndProse(probe);
  verifySweeps(probe);

  if (problems.length > 0) {
    console.error("✗ select-tests.ts missed a known coupling, or stopped narrowing:");
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log("✓ select-tests.ts sees every known coupling, and still narrows.");
}

/** The plans a known positive asks for, and where a failed one is told. */
interface Probe {
  expect: (ok: boolean, what: string) => void;
  changed: (paths: string[], prose?: string[]) => Change;
  /** A push's whole plan for the paths, and the prose-only ones among them. */
  push: (paths: string[], prose?: string[]) => Facts;
  commit: (paths: string[]) => Facts;
  /** What a push owes after a commit of the paths. */
  owed: (paths: string[]) => string[];
  games: string[];
  /** Keen's description and its compiled modules. */
  keen: string[];
}

type Facts = ReturnType<typeof facts>;

/** What an engine module's push reaches, and the saving: what it does not. */
function verifyEnginePush(
  expect: Probe["expect"],
  engine: ReturnType<Probe["push"]>,
): void {
  // A glob in a helper must be read. Below the families, whose text every guard reads:
  expect(
    engine.whole.includes("src/guards/hint-em-dash.test.ts"),
    "engine-source.ts's glob puts hint-em-dash in whole for an engine module",
  );
  expect(
    engine.scope.includes("salad") && !engine.scope.includes("untangle"),
    "hint-plan.ts reaches Salad and not Untangle",
  );
  // The other direction: the saving itself. A broad glob added to a helper
  // every hint guard imports (`hint-games.ts`, `enrollment.ts`) would make
  // them all whole on every engine push, and nothing would go red, only slow.
  // `engine-source.ts` and `test-source.ts` exist so that it does not.
  for (const guard of ["hint-resume", "hint-quality", "mark-all"]) {
    expect(
      engine.narrow.includes(`src/guards/${guard}.test.ts`),
      `${guard} narrows on an engine module only some games reach`,
    );
  }
}

/** A push's plan narrows to the games it reaches, and reads the globs it
 * must. */
function verifyPushes({ expect, push, keen }: Probe): void {
  const game = push(keen);
  expect(
    game.scope.join() === "keen" && game.whole.length === 0,
    "a Keen-only push narrows every file to Keen",
  );
  // The registry and the app's catalog are both indexes of the games, and a
  // walk that took one as everything ran each.
  expect(
    game.narrow.includes("src/engine/contract/sections.test.ts") &&
      !game.narrow.includes("src/components/puzzle-switcher.test.ts"),
    "a Keen-only push selects the registry's readers and not the catalog's",
  );
  expect(
    game.narrow.includes("src/guards/hint-resume.test.ts"),
    "a Keen-only push selects hint-resume through the registry",
  );
  // A born game's directory holds no code: its verdict reached the registry
  // only through the compiled module, and walked 19 files without it.
  expect(
    gameTestFiles("keen").includes("src/guards/capability-surface.test.ts"),
    "a born game's verdict reaches the registry's readers",
  );

  const midend = push(["src/engine/midend/midend.ts"]);
  expect(
    midend.whole.includes("src/guards/hint-resume.test.ts"),
    "the midend is read by every guard itself, so hint-resume runs whole",
  );

  const registry = push([REGISTRY]);
  expect(
    registry.whole.includes("src/guards/hint-resume.test.ts"),
    "the registry is read by every guard itself, so hint-resume runs whole",
  );

  verifyEnginePush(expect, push(["src/engine/hint/hint-plan.ts"]));
  const test = push(["src/guards/hint-quality.test.ts"]);
  expect(
    test.whole.includes("src/guards/hint-quality.test.ts") &&
      test.whole.includes("src/guards/hint-enrollment.test.ts"),
    "a changed test runs whole, and so does test-source.ts's reader",
  );

  const snap = push(["src/guards/__snapshots__/capability-surface.test.ts.snap"]);
  expect(
    snap.lines.includes("whole src/guards/capability-surface.test.ts"),
    "a changed snapshot selects its own test",
  );

  const help = push(keen);
  expect(
    help.scope.join() === "keen" &&
      help.lines.includes("narrow src/guards/help-coverage.test.ts"),
    "a description selects help-coverage through its glob, narrowed to its game",
  );
}

/** A commit's plan: the same files, and no game's boards but its own; and what
 * the push that carries it owes. */
function verifyCommits({ expect, changed, commit, owed }: Probe): void {
  // The commit's plan: the same files, and no game's boards but its own.
  // `enrollment.ts` reads `game.ts` as text, and the narration sweep imports
  // it: a reader of the text that also walks boards keeps them for the push.
  const contract = commit(["src/engine/contract/game.ts"]);
  expect(
    contract.narrow.includes("src/guards/hint-quality.test.ts") &&
      contract.narrow.includes("src/guards/hint-em-dash.test.ts") &&
      contract.whole.length === 0,
    "a commit to game.ts runs hint-quality and the em-dash scan with no game's cases",
  );
  expect(
    owed(["src/engine/contract/game.ts"]).includes(
      "whole src/guards/hint-quality.test.ts",
    ),
    "the push that carries a game.ts commit runs hint-quality whole",
  );
  expect(
    ["capability-surface", "help-coverage"].every((g) =>
      contract.keep.includes(`src/guards/${g}.test.ts`),
    ) &&
      contract.keep.every((f) => contract.narrow.includes(f)) &&
      !contract.keep.includes("src/guards/hint-quality.test.ts"),
    "a commit to game.ts keeps the guards that import its list of members, and no sweep",
  );
  const contractProse = facts(
    commitLines(
      changed(["src/engine/contract/game.ts"], ["src/engine/contract/game.ts"]),
      NO_GRAPH,
    ),
  );
  expect(
    contractProse.keep.length === 0 &&
      commit(["src/engine/midend/midend.ts"]).keep.length === 0,
    "a comment in game.ts, or a commit to the midend, keeps nothing",
  );
  const ownRegistry = commit(["src/engine/midend/registry.ts"]);
  expect(
    ownRegistry.narrow.includes("src/guards/hint-resume.test.ts"),
    "a commit to the registry, which every game imports, runs hint-resume",
  );
  expect(
    owed(["src/engine/midend/registry.ts"]).includes(
      "whole src/guards/hint-resume.test.ts",
    ),
    "the push that carries a registry commit runs hint-resume whole",
  );
  const snapshots = facts(snapshotGuards(owed(["src/engine/midend/registry.ts"])));
  const snapshotFiles = [...snapshots.whole, ...snapshots.narrow];
  expect(
    snapshotFiles.includes("src/guards/params-stability.test.ts") &&
      snapshotFiles.includes("src/guards/capability-surface.test.ts") &&
      !snapshotFiles.includes("src/guards/hint-resume.test.ts") &&
      (snapshots.narrow.length === 0 || snapshots.scope.includes("keen")),
    "a push of a registry commit runs the snapshot guards over every game it reaches, and no sweep",
  );
}

/** A commit to an engine board or to the compiler runs the cases of the games
 * it builds. */
function verifyBornBoards({ expect, commit, push, games }: Probe): void {
  // A guard reads the games through the index the compiler writes, which is
  // reading them through the games, not reading the compiler itself.
  expect(
    push(["src/describe/compile-fill.ts"]).narrow.includes(
      "src/guards/capability-surface.test.ts",
    ),
    "a push to the compiler narrows capability-surface to the games it builds",
  );
  // A game is the engine's code and the compiler's output, so a commit to
  // either is a commit to it: the capability surface moved on CI after such
  // commits, which ran no game's cases. Each is built on one engine board, the
  // one its generated module names; the compiler writes them all.
  const builtOn = (board: string) =>
    games.filter((id) =>
      readFileSync(
        path.join(ROOT, GENERATED, "games", id, `${id}.game.ts`),
        "utf8",
      ).includes(`/${board.slice("src/".length)}"`),
    );
  const boards = ["src/engine/fill/game.ts", "src/engine/position/game.ts"].map(
    (board) => [board, builtOn(board)] as const,
  );
  expect(
    games.every((id) => boards.filter(([, ids]) => ids.includes(id)).length === 1),
    "every game is built on one of the engine's boards",
  );
  for (const [file, ids] of [
    ...boards,
    ["src/describe/compile-fill.ts", games] as const,
    ["src/describe/fill/derive.ts", games] as const,
  ]) {
    const plan = commit([file]);
    expect(
      ids.length > 0 &&
        games.every((id) => plan.scope.includes(id) === ids.includes(id)) &&
        plan.narrow.includes("src/guards/capability-surface.test.ts"),
      `a commit to ${file} runs the cases of every game it builds, and no other game's`,
    );
  }
}

/** A staged test runs whole, a path of unknown reach runs everything, and a
 * game's own paths leave the push nothing to repeat. */
function verifyUnknownReach({ expect, commit, owed, keen }: Probe): void {
  expect(
    commit(["src/guards/hint-quality.test.ts"]).whole.includes(
      "src/guards/hint-quality.test.ts",
    ),
    "a commit runs a staged test file whole",
  );
  const config = commit(["vitest.config.ts"]);
  expect(
    config.scope.join() === FIXTURES &&
      config.narrow.includes("src/engine/midend/midend.test.ts"),
    "a commit to a path with an unknown blast radius runs every file, and no game's cases",
  );
  expect(
    owed(["vitest.config.ts"]).join() === "ALL",
    "the push that carries such a commit runs everything",
  );
  for (const paths of [["src/games/keen/keen.cases.yaml"], keen]) {
    expect(
      owed(paths).join() === "NOTHING",
      `a push of ${paths.join()} alone repeats nothing its commit ran`,
    );
  }
}

/** What the hint sweeps walk for a change, and that a run about a game leaves
 * the fixtures out. */
function verifySweeps({ expect, changed, commit, keen }: Probe): void {
  const walks = (paths: string[]) =>
    sweepScope(changed(paths), ["src/guards/hint-quality.test.ts"]);
  expect(walks(keen)?.join() === "keen", "a Keen change sweeps Keen's hints alone");
  const planner = walks(["src/engine/position/planners/finishes.ts"]);
  expect(
    planner?.includes("pegs") === true && !planner.includes("loopy"),
    "a planner sweeps the position games and no fill game",
  );
  const shared = walks(["src/engine/solve/hint-frontier.ts"]);
  expect(
    shared?.includes("loopy") === true && !shared.includes("pegs"),
    "a module a sweep reads too narrows to the games that read it",
  );
  expect(
    walks(["src/engine/midend/midend.ts"]) === null &&
      walks(["src/engine/testing/hint-binding.ts"]) === null,
    "the midend and a sweep's own helper sweep every game",
  );
  expect(walks(["docs/hints.md"])?.length === 0, "a guide sweeps nothing");
  expect(
    !commit(keen).scope.includes(FIXTURES) &&
      commit(["src/engine/fill/game.ts"]).scope.includes(FIXTURES),
    "a game's commit skips the fixtures' cases, and an engine commit runs them",
  );
}

/** One game's verdict, and a change to comments alone. */
function verifyVerdictAndProse({ expect, push }: Probe): void {
  // One game's verdict: its cases, and the guards that reach it through the
  // registry or read its help page and icons.
  const verdict = gameTestFiles("keen");
  expect(
    [
      "src/guards/born-game-cases.test.ts",
      "src/guards/hint-resume.test.ts",
      "src/guards/help-coverage.test.ts",
      "src/asset-integrity.test.ts",
    ].every((f) => verdict.includes(f)),
    "Keen's verdict runs its cases, the registry's guards and its help page's",
  );

  // Comments alone: the parser's tokens, and the readers of the text.
  expect(
    sameCode("const a = 1; // one\n", "/** One. */\nconst a =\n  1;\n") &&
      !sameCode("const a = /\\/\\*/;\n", "const a = /\\/\\* /;\n") &&
      !sameCode("const a = `/* b */`;\n", "const a = `/* c */`;\n"),
    "sameCode passes a changed comment and refuses a changed regex or template",
  );
  const prose = push([REGISTRY], [REGISTRY]);
  expect(
    prose.lines.join() !== "ALL" &&
      !prose.lines.some((l) => l.endsWith(" src/guards/hint-resume.test.ts")),
    "a comment changed in the registry does not select hint-resume",
  );
  const proseEngine = push(
    ["src/engine/hint/hint-plan.ts"],
    ["src/engine/hint/hint-plan.ts"],
  );
  expect(
    proseEngine.whole.includes("src/guards/hint-em-dash.test.ts") &&
      !proseEngine.lines.some((l) => l.endsWith(" src/guards/hint-resume.test.ts")),
    "a comment changed in an engine module selects the guard that reads its text, and no walk",
  );
}

if (process.argv[1] === import.meta.filename) {
  if (process.argv.includes("--verify")) {
    verify();
  } else {
    const flag = process.argv.indexOf("--since");
    const since = flag === -1 ? null : (process.argv[flag + 1] ?? null);
    let lines: string[];
    try {
      if (flag !== -1 && since === null) throw new Error("--since needs a commit");
      let seen: Set<string> | null = null;
      const graph: Graph = () => {
        seen ??= graphSelected(since);
        return seen;
      };
      const change = changeOf(since);
      // `--owed`: a commit left files to the push past its cost ceiling
      // (`test-cost.ts`), so the push runs its whole plan.
      lines =
        since === null
          ? commitLines(change, graph)
          : process.argv.includes("--owed")
            ? wholePlan(change, graph)
            : pushLines(change, graph);
      // `--snapshots`: a push not asked to run its tests runs these alone.
      if (since !== null && process.argv.includes("--snapshots"))
        lines = lines.includes("NOTHING") ? lines : snapshotGuards(lines);
    } catch {
      // Any failure at all — vitest missing, git unavailable, a parse error —
      // resolves to the safe answer rather than to a smaller test run.
      lines = ["ALL"];
    }
    process.stdout.write(`${lines.join("\n")}\n`);
  }
}
