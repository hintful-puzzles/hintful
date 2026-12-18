#!/usr/bin/env node
/**
 * Which exports nothing imports, and which only tests read — a gate step (`build-pipeline`, "Nothing
 * exports a symbol no other file imports"), and `npm run dead-exports` to run
 * it alone.
 *
 * **It was a diagnostic while its backlog stood at 376**, because a check that
 * names 376 sites is a wall and the only way to land one in a gate is a
 * 376-entry ledger, which is the skip list this repository's guards exist not
 * to be. `retire-the-dead-exports` cleared it, and the shape of the clearing is
 * worth knowing before adding to this file: **199 were read by their own file
 * and needed the keyword gone rather than the declaration**, 163 were types an
 * exported signature names and needed the rule below rather than either, and
 * **five** were dead outright.
 *
 * The proposal's spot-checks read two of them wrong in the same direction —
 * `timing.ts`'s `debounce` is *called* eleven lines below itself, and every
 * game's `DIFF_NAMES` is read by its own `presets()` — which is the whole
 * reason "unused export" and "delete this" are different instructions.
 *
 * **Why it is written here rather than installed.** An unused export is
 * invisible to the typechecker, to biome and to every test, because nothing that
 * runs reads it — `tidy-the-code-after-the-port` removed dead accessors, dead
 * re-exports and dead constants across the games entirely by hand. `knip` was in
 * this repo's devDependencies for exactly this job and wired to no script, and
 * the obvious move was to wire it up. Measured 2026-09-12 at the pinned 6.31.0,
 * with a config naming this repo's real entry points, it reports **zero**
 * unused exports — and `--trace-export initSentry`, a symbol imported on the
 * first line of `src/main.ts`, answers "No export initSentry found".
 *
 * The cause is structural, not a misconfiguration: **this repo writes every
 * import with a `.ts` specifier** (`import { x } from "./game.ts"`, enabled by
 * `allowImportingTsExtensions`), and knip's resolver does not follow those, so
 * its module graph stops at each entry file. Its zero was a scan of nothing, in
 * the one change that exists to stop checks reporting health over an empty set.
 * The workaround would be rewriting every import in the tree to suit the tool;
 * `docs/method.md` says to check the dependency before building around it,
 * and this is what that looks like when the answer is "don't".
 *
 * **What counts as a use**, each one a real way this tree reaches a symbol:
 *
 * - a named or namespace import from another file, or `typeof import(…)` of
 *   it, which types the whole module; a re-export is not a use but a
 *   forwarding address, and a use of the name it forwards reaches the module
 *   behind it;
 * - being exported from an entry file — the page scripts, the worker, the
 *   service worker, the preflight gate, and every `*.test.ts`;
 * - matching an `import.meta.glob` pattern whose modules are actually imported.
 *   **A `?raw` glob reads the file as text and uses none of its exports**, and
 *   all three globs in this tree are that shape — the enrollment helpers reading
 *   game and engine source as strings. Counting them as module imports marked
 *   every file under `src/engine/` and `src/games/` wholly used, which switched
 *   the check off across most of the tree while it printed a clean pass.
 * - **being named in the signature of another export that is itself reached** —
 *   `DeductionFixpointOptions` is what `runDeductionFixpoint` takes, and a
 *   caller writing that object literal is reaching the type through the
 *   function whether or not it imports the name. Measured 2026-09-12: **163 of
 *   the 376** findings were this, and every one of them is a type. Without the
 *   rule the honest options are to un-export a type an exported signature
 *   names, which makes it unnameable by the caller who has to satisfy it, or to
 *   write a 163-entry ledger, which is the skip list this check exists not to
 *   be. It is a rule rather than a list, so it cannot rot.
 *
 *   **The owner has to be reached too, or a relay counts as a consumer again.**
 *   A dead exported function would otherwise keep its own options type alive
 *   for ever, so this is resolved to a fixpoint *after* the dead set is known
 *   and only live owners lend their reach — the same distinction `export * from`
 *   and the `?raw` globs each cost a debugging round to find.
 *
 * **The second question is which exports only tests read**: one that test files
 * import, that no other file imports and that its own file does not read. No
 * code the app runs reaches it, so it is dead with a unit test holding it up,
 * and it goes with its test, moves to `src/engine/testing/`, or says in
 * `KEPT_FOR_TESTS` who it is for. An export its own file reads is live, and
 * exporting it for a unit test is ordinary: asked of those too, the ledger
 * would have opened at 207 entries (measured 2026-12-17) and been a skip list.
 *
 * **Vacuity floors on everything counted**, because this check's whole failure
 * mode is the one knip demonstrated: a resolver that stops early reports a clean
 * tree. It asserts the files parsed, the exports found and — the one that would
 * actually have caught knip — the fraction of import specifiers that RESOLVED to
 * a file in the project.
 *
 * **Three blind spots cost more to find than the check cost to write**, and all
 * had the same shape — a relay counted as a consumer. The `?raw` globs above,
 * and `export * from`, which is a forwarding address rather than a use: treating
 * it as one marked every module behind a barrel wholly used. With
 * both fixed the report went from 9 to 373, and a deliberately planted dead
 * export in `engine/render/draw.ts` — silent under both — was caught. The third was
 * `export { a } from`, counted as a use of `a` while the barrel's own name went
 * unjudged: fixed, it found 46 names the two engine barrels forwarded to no one,
 * and a planted dead re-export in `describe-runtime.ts` that the old rule passed.
 *
 * Usage: `npm run dead-exports`. `DEBUG=<file>` explains one file's verdict.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { listedFiles } from "./listed-files.mjs";

/**
 * Exports nothing imports and which stay anyway, each with the reason. Asserted
 * EXACTLY equal to the findings, so an entry that stops earning its place fails
 * as loudly as a new dead export.
 *
 * @type {Record<string, string>}
 */
const KEPT_UNUSED = {
  "src/describe/builtins.ts::BuiltinName":
    "research/technique-check/describe-check.ts's switch is exhaustive over it, and this check does not read research/",
  // vitest calls a global setup file's `setup` by name.
  "scripts/checks/dealt-store.ts::setup":
    "vitest.config.ts names the file as a globalSetup, and vitest calls its setup",
  "src/engine/testing/draw-op-snapshot.ts::*default*":
    "vitest.config.ts names the file in snapshotSerializers, and vitest loads its default",
  // The compiler (src/describe/compile.ts) writes calls to these into a
  // compiled module, by name, for a statement that uses the form; no module
  // compiled today does.
  "src/engine/solve/describe-runtime.ts::knownIn":
    "called by compiled code for known(x) read in a rule's violation check",
  "src/engine/solve/describe-runtime.ts::rectWithin":
    "called by compiled code for every cell of one rectangle in another",
  // Traces a beam over what a supposition holds, for the soundness checker.
  "src/engine/solve/describe-runtime.ts::traceBeam":
    "read by research/technique-check/describe-check.ts",
  // Read by the soundness checker under research/, which this scan does not
  // read, so that it checks at the orders the fingerprint names.
  "src/describe/soundness.ts::CHECKED_ORDERS":
    "read by research/technique-check/describe-check.test.ts",
  "src/describe/soundness.ts::soundnessKey":
    "read by research/technique-check/describe-check.test.ts, which records a technique's verdict under it",
  "src/describe/soundness.ts::libraryFingerprint":
    "read by research/technique-check/describe-check.test.ts, which records a library technique's verdict against it",
  "src/describe/soundness.ts::gameFingerprint":
    "read by research/technique-check/describe-check.test.ts, which records a game technique's verdict against it",
  "src/describe/soundness.ts::deadEndKey":
    "read by research/technique-check/dead-end-check.test.ts, which records a dead-end claim's verdict under it",
  "src/describe/soundness.ts::CHECKED_POSITIONS":
    "read by research/technique-check/dead-end-check.ts",
  "src/describe/soundness.ts::isDeadEndKey":
    "read by the two soundness checkers under research/, each keeping the other's verdicts",
  "src/describe/soundness.ts::CHECK_BUDGET_MS":
    "read by research/technique-check/describe-check.test.ts, which bounds each technique's check by it",
  "src/describe/soundness.ts::heldVerdict":
    "read by research/technique-check/describe-check.test.ts, which records a held verdict in the form checkedAs reads",
  "src/describe/soundness.ts::checkedAs":
    "read by research/technique-check/describe-check.test.ts, which skips a technique already checked for what it reads",
  "src/describe/soundness.ts::deadEndFingerprint":
    "read by research/technique-check/dead-end-check.test.ts, which records a dead-end claim's verdict against it",
  "src/describe/description.ts::withVariations":
    "read by the soundness checkers under research/",
  "src/engine/solve/describe-runtime.ts::SightAt":
    "read by research/technique-check/describe-check.ts, whose step-wise sightline keeps one a way",
  "src/engine/solve/describe-runtime.ts::sightEntry":
    "read by research/technique-check/describe-check.ts, which walks a sightline a step at a time from the game's own entry",
  "src/engine/solve/describe-runtime.ts::sightAhead":
    "read by research/technique-check/describe-check.ts, which walks a sightline a step at a time by the game's own step",
  "src/engine/solve/describe-runtime.ts::sightTurn":
    "read by research/technique-check/describe-check.ts, which walks a sightline a step at a time with the game's own turn",
  "src/engine/solve/describe-runtime.ts::sightSets":
    "read by research/technique-check/sightline.guard.test.ts, which holds the checker's sightline equal to it on every small layout",
};

/**
 * Exports that no production code reads and that tests do, each with who it is
 * for. Asserted EXACTLY equal to the findings, as the ledger above is.
 *
 * @type {Record<string, string>}
 */
const KEPT_FOR_TESTS = {
  // The builders a description is written with. The first description that
  // imports them retires these (openspec descriptions-in-typescript, 2.3).
  "src/language/term.ts::all": "a description's `and`",
  "src/language/term.ts::any": "a description's `or`",
  "src/language/term.ts::filling": "a description's binders, a filling first",
  "src/language/term.ts::from": "a description's binders",
  "src/language/term.ts::not": "a description's `not`",
  "src/language/term.ts::setOf": "a description's set of members",
  "src/language/term.ts::withPlace": "a description's `with place`",
  "src/language/game.ts::clue": "a description's declarations",
  "src/language/game.ts::clues": "a description's declarations",
  "src/language/game.ts::define": "a description's declarations",
  "src/language/game.ts::game": "a description's declarations",
  "src/language/game.ts::its": "a description's declarations",
  "src/language/game.ts::size": "a description's declarations",
  "src/language/say.ts::article": "a description's sentences",
  "src/language/say.ts::derivedEach": "a description's sentences",
  "src/language/say.ts::either": "a description's sentences",
  "src/language/say.ts::firstFit": "a description's sentences",
  "src/language/say.ts::has": "a description's sentences",
  "src/language/say.ts::numeral": "a description's sentences",
  "src/language/say.ts::oneOf": "a description's sentences",
  "src/language/say.ts::outline": "a description's sentences",
  "src/language/say.ts::piece": "a description's sentences",
  "src/language/say.ts::plural": "a description's sentences",
  "src/language/say.ts::ring": "a description's sentences",
  "src/language/say.ts::say": "a description's sentences",
  "src/language/say.ts::shown": "a description's sentences",
  "src/language/say.ts::spelled": "a description's sentences",
  "src/language/say.ts::strand": "a description's sentences",
  "src/language/say.ts::strike": "a description's sentences",
  "src/language/say.ts::stripes": "a description's sentences",
  "src/language/say.ts::when": "a description's sentences",
  // A description built with its formulas and clauses written as text.
  "src/describe/load.ts::treesOf":
    "a test writes a description so; the loader parses in the two walks it is made of",
  // Switches a test throws to watch or constrain production code.
  "src/engine/contract/deal-census.ts::listenToDeals":
    "a test or the deal walk hears what a generator drew; production only says it",
  "src/engine/contract/retry-limit.ts::underDealTries":
    "a test shortens a deal's retries to reach the refusal at the end of them",
  "src/engine/solve/describe-runtime/checks.ts::setKeptCheck":
    "kept-structures.test.ts turns on the check of every kept structure",
  "src/engine/solve/describe-runtime/checks.ts::setStaleCheck":
    "stale-reads.test.ts turns on the check of every guarded read",
  "src/engine/hint/move-judge.ts::auditChains":
    "a test listens to every chain the judge is asked about",
  "vite-plugins/glob-cache.ts::uncacheGlobs":
    "vitest.config.ts installs it; the app's build has no use for it",
  // What a guard holds every game, or a generated file, against. The statement
  // lives with the code it is about and the guard is its reader.
  "src/engine/contract/desc-error.ts::validateDesc":
    "a test asks a game's codec for its verdict on a desc without building the state",
  "src/engine/contract/difficulty.ts::tierNames":
    "the scale the tier guard holds every game's tier names to",
  "src/engine/input/target-verb.ts::isRulingOut":
    "target-verb.test.ts finds by it the games that must declare a right button that rules out",
  "src/engine/solve/answer-search.ts::isSearchTierContract":
    "a guard finds by it the games whose Unreasonable tier is the engine's search",
  "src/engine/solve/hint-finishes.ts::hintFinishes": "the guards ask it of every game",
  "src/describe/help-pages.ts::helpPage":
    "the help guards read a game's page as the build assembles it",
  "src/describe/help-pages.ts::helpProse":
    "the help guards read a page's words without its markup",
  "src/engine/points/untangle.ts::solvedPlaces":
    "tests solve a dealt board by it, to play one to its end",
  "src/engine/board/grid/grid-tilings.ts::ALL_GRID_TYPES":
    "tests run over every tiling; the list is kept by the dispatch it must match",
  "src/puzzle/mark-collisions.ts::markCollisions":
    "mark-collisions.test.ts, the guard over every game's palette, takes its census by it",
  "src/puzzle/neighbor-contrast.ts::schemeNeighbors":
    "the dark-mode contrast guard reads which colors touch by it",
  "src/puzzle/neighbor-contrast.ts::tooCloseInDark":
    "the dark-mode contrast guard judges a pair of colors by it",
  // Read by the soundness checker under research/, which this scan does not
  // read, or called by compiled code for a form no module compiled today uses.
  "src/describe/description.ts::variationWord":
    "read by the soundness checker under research/",
  "src/describe/plants.ts::parsePlants":
    "read by the soundness checker under research/",
  "src/describe/plants.ts::plantsPath": "read by the soundness checker under research/",
  "src/engine/solve/describe-runtime.ts::latinSpace":
    "read by research/technique-check/describe-check.ts",
  "src/engine/solve/describe-runtime.ts::lastOf":
    "called by compiled code, which the runtime's tests call as it does",
  "src/engine/solve/describe-runtime.ts::linkedOf":
    "called by compiled code for a kept structure, and named by kept-structures.test.ts",
};

/** Files whose exports are reached from outside the TypeScript graph. */
const ENTRY = [
  "src/main.ts",
  "src/home-page.ts",
  "src/puzzle-page.ts",
  "src/preflight.ts",
  "src/color-scheme-init.ts",
  "src/sw.ts",
  "src/puzzle/worker.ts",
  "vite.config.ts",
  "vitest.config.ts",
];

/**
 * Below these the resolver is broken rather than the tree clean. Set well under
 * what the check's own success line reports — **818 files, 4296 exports, 4252
 * of 4263 internal specifiers resolving**, measured 2026-09-12 by
 * `retire-the-dead-exports` — so they separate "working" from "enumerating
 * nothing" without being a ratchet a legitimate change has to bump. The export
 * count corrects a figure of 1837 recorded when this file was written: that
 * line had never printed, because the check exited on its findings every time
 * it ran until the backlog was cleared. An independent `git grep` of export
 * lines over the same file set gives 4318.
 *
 * The eleven that do not resolve are every non-TypeScript asset in the tree:
 * `?raw` licenses, `?inline` CSS and SVG, and two `.html` imports.
 */
const FLOORS = { files: 600, exports: 1200, resolvedFraction: 0.97 };

const fail = (msg) => {
  console.error(`unused-exports: ${msg}`);
  process.exit(1);
};

const files = listedFiles([
  "src/*.ts",
  "vite-plugins/*.ts",
  // The four advisory color/deixis reports. They are `.ts` and they import
  // from `src/`, so leaving them out made a symbol they are the only consumer
  // of read as dead — `hint-games.ts`'s `markRoles`, which is exactly the kind
  // of finding this check exists to be trusted about. Written as `src/` is:
  // a pathspec's `*` crosses directories, where `scripts/**/*.ts` asked for
  // one below `scripts/` and so left out the commands that sit in it.
  "scripts/*.ts",
  "vite.config.ts",
  "vitest.config.ts",
])
  // The compiled modules are generated and ignored by git, and the runtime's
  // exports that only compiled code calls are used through them.
  .concat(
    execFileSync(
      "git",
      [
        "ls-files",
        "-z",
        "--others",
        "--ignored",
        "--exclude-standard",
        "src/generated",
      ],
      { encoding: "utf8" },
    ).split("\0"),
  )
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"));

if (files.length < FLOORS.files)
  fail(
    `listed only ${files.length} files (floor ${FLOORS.files}) — the listing is broken`,
  );

const isEntry = (f) =>
  ENTRY.includes(f) || f.endsWith(".test.ts") || f.includes("/test-setup/");

/** Files that run only under vitest, whose imports are not production's. */
const isTest = (f) =>
  f === "vitest.config.ts" ||
  f.endsWith(".test.ts") ||
  f.includes("/test-setup/") ||
  f.includes("/testing/");

/** file -> Set of exported names ("*default*" for a default export). */
const exportsOf = new Map();
/** "file::name" -> true once something outside that file reads it. */
const used = new Set();
/** Files every export of which is reached by namespace (glob, `import * as`). */
const wholeModuleUsed = new Set();
/** The same two, counting only what files outside the tests read. */
const prodUsed = new Set();
const prodWholeModuleUsed = new Set();
const useName = (from, key) => {
  used.add(key);
  if (!isTest(from)) prodUsed.add(key);
};
const useModule = (from, target) => {
  wholeModuleUsed.add(target);
  if (!isTest(from)) prodWholeModuleUsed.add(target);
};
/**
 * barrel -> the files it re-exports wholesale with `export * from`.
 *
 * **A star re-export is not a use, it is a forwarding address.** Treating it as
 * one marks every module behind a barrel wholly used, and the check goes
 * quiet across all of them while printing a clean pass. A use of `barrel::name` is resolved
 * through this map to whichever module actually exports `name`, transitively,
 * which is the same "a relay is not a consumer" distinction the capability
 * audit had to make.
 */
const starReexports = new Map();
/**
 * "barrel::name" -> "file::name" for each `export { name } from "./file.ts"`.
 * A named re-export is a forwarding address for the same reason as a star
 * one: the barrel's name is the export judged, and a use of it reaches the
 * module behind it. Counted as a use, every name `describe-runtime.ts`
 * forwards read as used whether or not compiled code calls it.
 */
const namedForwards = new Map();
const globPatterns = [];
/**
 * file -> (exported name -> the names its own *signature* mentions).
 *
 * Resolved after the dead set is known, so only an owner something reaches
 * lends its reach on (see the module doc).
 *
 * @type {Map<string, Map<string, Set<string>>>}
 */
const signatureNames = new Map();

let specifiers = 0;
let resolved = 0;

/** Is this specifier one this project owns, rather than a package? */
const isInternal = (spec) => spec.startsWith(".") || spec.startsWith("/src/");

/**
 * Resolve an internal specifier the way this tree writes them.
 *
 * **The counter is the floor's instrument, so it counts only what it can
 * resolve**: a bare `vitest` is not a failure to resolve, and counting one as
 * such made the first version of this floor read 86.5% when eleven specifiers of
 * 4826 actually failed — `docs/method.md` § "Check the instrument before the finding",
 * inside the floor built to catch that very thing.
 */
function resolveSpec(fromFile, spec) {
  if (!isInternal(spec)) return null;
  specifiers++;
  const base = spec.startsWith("/src/")
    ? spec.slice(1)
    : path.posix.join(path.posix.dirname(fromFile), spec);
  for (const cand of [base, `${base}.ts`, `${base}/index.ts`]) {
    if (existsSync(cand)) {
      resolved++;
      return cand;
    }
  }
  return null;
}

// --- Pass 1: what each file exports, and what each file reads. ---

const sources = new Map();
for (const file of files) {
  const text = readFileSync(file, "utf8");
  sources.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
}

/**
 * Every identifier `node` mentions, for the signature map. Deliberately the
 * whole subtree rather than an attempt to recognize "type position": a name in
 * a default value or a generic constraint is reached by the caller for the same
 * reason, and a narrower walk would need a list of node kinds to keep true.
 */
function mentionedNames(node, into) {
  if (node == null) return;
  if (ts.isIdentifier(node)) into.add(node.text);
  ts.forEachChild(node, (c) => mentionedNames(c, into));
}

/** What one exported declaration's signature mentions, by the declaration's
 * own name. A declaration's *body* is not its signature: a function that calls
 * a local helper does not put that helper on the module's surface. */
function collectSignature(node, owners) {
  const add = (name, parts) => {
    if (!owners.has(name)) owners.set(name, new Set());
    for (const p of parts) mentionedNames(p, owners.get(name));
  };
  if (ts.isFunctionDeclaration(node) && node.name) {
    add(node.name.text, [...node.parameters.map((p) => p.type), node.type]);
  } else if (ts.isVariableStatement(node)) {
    for (const d of node.declarationList.declarations) {
      if (!ts.isIdentifier(d.name)) continue;
      const parts = [d.type];
      if (d.initializer && ts.isArrowFunction(d.initializer))
        parts.push(...d.initializer.parameters.map((p) => p.type), d.initializer.type);
      add(d.name.text, parts);
    }
  } else if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
    if (node.name) add(node.name.text, [node]);
  } else if (ts.isClassDeclaration(node) && node.name) {
    const parts = [...(node.heritageClauses ?? [])];
    for (const m of node.members) {
      if (ts.isPropertyDeclaration(m) || ts.isMethodDeclaration(m)) parts.push(m.type);
      if (ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m))
        parts.push(...m.parameters.map((p) => p.type));
    }
    add(node.name.text, parts);
  }
}

/** Records the names `node` exports, and the names its signature reads. */
function declaredExports(node, names, owners) {
  // export declarations of every shape
  const mods = ts.canHaveModifiers(node) ? (ts.getModifiers(node) ?? []) : [];
  const exported = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const isDefault = mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  if (exported) {
    if (isDefault) {
      names.add("*default*");
    } else if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) names.add(d.name.text);
      }
    } else if (node.name != null && ts.isIdentifier(node.name)) {
      names.add(node.name.text);
    }
    collectSignature(node, owners);
  }
}

/** Records the names an export declaration exports, and where it forwards
 * them. */
function reexports(file, node, names) {
  // `export { a, b }` and `export { a } from "./x.ts"`
  if (ts.isExportDeclaration(node)) {
    const from = node.moduleSpecifier;
    if (from && ts.isStringLiteral(from)) {
      const target = resolveSpec(file, from.text);
      if (target) {
        if (!node.exportClause) {
          // `export * from` — a forwarding address, resolved after pass 1.
          if (!starReexports.has(file)) starReexports.set(file, new Set());
          starReexports.get(file).add(target);
        } else if (ts.isNamedExports(node.exportClause))
          for (const e of node.exportClause.elements) {
            names.add(e.name.text);
            namedForwards.set(
              `${file}::${e.name.text}`,
              `${target}::${(e.propertyName ?? e.name).text}`,
            );
          }
        else useModule(file, target); // `export * as ns from`
      }
    }
    if (node.exportClause && ts.isNamedExports(node.exportClause) && !from)
      for (const e of node.exportClause.elements) names.add(e.name.text);
  }
  if (ts.isExportAssignment(node)) names.add("*default*");
}

/** Records what an import, a `typeof import(...)`, reads. */
function imports(file, node) {
  // imports
  if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
    const target = resolveSpec(file, node.moduleSpecifier.text);
    if (target) {
      const clause = node.importClause;
      if (!clause)
        useModule(file, target); // side-effect import
      else {
        if (clause.name) useName(file, `${target}::*default*`);
        const b = clause.namedBindings;
        if (b && ts.isNamespaceImport(b)) useModule(file, target);
        else if (b && ts.isNamedImports(b))
          for (const e of b.elements)
            useName(file, `${target}::${(e.propertyName ?? e.name).text}`);
      }
    }
  }
  // `typeof import("./x.ts")` types a whole module, as a plugin does the one
  // the build loads by path (`vite-plugins/game-code.ts`).
  if (
    ts.isImportTypeNode(node) &&
    ts.isLiteralTypeNode(node.argument) &&
    ts.isStringLiteral(node.argument.literal)
  ) {
    const target = resolveSpec(file, node.argument.literal.text);
    if (target) useModule(file, target);
  }
}

/** Records what a dynamic `import()` or an `import.meta.glob()` reads. */
function dynamicImports(file, sf, node) {
  // dynamic import() and import.meta.glob()
  if (ts.isCallExpression(node)) {
    if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const a = node.arguments[0];
      if (a && ts.isStringLiteral(a)) {
        const target = resolveSpec(file, a.text);
        if (target) useModule(file, target);
      }
    }
    const callee = node.expression.getText(sf);
    if (callee.endsWith("import.meta.glob")) {
      const a = node.arguments[0];
      // **A `?raw` glob reads the file as TEXT and uses none of its exports.**
      // All three globs in this tree are that shape — the enrollment helpers
      // reading game and engine source as strings — and treating them as
      // module imports marked every file under `src/engine/` and
      // `src/games/` as wholly used, which turned the check off across most
      // of the tree while it printed a clean ✓. Caught by planting a dead
      // export in `engine/render/draw.ts` and watching this stay silent.
      const opts = node.arguments[1];
      const asText =
        opts != null &&
        ts.isObjectLiteralExpression(opts) &&
        opts.properties.some(
          (p) =>
            ts.isPropertyAssignment(p) &&
            (p.name.getText(sf) === "query" || p.name.getText(sf) === "as"),
        );
      if (a && ts.isStringLiteral(a) && !asText)
        globPatterns.push({ from: file, pattern: a.text });
    }
  }
}

for (const [file, sf] of sources) {
  const names = new Set();
  const owners = new Map();
  signatureNames.set(file, owners);
  const visit = (node) => {
    declaredExports(node, names, owners);
    reexports(file, node, names);
    imports(file, node);
    dynamicImports(file, sf, node);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  exportsOf.set(file, names);
}

if (specifiers === 0 || resolved / specifiers < FLOORS.resolvedFraction)
  fail(
    `only ${resolved} of ${specifiers} relative import specifiers resolved to a file ` +
      `(floor ${FLOORS.resolvedFraction}) — the resolver is not following this tree's ` +
      "`.ts` specifiers, which is exactly how knip reported a clean tree over nothing.",
  );

const totalExports = [...exportsOf.values()].reduce((n, s) => n + s.size, 0);
if (totalExports < FLOORS.exports)
  fail(
    `found only ${totalExports} exports (floor ${FLOORS.exports}) — the parse is broken`,
  );

// --- Pass 2a: follow every use through the barrels that forward it. ---

/** A use of a forwarded name, or the ledger keeping one, reaches the module
 * behind it: the ledger keeps the barrel's name, which is the one judged. */
const forwardedFrom = (key) => {
  const sep = key.lastIndexOf("::");
  const [file, name] = [key.slice(0, sep), key.slice(sep + 2)];
  const out = [...(starReexports.get(file) ?? [])].map((t) => `${t}::${name}`);
  const named = namedForwards.get(key);
  if (named !== undefined) out.push(named);
  return out;
};
for (const key of [...Object.keys(KEPT_UNUSED), ...Object.keys(KEPT_FOR_TESTS)])
  for (const forwarded of forwardedFrom(key)) {
    if (key in KEPT_UNUSED) used.add(forwarded);
    prodUsed.add(forwarded);
  }
/** What `file`, itself wholly used, forwards: whole modules and names. */
function forwardedWholesale(file) {
  const names = [...namedForwards]
    .filter(([from]) => from.startsWith(`${file}::`))
    .map(([, to]) => to);
  return { modules: [...(starReexports.get(file) ?? [])], names };
}
function followForwards(names, modules) {
  for (let pass = 0; pass < 8; pass++) {
    const before = names.size + modules.size;
    for (const key of [...names])
      for (const forwarded of forwardedFrom(key)) names.add(forwarded);
    for (const file of [...modules]) {
      const whole = forwardedWholesale(file);
      for (const target of whole.modules) modules.add(target);
      for (const to of whole.names) names.add(to);
    }
    if (names.size + modules.size === before) break;
  }
}
followForwards(used, wholeModuleUsed);
followForwards(prodUsed, prodWholeModuleUsed);

// --- Pass 2: glob patterns reach whole modules. ---

for (const { from, pattern } of globPatterns) {
  const abs = pattern.startsWith("/")
    ? pattern.slice(1)
    : path.posix.join(path.posix.dirname(from), pattern);
  const rx = new RegExp(
    `^${abs
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*\//g, "(?:.*/)?")
      .replace(/\*/g, "[^/]*")}$`,
  );
  for (const f of files) if (rx.test(f)) useModule(from, f);
}

// --- The verdict, in both directions. ---

/**
 * `DEBUG=<file>` prints why one file's exports were or were not reported. Kept
 * because working out that the first version of the collector was silently
 * dropping most declarations took far longer than the check did to write, and
 * the next person to widen this will want it.
 */
if (process.env.DEBUG) {
  const f = process.env.DEBUG;
  console.error(`${f}:`);
  console.error(
    `  entry: ${isEntry(f)}, reached by namespace: ${wholeModuleUsed.has(f)}`,
  );
  console.error(`  exports: ${[...(exportsOf.get(f) ?? [])].join(", ") || "(none)"}`);
  console.error(
    `  imported by name: ${[...used]
      .filter((k) => k.startsWith(`${f}::`))
      .map((k) => k.slice(f.length + 2))
      .join(", ")}`,
  );
}

// --- Pass 3: a live export's signature reaches the names it mentions. ---
//
// To a fixpoint, and only from an owner that is itself reached: a dead exported
// function must not keep its own options type alive (see the module doc). The
// second half of the file's own exports is what bounds this — each pass can
// only mark names, never unmark them, so it converges in as many rounds as the
// longest chain of types naming types.
const reached = (file, name) =>
  isEntry(file) || wholeModuleUsed.has(file) || used.has(`${file}::${name}`);
for (;;) {
  let grew = false;
  for (const [file, owners] of signatureNames) {
    if (isEntry(file) || wholeModuleUsed.has(file)) continue;
    for (const [owner, mentions] of owners) {
      if (!reached(file, owner)) continue;
      for (const mentioned of mentions) {
        if (mentioned === owner) continue;
        if (!exportsOf.get(file)?.has(mentioned)) continue;
        if (used.has(`${file}::${mentioned}`)) continue;
        used.add(`${file}::${mentioned}`);
        grew = true;
      }
    }
  }
  if (!grew) break;
}

const dead = [];
for (const [file, names] of exportsOf) {
  if (isEntry(file) || wholeModuleUsed.has(file)) continue;
  for (const name of names)
    if (!used.has(`${file}::${name}`)) dead.push(`${file}::${name}`);
}
dead.sort();

// --- The second verdict: what only tests read. ---

/** Whether `node`, an identifier, names something where it stands rather than
 * reading it: a declaration's own name, an import or export of it, a member. */
function namesOnly(node) {
  const p = node.parent;
  if (ts.isExportSpecifier(p) || ts.isImportSpecifier(p)) return true;
  if (ts.isQualifiedName(p)) return p.right === node;
  return p.name === node && NAMING.has(p.kind);
}

/** The nodes whose `name` is the name of what they declare or select. */
const NAMING = new Set([
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.InterfaceDeclaration,
  ts.SyntaxKind.TypeAliasDeclaration,
  ts.SyntaxKind.EnumDeclaration,
  ts.SyntaxKind.PropertyAccessExpression,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.MethodSignature,
  ts.SyntaxKind.MethodDeclaration,
]);

function namesReadIn(sf) {
  const read = new Set();
  const visit = (node) => {
    if (ts.isIdentifier(node) && !namesOnly(node)) read.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return read;
}

const testOnly = [];
for (const [file, names] of exportsOf) {
  // The skeleton is what a new game is copied from, and only its test runs it.
  if (isEntry(file) || isTest(file) || file.startsWith("src/skeleton/")) continue;
  if (prodWholeModuleUsed.has(file)) continue;
  let read = null;
  for (const name of names) {
    const key = `${file}::${name}`;
    if (prodUsed.has(key) || dead.includes(key)) continue;
    read ??= namesReadIn(sources.get(file));
    if (!read.has(name)) testOnly.push(key);
  }
}
testOnly.sort();

function hold(found, ledger, ledgerName, what, remedy) {
  const unledgered = found.filter((k) => !(k in ledger));
  const stale = Object.keys(ledger)
    .filter((k) => !found.includes(k))
    .sort();
  if (unledgered.length) {
    console.error(`unused-exports: ${unledgered.length} export(s) ${what}:`);
    for (const k of unledgered) console.error(`  ${k.replace("::", " — ")}`);
    console.error(`  ${remedy}, or add it to ${ledgerName} with the reason.`);
  }
  if (stale.length) {
    console.error(
      `unused-exports: ${stale.length} ${ledgerName} entr(ies) no longer earn a place:`,
    );
    for (const k of stale) console.error(`  ${k.replace("::", " — ")}`);
    console.error("  Delete it; the ledger is exact, not a skip list.");
  }
  return unledgered.length + stale.length === 0;
}

const held = [
  hold(dead, KEPT_UNUSED, "KEPT_UNUSED", "nothing imports", "Delete it"),
  hold(
    testOnly,
    KEPT_FOR_TESTS,
    "KEPT_FOR_TESTS",
    "no production code reads and only tests import",
    "Delete it and its test, move it to src/engine/testing/",
  ),
];
if (held.includes(false)) process.exit(1);

console.log(
  `✓ unused-exports: ${totalExports} exports across ${files.length} files, ` +
    `${resolved}/${specifiers} specifiers resolved, ${dead.length} unimported and ` +
    `${testOnly.length} for tests alone ledgered.`,
);
