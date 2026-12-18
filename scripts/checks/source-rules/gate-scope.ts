/*
 * **The gate's per-commit scopings, and the claims each one rests on.** Every
 * scoping here narrows what a *commit* costs and never what protects the
 * branch, and each rests on something that could quietly stop being true. That
 * is the shape of the failure this repo punishes hardest — a dropped check that
 * reports success — so the claims are asserted rather than trusted, and they are
 * asserted where they can fail: here, in the gate's fast prefix.
 *
 * **The documentation-only fast path** rests on one claim: **no path the
 * shortcut's pattern in `scripts/gate.sh` matches is read by a test or by the
 * production build.** If that stops being true, a commit touching those paths
 * would skip `vitest run` and `vite build` while genuinely affecting them.
 *
 * **A hook's narrowing to the games a change reaches** (`GATE_GAME_SCOPE`,
 * read only beside `GATE_PRECOMMIT`, `engine/testing/game-scope.ts`) rests on
 * a different one: **CI is the backstop.** The two local hooks set
 * `GATE_PRECOMMIT` and CI does not, so work skipped locally still runs in CI
 * on every push. Set it in both and the skipped cases run *nowhere* while
 * both runs report green, which is why a rule below reads the files rather
 * than taking the arrangement on trust.
 *
 * **A commit's per-game work, limited to the games it stages**, rests on a
 * third: **the push runs the rest.** `.husky/pre-push` hands the gate the
 * commit the remote has, and a rule below holds it to that.
 *
 * ON THE INSTRUMENT. This reads each file's syntax tree for the **shape of a
 * read** — an `import.meta.glob`, a `read*` call or `new URL` whose literal
 * path argument, or an import whose specifier, names one of the skipped
 * roots — not for the roots' names anywhere in the file. A path assembled at
 * run time from parts is outside what it sees. A plain mention is what most of
 * these files do: dozens cite `docs/*.md` and `AGENTS.md` in prose, and a
 * name-keyed scan would convict all of them. (Keying on a name is this repo's
 * most repeated instrument failure; see docs/method.md, "A scan that keys on a
 * name".)
 *
 * The scan covers everything the skipped steps load. `vite build` reads through
 * `vite.config.ts` and `vite-plugins/` — `extra-pages-build.ts` globs `help/**`,
 * which is exactly why `help/` is NOT on the skip list. `vitest run` loads
 * `vitest.config.ts` before any test, and the TypeScript under `scripts/` is
 * the selector the shortcut also skips and the test files the on-demand config
 * runs. The `.mjs` checks there are the fast prefix, which the shortcut does
 * not skip, and several read `docs/` on purpose.
 */
import ts from "typescript";
import { importsOf, nodesOf, parsed } from "../../../src/engine/testing/syntax.ts";
import { listedFiles } from "../listed-files.mjs";
import { type Reading, read, srcFiles } from "./tree.ts";

/** Whether a call reads a path: `import.meta.glob`, `new URL`, or any
 * function whose name starts `read` (`readFileSync`, `fs.readdir`…), taken
 * as a superset and judged by its literal path. */
function isReadCall(n: ts.Node): n is ts.CallExpression | ts.NewExpression {
  if (ts.isNewExpression(n))
    return ts.isIdentifier(n.expression) && n.expression.text === "URL";
  if (!ts.isCallExpression(n)) return false;
  const e = n.expression;
  if (ts.isPropertyAccessExpression(e) && ts.isMetaProperty(e.expression))
    return e.name.text === "glob";
  const name = ts.isIdentifier(e)
    ? e.text
    : ts.isPropertyAccessExpression(e)
      ? e.name.text
      : "";
  return /^read[A-Z]/.test(name);
}

/** A read call's literal path argument: one string, or an array of them. */
function literalPaths(arg?: ts.Expression): string[] {
  if (arg === undefined) return [];
  if (ts.isStringLiteralLike(arg)) return [arg.text];
  if (ts.isArrayLiteralExpression(arg))
    return arg.elements.filter(ts.isStringLiteralLike).map((e) => e.text);
  return [];
}

/** The read calls in `text`, by the syntax tree: a comment is no call. */
const readCalls = (text: string, path: string) =>
  [...nodesOf(parsed(path, text))].filter(isReadCall);

/** Every path `text` reads: a read call's literal path, or an import's
 * specifier, static or dynamic (with `?raw` it reads any file). */
function pathsRead(text: string, path: string): string[] {
  return [
    ...readCalls(text, path).flatMap((c) => literalPaths(c.arguments?.[0])),
    ...importsOf(parsed(path, text)).map((e) => e.spec),
  ];
}

/** Every source and test module, plus the build side. */
function loadedFiles(): string[] {
  return [
    ...srcFiles(),
    ...listedFiles([
      "vite-plugins/*.ts",
      "vite.config.ts",
      "vitest.config.ts",
      "scripts/*.ts",
      "scripts/*.mts",
    ]),
  ];
}

/**
 * The pattern `scripts/gate.sh` tests the staged paths against. The roots are
 * read out of it, so the shortcut and this rule cannot name two sets.
 */
const SHORTCUT_PATTERN = /grep -qvE '\^\(([^']+)\)'/g;

/** The roots `scripts/gate.sh` skips the heavy branches for. */
function skippedRoots(gate: string): string[] {
  const patterns = [...gate.matchAll(SHORTCUT_PATTERN)].map((m) => m[1]);
  // One pattern, or these are the roots of some other grep.
  if (patterns.length !== 1) return [];
  return (patterns[0] as string)
    .split("|")
    .map((alternative) => alternative.replace(/\\/g, "").replace(/\$$/, ""));
}

/** Each shape sees a read known to be there: an array of globs, and a `?raw`
 * import; and a read written in a comment is none. */
function proveReads(): string[] {
  const of = (file: string) => pathsRead(read(file), file);
  const planted = pathsRead(
    '// readFileSync("docs/a.md")\nnew URL("../docs/b.md", u);',
    "plant.ts",
  );
  return [
    ...(of("src/project-identity.test.ts").includes("../README.md")
      ? []
      : ["did not see project-identity.test.ts glob ../README.md"]),
    ...(of("src/dialogs/about-dialog.ts").includes("../../LICENSE.md?raw")
      ? []
      : ["did not see about-dialog.ts import ../../LICENSE.md?raw"]),
    ...(planted.join() === "../docs/b.md" ? [] : [`read the plant as ${planted}`]),
  ];
}

/** What a skipped root may not be, and who may not read one. */
function skippedRootProblems(gate: string, files: readonly string[]): string[] {
  const roots = skippedRoots(gate);
  if (!roots.includes("docs/"))
    return ["could not read the skipped roots out of the shortcut's pattern"];
  const problems = roots
    .filter((root) => !/^[\w.-]+\/?$/.test(root))
    .map((root) => `${root} in the shortcut's pattern is not a plain path`);
  // `help/` is globbed by `help-coverage.test.ts` and rendered by
  // `extra-pages.ts`, so it must never join the skipped roots.
  if (roots.includes("help/")) problems.push("help/ is a build input: do not skip it");
  for (const file of files)
    for (const path of pathsRead(read(file), file))
      if (roots.some((root) => path.includes(root)))
        problems.push(
          `${file} reads ${path}, so a documentation-only commit can no longer ` +
            "skip vitest and vite build: remove it from the pattern in scripts/gate.sh",
        );
  return problems;
}

/** The three listings of changed paths: a push's, a commit's and
 * `npm run fast-checks`'s. The shortcut asks whether *every* staged path is
 * documentation, so a listing that leaves a path out answers yes for a commit
 * that deletes a source file beside a docs edit, or moves one into `docs/`. A
 * filter on the kind of change is how a deletion drops out, and rename
 * detection is how the path a file left does. */
const LISTINGS = [
  '--name-only --no-renames "$GATE_SINCE" HEAD',
  "--cached --name-only --no-renames",
  "--name-only --no-renames HEAD; git ls-files --others --exclude-standard",
];

/**
 * The hooks' toggles. Each scoping rests on CI leaving `GATE_PRECOMMIT` unset
 * and running everything, and on the push handing the gate its base commit
 * where a commit does not: set in the commit hook it would make the commit run
 * the push's plan, and absent from the push hook the push would run a commit's
 * plan over nothing.
 */
function toggleProblems(gate: string): string[] {
  const workflow = read(".github/workflows/gate.yml");
  const preCommit = read(".husky/pre-commit");
  const prePush = read(".husky/pre-push");
  const listings = [...gate.matchAll(/changed=\$\(git diff ([^)]*)\)/g)].map(
    (m) => m[1],
  );
  const claims: readonly (readonly [boolean, string])[] = [
    [
      listings.join("\n") === LISTINGS.join("\n"),
      `the gate lists changed paths as ${listings.join(" | ")}`,
    ],
    [
      // `research/` is on the skip list, and its tools import `src/`: a change
      // there that breaks one is caught by CI's step for their guards or by
      // nothing.
      /^\s*run: npm run test:research-guards\s*$/m.test(workflow),
      "CI no longer runs the research guards",
    ],
    [/GATE_PRECOMMIT=1/.test(preCommit), "the pre-commit hook sets no GATE_PRECOMMIT"],
    [/GATE_PRECOMMIT=1/.test(prePush), "the pre-push hook sets no GATE_PRECOMMIT"],
    // A step running the whole gate, not the deploy's build-only run.
    [/^\s*run: npm run gate\s*$/m.test(workflow), "CI no longer runs the full gate"],
    [
      !/GATE_PRECOMMIT|GATE_SINCE/.test(workflow),
      "CI sets a hook's toggle, so every check deferred to CI now runs nowhere",
    ],
    [
      /GATE_SINCE=\$since sh scripts\/gate\.sh/.test(prePush),
      "the push hook no longer names its base",
    ],
    [!/GATE_SINCE/.test(preCommit), "the commit hook sets GATE_SINCE"],
    // The wide boards of every sweep run in CI alone, so a canceled run is a
    // commit nothing judged at that width.
    [
      /^\s*cancel-in-progress: false\s*$/m.test(workflow) &&
        !/cancel-in-progress: true/.test(workflow),
      "CI may cancel a run of the whole gate",
    ],
  ];
  return claims.flatMap(([holds, why]) => (holds ? [] : [why]));
}

export function gateScope(): Reading {
  const gate = read("scripts/gate.sh");
  const files = loadedFiles();
  const readers = files.filter((f) => readCalls(read(f), f).length > 0);
  return {
    files: files.length,
    matches: readers.length,
    problems: [
      ...proveReads(),
      ...skippedRootProblems(gate, files),
      ...toggleProblems(gate),
    ],
  };
}
