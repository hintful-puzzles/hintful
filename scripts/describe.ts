/**
 * `npm run describe`: compile every `*.description.yaml` under `src/` that
 * compiles to its module under `src/generated/` (`src/describe/sources.ts`
 * says which, and where). A file with a `library` key is a library of
 * techniques; any other is a game's description, which places a library's
 * techniques with `use`.
 *
 * The modules are generated and never committed. Every command that reads one
 * runs this first (`docs/descriptions.md` § "What every game does"), so
 * it writes only a module whose text changed, and removes one no description
 * compiles to any more, which would otherwise stay importable. `--quiet` says
 * nothing when nothing changed, and only how much did when something did.
 * `--expanded <game>` writes nothing, and prints that description as the
 * compiler receives it, after the loader's rewrites.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname } from "node:path";
import { globSync } from "tinyglobby";
import { stringify } from "yaml";
import { unspoken } from "../src/describe/catalog/map.ts";
import { WARN_GROWTH } from "../src/describe/compile-growth.ts";
import type { DescriptionFile } from "../src/describe/description.ts";
import { SourceError, SourceErrors } from "../src/describe/errors.ts";
import { lintDescription } from "../src/describe/lint.ts";
import { expandedDescription, loadDescriptionFile } from "../src/describe/load.ts";
import { SCHEMA_TYPES, schemaTypes } from "../src/describe/schema-types.ts";
import { unchecked } from "../src/describe/soundness.ts";
import {
  checkListing,
  compiledPath,
  compileSource,
  compiles,
  GENERATED,
  gameModule,
  indexFiles,
  mappedCards,
} from "../src/describe/sources.ts";

const quiet = process.argv.includes("--quiet");
const root = new URL("..", import.meta.url).pathname;
const files = globSync("src/**/*.description.yaml", {
  cwd: root,
  ignore: [`${GENERATED}/**`],
}).sort();
const read = (f: string): string => readFileSync(`${root}${f}`, "utf8");

const shown = process.argv.indexOf("--expanded");
if (shown >= 0) {
  const game = process.argv[shown + 1];
  const found = files.find((f) => basename(f) === `${game}.description.yaml`);
  if (found === undefined) {
    console.error(`describe --expanded: no description is named ${game}`);
    process.exit(1);
  }
  process.stdout.write(
    stringify(expandedDescription(read(found), found), { lineWidth: 0 }),
  );
  process.exit(0);
}

/** Each description's faults: every one is tried, so a run reports them all. */
const faults = new Map<string, readonly SourceError[]>();
function tried<T>(file: string, make: () => T): T | null {
  try {
    return make();
  } catch (e) {
    const found =
      e instanceof SourceErrors ? e.errors : e instanceof SourceError ? [e] : null;
    // Any other error is the compiler's own.
    if (found === null) throw e;
    faults.set(
      file,
      found.map((x) => x.inFile(file)),
    );
    return null;
  }
}

const sources = new Map<string, DescriptionFile>();
for (const f of files) {
  const loaded = tried(f, () => loadDescriptionFile(read(f), f));
  if (loaded !== null) sources.set(f, loaded);
}
const written: string[] = [];
const steep: string[] = [];
const wanted = new Set<string>();
const skipped: string[] = [];
/** The descriptions of the games whose modules were written. */
const games = new Map<string, DescriptionFile>();
function write(from: string, to: string, text: string): void {
  wanted.add(to);
  const path = `${root}${to}`;
  if (existsSync(path) && readFileSync(path, "utf8") === text) return;
  // A dev server and a test run may generate at once, and a reader must
  // never see half a module: each writes its own file and renames it into
  // place.
  mkdirSync(dirname(path), { recursive: true });
  const partial = `${path}.${process.pid}.partial`;
  writeFileSync(partial, text);
  renameSync(partial, path);
  written.push(`${from} -> ${to}`);
}
const schemaPath = "src/describe/description.schema.json";
write(
  schemaPath,
  SCHEMA_TYPES,
  await schemaTypes(JSON.parse(readFileSync(`${root}${schemaPath}`, "utf8"))),
);
for (const [f, file] of sources) {
  if (!compiles(file)) {
    // Steps with nothing to compile them into are almost certainly a
    // techniques list cut by mistake, so they are named even at --quiet.
    if ("steps" in file && file.steps !== undefined)
      console.warn(
        `${f}: has steps but no techniques, so it does not compile; write \`techniques: []\` for a game with none`,
      );
    else skipped.push(f);
    continue;
  }
  const out = compiledPath(f);
  const made = tried(f, () => {
    checkListing(file, sources);
    return { code: compileSource(f, sources), game: gameModule(f, file) };
  });
  // Its modules are not wanted, so the last run's are removed below.
  if (made === null) continue;
  const { code, game } = made;
  write(f, out, code);
  if (game !== null) {
    write(f, ...game);
    games.set(f, file);
  }
  // Each technique states its growth above it (`techniqueGrowth`).
  for (const m of code.matchAll(
    /grows with the board as n\^([\d.]+)\. \*\/\nexport function (\w+)/g,
  ))
    if (2 * Number(m[1]) >= WARN_GROWTH) steep.push(`  ${out} ${m[2]}: n^${m[1]}`);
}
// A game whose description has an error is left out of both, as its modules
// are, so the others still load.
for (const [to, text] of indexFiles(games)) write("every game", to, text);
// A game just added has given a capability its second card.
const unnamed = unspoken(mappedCards(games));
if (unnamed.length > 0)
  console.warn(
    [
      `${unnamed.length} capabilities are shared by more than one game now, and the home screen's map has no word for them:`,
      ...unnamed.map((c) => `  ${c}`),
      "Give each a label in src/describe/catalog/labels.ts, or list it there in UNLABELED.",
    ].join("\n"),
  );
const removed = globSync(`${GENERATED}/**/*.ts`, { cwd: root }).filter(
  (f) => !wanted.has(f),
);
for (const f of removed) rmSync(`${root}${f}`);

if (!quiet) for (const line of written) console.log(line);
if (!quiet)
  for (const f of skipped)
    console.log(`${f}: not compiled, a help page or rules with no techniques`);
for (const f of removed) console.log(`removed ${f}: no description compiled to it`);
if (!quiet || written.length + removed.length > 0)
  console.log(
    `describe: ${wanted.size} generated modules, ${written.length} written, ${removed.length} removed.`,
  );
const findings = [...sources].flatMap(([f, file]) =>
  lintDescription(file).map((x) => ({ ...x, source: f })),
);
for (const x of findings)
  console.warn(`${x.error ? "error" : "warning"} ${x.source} ${x.where}: ${x.message}`);
// A technique edited, or its rules, since it was last checked sound: the gate
// fails on it, so the writer hears it here with the command that checks it.
const verdicts = JSON.parse(
  readFileSync(`${root}src/describe/soundness.json`, "utf8"),
) as Record<string, string>;
const due = unchecked(sources, verdicts);
const gamesOf = (keys: readonly string[]): string =>
  [
    ...new Set(
      keys.map((k) => {
        const file = sources.get(k.split("#")[0]);
        return file === undefined ? "" : "library" in file ? file.library : file.game;
      }),
    ),
  ].join(",");
if (due.techniques.length > 0)
  console.warn(
    [
      `${due.techniques.length} techniques read differently from when they were last checked sound:`,
      ...due.techniques.map((k) => `  ${k}`),
      `Check them: CHECK_GAMES=${gamesOf(due.techniques)} npx vitest run -c research/technique-check/vitest.config.ts describe-check`,
    ].join("\n"),
  );
if (due.deadEnds.length > 0)
  console.warn(
    [
      `${due.deadEnds.length} dead-end claims read differently from when they were last checked sound:`,
      ...due.deadEnds.map((k) => `  ${k}`),
      `Check them: GAMES=${gamesOf(due.deadEnds)} npx vitest run -c research/technique-check/vitest.config.ts dead-end-check`,
    ].join("\n"),
  );
// A description that did not load has its verdicts to hand still.
if (due.orphans.length > 0 && faults.size === 0)
  console.warn(
    [
      `${due.orphans.length} verdicts in src/describe/soundness.json are for a technique or claim that is gone; delete them:`,
      ...due.orphans.map((k) => `  ${k}`),
    ].join("\n"),
  );
if (findings.some((x) => x.error)) process.exitCode = 1;
if (steep.length > 0)
  console.warn(
    [
      "Techniques whose dearest read grows steeply with the board, each a place a",
      'description may cost more than a hand-written ladder (docs/descriptions.md § "What a technique compiles to"):',
      ...steep,
    ].join("\n"),
  );
// Last, where the run's reader looks. A file's first fault in full, and the
// rest a line each, since many follow from one.
for (const [first, ...rest] of faults.values()) {
  console.error(first.message);
  for (const e of rest) console.error(e.message.split("\n")[0]);
}
if (faults.size > 0) {
  console.error(
    `describe: ${faults.size} descriptions have errors, and no modules were written for them.`,
  );
  process.exitCode = 1;
}
