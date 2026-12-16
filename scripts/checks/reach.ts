/**
 * What a file can read: the one walk behind the pre-commit hook's test
 * selection, its game scope and the source-scan split.
 *
 * A file reaches another in three ways, and the walk follows all three:
 *
 *   1. an import, static or dynamic, by relative or root-anchored specifier,
 *      read with `ts.preProcessFile` the way the compiler reads it. A queried
 *      import (`?raw`, `?url`) reaches the file as text and is not followed,
 *      and a statement that is a type's alone (`import type`) is erased
 *      before any test runs, so it reaches nothing;
 *   2. an `import.meta.glob` call, taken as the literal directory before its
 *      first wildcard. That is coarser than the pattern and only ever in the
 *      direction of reaching more (`select-tests.ts` says why a hand-rolled
 *      pattern matcher is the thing to avoid). A glob that imports modules is
 *      followed into every file it can match, as an import would be, where
 *      each is a script or JSON. A pattern that is not a literal, or that can
 *      match another kind of file, reaches everything;
 *   3. `new URL("./x", import.meta.url)`, which is how the app names its worker.
 *
 * **The globs are read in every file the walk visits, not only in the file it
 * starts from.** A guard that reads source through a helper, as the ones built
 * on `engine/testing/enrollment.ts` do, reaches whatever the helper's globs
 * reach, and a walk that read only the test file would miss it.
 *
 * Every answer here errs toward reaching more. The callers turn "reaches" into
 * "runs", so an over-reach costs time and an under-reach costs a check.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export const ROOT = path.resolve(import.meta.dirname, "../..");

/** Where the suite's test files live; mirrors `vitest.config.ts`'s `include`,
 * which `source-scans.ts --verify` checks. */
const TEST_ROOTS = ["src", "vite-plugins"];

const SCRIPT = /\.[mc]?[jt]s$/;
const LEAF_OR_SCRIPT = /\.(?:[mc]?[jt]s|json)$/;
const GAME_PATH = /^src\/(?:generated\/)?games\/([^/]+)\//;
/** Where every compiled module is written (`src/describe/sources.ts`), and
 * each game's. */
const GENERATED = "src/generated";
const GENERATED_GAMES = `${GENERATED}/games`;
/** What `npm run describe` runs: what it reads decides every compiled module. */
const COMPILER = "scripts/describe.ts";

/** The game whose directory holds `file` (repo-relative), or `null`. A game's
 * compiled module, generated outside its directory, is the game's too. */
export function gameOf(file: string): string | null {
  return GAME_PATH.exec(file)?.[1] ?? null;
}

/** Whether `file` (repo-relative) is a game's catalog entry, which the app's
 * catalog loads for every game and which imports nothing of the game. */
export function isCatalogEntry(file: string): boolean {
  return /^src\/games\/[^/]+\/catalog\.ts$/.test(file);
}

function walk(dir: string, keep: (file: string) => boolean, out: string[] = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, keep, out);
    else if (keep(full)) out.push(full);
  }
  return out;
}

/** Every test file in the suite, repo-relative and sorted. */
export function allTestFiles(): string[] {
  return TEST_ROOTS.flatMap((r) =>
    walk(path.join(ROOT, r), (f) => f.endsWith(".test.ts")),
  )
    .map((f) => path.relative(ROOT, f))
    .sort();
}

/** The game ids, one per directory under `src/games/`. */
function gameIds(): string[] {
  return readdirSync(path.join(ROOT, "src", "games"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

/** The games born from their descriptions: each has the module `npm run
 * describe` writes to register it, and no other game does. */
export function bornGames(): string[] {
  return gameIds().filter((id) =>
    existsSync(path.join(ROOT, GENERATED_GAMES, id, `${id}.game.ts`)),
  );
}

/**
 * Where one glob pattern can match: under `base`, a repo-relative directory
 * ending in `/` (or `""` for everything), with a name ending in `suffix`; or
 * exactly `base`, when the pattern has no wildcard. The suffix is read only
 * from a last segment of the plain form `*<literal>`, so `**​/*.test.ts` does
 * not reach a `.snap` beside it, and anything fancier keeps no suffix.
 */
interface GlobBase {
  base: string;
  suffix: string;
  /** The fewest path segments a match has below `base`: the pattern's own,
   * leaving out each `**`, which can match none. */
  minDepth: number;
  /** The most, where the pattern fixes it: one with no `**`. `null` is any. */
  maxDepth: number | null;
}

interface GlobCall {
  bases: GlobBase[];
  /** `?raw`, `?url`, or `null` for a glob that imports modules. */
  query: string | null;
}

/** What one file says it reads, before anything is followed. */
interface Edges {
  /** Repo-relative targets of its imports; `null` for a specifier that
   * resolves to no file. A queried import (`?raw`) reads its target as text. */
  imports: { target: string | null; queried: boolean }[];
  globs: GlobCall[];
}

const EVERYTHING: GlobBase = { base: "", suffix: "", minDepth: 0, maxDepth: null };

/** Where one glob pattern written in `fromFile` can match. A root-anchored
 * pattern (`/src/…`) is relative to the repository, as Vite reads it. */
function globBase(pattern: string, fromFile: string): GlobBase {
  if (!/^(\.{1,2})?\//.test(pattern)) return EVERYTHING;
  const wildcard = pattern.search(/[*?{[]/);
  const literal = wildcard === -1 ? pattern : pattern.slice(0, wildcard);
  const dir =
    wildcard === -1 ? literal : literal.slice(0, literal.lastIndexOf("/") + 1);
  const abs = dir.startsWith("/")
    ? path.join(ROOT, dir)
    : path.resolve(path.dirname(path.join(ROOT, fromFile)), dir);
  const rel = path.relative(ROOT, abs);
  if (rel.startsWith("..")) return EVERYTHING;
  if (wildcard === -1) return { base: rel, suffix: "", minDepth: 0, maxDepth: null };
  const last = pattern.slice(pattern.lastIndexOf("/") + 1);
  const suffix = /^[^*?{}[\]]+$/.test(last)
    ? `/${last}`
    : (/^\*([^*?{}[\]]+)$/.exec(last)?.[1] ?? "");
  // `./*/**/*.ts` matches two segments down or more and never `./index.ts`. A
  // brace can hold a `/`, so a pattern with one keeps any depth.
  const below = pattern.slice(dir.length).split("/");
  const fixed = below.filter((segment) => segment !== "**").length;
  if (below.some((segment) => /[{}]/.test(segment)))
    return { base: rel === "" ? "" : `${rel}/`, suffix, minDepth: 0, maxDepth: null };
  return {
    base: rel === "" ? "" : `${rel}/`,
    suffix,
    minDepth: fixed,
    maxDepth: fixed === below.length ? fixed : null,
  };
}

/** Whether a glob with this base can match `file` (repo-relative). */
function globReaches(glob: GlobBase, file: string): boolean {
  const { base, suffix, minDepth, maxDepth } = glob;
  if (base === file) return true;
  if (base !== "" && !base.endsWith("/")) return false;
  if (!file.startsWith(base) || !file.endsWith(suffix)) return false;
  const depth = file.slice(base.length).split("/").length;
  return depth >= minDepth && (maxDepth === null || depth <= maxDepth);
}

/** The query a glob call reads its files with: its options' `query`, else
 * a `?raw` or `?url` written in its patterns. */
function globQuery(
  patterns: ts.Expression | null,
  options: ts.Expression | null,
  source: ts.SourceFile,
): string | null {
  let query: string | null = null;
  if (options && ts.isObjectLiteralExpression(options)) {
    for (const p of options.properties) {
      if (
        ts.isPropertyAssignment(p) &&
        p.name.getText(source) === "query" &&
        ts.isStringLiteralLike(p.initializer)
      ) {
        query = p.initializer.text;
      }
    }
  }
  const inPattern = patterns?.getText(source).match(/\?(raw|url)\b/);
  if (query === null && inPattern) query = `?${inPattern[1]}`;
  return query;
}

/** A glob call's patterns, where each is a string literal; `null` where one
 * is computed, which may match anything. */
function literalPatterns(patterns: ts.Expression | null): string[] | null {
  if (patterns === null) return null;
  if (ts.isStringLiteralLike(patterns)) return [patterns.text];
  return ts.isArrayLiteralExpression(patterns) &&
    patterns.elements.every(ts.isStringLiteralLike)
    ? patterns.elements.map((e) => (e as ts.StringLiteralLike).text)
    : null;
}

/**
 * Every `import.meta.glob` call in `text`, read from the syntax tree: the doc
 * comments in this tree mention the call constantly, and a regular expression
 * takes that prose for calls (`source-scans.ts` hit it first).
 */
function globCalls(file: string, text: string): GlobCall[] {
  if (!text.includes("import.meta.glob")) return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: GlobCall[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(source) === "import.meta.glob"
    ) {
      const patterns = node.arguments[0] ?? null;
      const query = globQuery(patterns, node.arguments[1] ?? null, source);
      const literals = literalPatterns(patterns);
      const bases =
        literals === null
          ? [EVERYTHING]
          : literals
              // A negated pattern only removes files, so ignoring it reaches more.
              .filter((p) => !p.startsWith("!"))
              .map((p) => globBase(p.replace(/\?.*$/, ""), file));
      out.push({ bases, query: query === "?raw" || query === "?url" ? query : null });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

const URL_REF =
  /new URL\(\s*["'`](\.{1,2}\/[^"'`]+)["'`]\s*,\s*import\.meta\.url\s*\)/g;

function resolve(fromFile: string, spec: string): string | null {
  const abs = spec.startsWith("/")
    ? path.join(ROOT, spec)
    : path.resolve(path.dirname(path.join(ROOT, fromFile)), spec);
  const hit = [abs, `${abs}.ts`, path.join(abs, "index.ts")].find(
    (c) => existsSync(c) && statSync(c).isFile(),
  );
  return hit === undefined ? null : path.relative(ROOT, hit);
}

/** How many times each specifier is imported or re-exported by a statement
 * that is a type's alone (`import type`, `export type … from`). An import
 * that names a type among values (`import { type A }`) is not one: it can
 * stay as an import for its side effects. */
function typeOnlySpecs(file: string, text: string): Map<string, number> {
  const out = new Map<string, number>();
  if (!/\b(import|export) type\b/.test(text)) return out;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  for (const s of source.statements) {
    const typeOnly =
      (ts.isImportDeclaration(s) &&
        s.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword) ||
      (ts.isExportDeclaration(s) && s.isTypeOnly);
    const spec = (s as ts.ImportDeclaration | ts.ExportDeclaration).moduleSpecifier;
    if (typeOnly && spec !== undefined && ts.isStringLiteral(spec))
      out.set(spec.text, (out.get(spec.text) ?? 0) + 1);
  }
  return out;
}

const edgeCache = new Map<string, Edges>();

/** What `file` (repo-relative) reads directly. */
export function edges(file: string): Edges {
  const hit = edgeCache.get(file);
  if (hit !== undefined) return hit;
  const source = readFileSync(path.join(ROOT, file), "utf8");
  const imports: Edges["imports"] = [];
  // An `import type` or `export type … from` is erased before a test runs, so
  // it carries nothing a test can observe; the typecheck is its own step.
  const erased = typeOnlySpecs(file, source);
  const specs = ts
    .preProcessFile(source, true, true)
    .importedFiles.map((f) => f.fileName)
    .filter((spec) => {
      const left = erased.get(spec) ?? 0;
      if (left === 0) return true;
      erased.set(spec, left - 1);
      return false;
    })
    .concat([...source.matchAll(URL_REF)].map((m) => m[1] ?? ""));
  for (const spec of specs) {
    if (!spec.startsWith(".") && !spec.startsWith("/")) continue;
    const target = resolve(file, spec.replace(/\?.*$/, ""));
    imports.push({ target, queried: spec.includes("?") });
  }
  const result = { imports, globs: globCalls(file, source) };
  edgeCache.set(file, result);
  return result;
}

/** Everything one walk reached. */
interface Reach {
  /** Repo-relative files imported as modules, and the walk's own start. */
  files: Set<string>;
  /** Repo-relative files imported as text (`?raw`, `?url`). */
  texts: Set<string>;
  /** Where the globs on the walk can match. */
  bases: GlobBase[];
  /** The subset of `bases` that comes from globs reading text (`?raw`,
   * `?url`). */
  textBases: GlobBase[];
  /**
   * Whether the walk reaches every file: through a glob that imports modules
   * it cannot follow, or through an import that resolves to no file.
   */
  everything: boolean;
}

/** Whether every base lies under a game directory, so a cut walk treats the
 * glob as reading the games it sweeps rather than something of its own. */
const intoGames = (bases: GlobBase[]) =>
  bases.every(({ base }) => base.startsWith("src/games/"));

const matchCache = new Map<string, string[]>();

/** The files a glob with this base can match, repo-relative: a superset of
 * what Vite's matcher gives, as `globReaches` is. */
function globMatches(glob: GlobBase): string[] {
  const key = JSON.stringify(glob);
  let found = matchCache.get(key);
  if (found === undefined) {
    const dir = path.join(ROOT, glob.base);
    found = !existsSync(dir)
      ? []
      : statSync(dir).isDirectory()
        ? walk(dir, () => true)
            .map((f) => path.relative(ROOT, f))
            .filter((f) => globReaches(glob, f))
        : [glob.base];
    matchCache.set(key, found);
  }
  return found;
}

/**
 * The walk from `start` (repo-relative).
 *
 * With `cutAtGames`, it does not enter a game directory other than `start`'s
 * own. That separates what a guard reads *itself* from what it reads only
 * through the games it sweeps, and it is why a glob that imports game modules
 * does not make a cut walk reach everything: it reaches the games, and the cut
 * is exactly the decision not to follow them.
 */
export function reach(start: string, { cutAtGames = false } = {}): Reach {
  const own = gameOf(start);
  const out: Reach = {
    files: new Set([start]),
    texts: new Set(),
    bases: [],
    textBases: [],
    everything: false,
  };
  const queue = [start];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const { imports, globs } = edges(file);
    const globbed = globbedImports(globs, out, cutAtGames);
    for (const { target, queried } of [...imports, ...globbed]) {
      if (target === null) {
        out.everything = true;
        continue;
      }
      const game = gameOf(target);
      if (cutAtGames && game !== null && game !== own) continue;
      if (queried) {
        out.texts.add(target);
      } else if (!out.files.has(target)) {
        out.files.add(target);
        if (SCRIPT.test(target)) queue.push(target);
      }
    }
    // A compiled module says what the compiler wrote, and imports none of it:
    // a change to the compiler reaches whatever reads the module.
    if (file.startsWith(`${GENERATED}/`) && !out.files.has(COMPILER)) {
      out.files.add(COMPILER);
      queue.push(COMPILER);
    }
  }
  return out;
}

/** The modules `globs` import, recording in `out` where each glob can match
 * and whether one reaches everything; a cut walk follows no glob into the
 * games. */
function globbedImports(
  globs: readonly GlobCall[],
  out: Reach,
  cutAtGames: boolean,
): Edges["imports"] {
  const globbed: Edges["imports"] = [];
  for (const glob of globs) {
    out.bases.push(...glob.bases);
    if (glob.query !== null) out.textBases.push(...glob.bases);
    else if (!(cutAtGames && intoGames(glob.bases))) {
      for (const base of glob.bases) {
        const matches = base.base === "" ? null : globMatches(base);
        // A module a plugin compiles from another language imports what
        // this walk cannot read off it.
        if (matches === null || matches.some((f) => !LEAF_OR_SCRIPT.test(f)))
          out.everything = true;
        else for (const target of matches) globbed.push({ target, queried: false });
      }
    }
  }
  return globbed;
}

/** Whether a walk reached `file` (repo-relative), by import or by glob. */
function reaches(r: Reach, file: string): boolean {
  return (
    r.everything ||
    r.files.has(file) ||
    r.texts.has(file) ||
    r.bases.some((b) => globReaches(b, file))
  );
}

/**
 * Whether a walk reads `file` (repo-relative) as text: through a queried
 * import or a glob that reads text. A file read this way is read whole,
 * comments included, where one reached only as a module is read for what it
 * does.
 */
export function readsAsText(r: Reach, file: string): boolean {
  return r.texts.has(file) || r.textBases.some((b) => globReaches(b, file));
}

/** The snapshot file vitest writes for `test`, which only that test reads. */
export function snapshotOf(test: string): string {
  return path.join(path.dirname(test), "__snapshots__", `${path.basename(test)}.snap`);
}

/** Whether `test` reads `file`: by reaching it, or as its own snapshot. */
export function testReads(test: string, walk: Reach, file: string): boolean {
  return reaches(walk, file) || snapshotOf(test) === file;
}

/** What a commit's cross-game cases need: see {@link commitPlan}. */
interface CommitPlan {
  /** The games whose cases can have changed, sorted. Never empty. */
  scope: string[];
  /** The test files outside game directories that read a staged path
   * themselves, and so must run every game's cases. */
  whole: Set<string>;
}

/**
 * Which games' cross-game cases a commit can have changed, and which test files
 * read what it changed themselves. `null` when nothing can be narrowed.
 *
 * A staged path under `src/games/<id>/` puts `<id>` in scope and nothing else:
 * a case titled for another game does not read it (`src/engine/testing/
 * game-scope.ts` states that half). Any other staged path puts in scope every
 * game whose own walk reaches it, and puts in `whole` every test file outside
 * the game directories whose walk reaches it without going through a game. A
 * case in a file outside `whole` then depends on the path only through its
 * game, so skipping the cases of the games outside scope cannot hide a failure
 * the commit caused.
 *
 * A game's own walk starts from its compiled modules as well as its directory,
 * since a game born from its description has no code anywhere else.
 */
export function commitPlan(staged: readonly string[]): CommitPlan | null {
  const scope = new Set<string>();
  const others = staged.filter((p) => {
    const id = gameOf(p);
    if (id !== null) scope.add(id);
    return id === null;
  });
  const whole = new Set<string>();
  if (others.length > 0) {
    for (const test of allTestFiles()) {
      if (gameOf(test) !== null) continue;
      const own = reach(test, { cutAtGames: true });
      if (others.some((p) => testReads(test, own, p))) whole.add(test);
    }
    for (const id of gameIds()) {
      const walks = [
        path.join(ROOT, "src", "games", id),
        path.join(ROOT, GENERATED_GAMES, id),
      ]
        .filter((dir) => existsSync(dir))
        .flatMap((dir) =>
          walk(dir, (f) => /\.[mc]?[jt]s$/.test(f) && !f.endsWith(".test.ts")),
        )
        .map((f) => reach(path.relative(ROOT, f)));
      if (others.some((p) => walks.some((w) => reaches(w, p)))) scope.add(id);
    }
  }
  // An empty scope would skip every game's cases; it arises only when no game
  // reaches the change, and then nothing outside `whole` can read it either.
  // Declining to narrow is the answer that needs no argument.
  return scope.size === 0 ? null : { scope: [...scope].sort(), whole };
}
