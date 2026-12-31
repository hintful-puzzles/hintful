/**
 * Which module may import which, and that no imports form a cycle at run time
 * (`repo-layout`, "The module layering is enforced, not merely observed" and
 * the requirements after it). A gate step.
 *
 * **Why a script and not a test.** As a test it cost 6 s of CPU, above what
 * fits a commit hook's ceiling, so the hook left it out of nearly every commit
 * and five import cycles reached CI between 2026-11-24 and 11-28. As a step it
 * is outside the ceiling. It costs less here too, since nothing transforms the
 * sources on their way in.
 *
 * **It reads the disk, not git's list.** The compiled descriptions under
 * `src/generated/` are the games' own code and are never committed, so a list
 * of tracked files would leave them out without a sound.
 *
 * **On cycles, only runtime edges count.** With `verbatimModuleSyntax` an
 * `import type` is erased, and moving a shared type behind one is the standard
 * fix for a cycle: measured 2026-08-01, madge reported 20 cycles where 1 was
 * real. An `import()` runs when it is called, so it cannot close an
 * initialization loop.
 *
 * **Every rule reports offenders, and a rule that looks at nothing finds
 * none.** A bulk rewrite of imports once broke the resolver so that no `../`
 * specifier resolved, and every rule passed. So each run first puts each
 * rule's planted trees through the code that reads the real one, and then
 * holds what it resolved to a floor.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ENGINE_DIRECTORIES } from "../../src/engine/testing/engine-directories.ts";
import {
  importsOf,
  nodesOf,
  parsed,
  resolveSpecifier,
} from "../../src/engine/testing/syntax.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");

/** Source text by repo-relative path. */
type Sources = ReadonlyMap<string, string>;

interface Edge {
  readonly from: string;
  readonly spec: string;
  /** The module under `src/` it names, or `null`: a package, another kind of
   * file, or a target that is not there. */
  readonly to: string | null;
  readonly kind: "value" | "type" | "dynamic";
}

interface Tree {
  readonly sources: Sources;
  readonly edges: readonly Edge[];
}

function treeOf(sources: Sources): Tree {
  const edges: Edge[] = [];
  for (const [from, text] of sources)
    for (const { spec, module, kind } of importsOf(parsed(from, text))) {
      const found = spec.startsWith(".")
        ? [module, `${module}.ts`, `${module}/index.ts`].find((p) => sources.has(p))
        : undefined;
      edges.push({ from, spec, to: found ?? null, kind });
    }
  return { sources, edges };
}

/** Whether the module is part of the shipped graph. */
const ships = (p: string) => !p.endsWith(".test.ts") && !p.includes("/test-setup/");

/** A game's compiled module, generated outside its directory, is the game's. */
const gameOf = (p: string) =>
  /^src\/(?:generated\/)?games\/([^/]+)\//.exec(p)?.[1] ?? null;

/** The engine directory `p` sits in: `""` for a module at the engine's top,
 * `null` outside the engine. */
const engineDirOf = (p: string): string | null =>
  p.startsWith("src/engine/") ? (/^src\/engine\/([^/]+)\//.exec(p)?.[1] ?? "") : null;

/** Each declared engine directory's place, bottom first. */
const LAYER = new Map(ENGINE_DIRECTORIES.map(({ dir }, i) => [dir, i]));
const layerOf = (p: string | null) =>
  p === null ? undefined : LAYER.get(engineDirOf(p) ?? "");

/** The runtime edges between two engine modules that ship. */
const layeredEdges = (tree: Tree) =>
  tree.edges.filter(
    (e) =>
      ships(e.from) &&
      e.kind !== "type" &&
      layerOf(e.from) !== undefined &&
      layerOf(e.to) !== undefined,
  );

/**
 * The test-only files that fill a cross-game sweep from the registry, so each
 * has to import the module whose side effect populates it:
 *
 * - `hint-games.ts`: every game that declares a `hint()`;
 * - `params-corpus.ts`: every game's params cases;
 * - `enrollment.ts`: who is in a mechanic. It also reads the games' sources,
 *   the only way to assert that a hand-rolled copy does not exist.
 *
 * Named one by one, so that another under `engine/testing/` is refused.
 */
const IMPORTS_GAMES = new Set([
  "src/engine/testing/enrollment.ts",
  "src/engine/testing/hint-games.ts",
  "src/engine/testing/params-corpus.ts",
]);

/** The directories of the engine and the games. The compiled descriptions are
 * their code, generated outside them. */
const OWN = ["src/engine/", "src/games/", "src/generated/", "src/language/"];
// The types `npm run describe` writes of its own schema are the compiler's.
const isOwn = (p: string) =>
  OWN.some((dir) => p.startsWith(dir)) && !p.startsWith("src/generated/describe/");

const PREFLIGHT = "src/preflight.ts";

/**
 * What preflight may not do: an `import()`, an `await` outside any function (a
 * `for await` included), `import.meta` other than `import.meta.env` (which
 * vite replaces at build time), or a relative import, which could bring in the
 * others. Its own header names all of them, and in a syntax tree that comment
 * is no node.
 */
function preflightBreaches(text: string): string[] {
  const sf = parsed(PREFLIGHT, text);
  const out: string[] = [];
  const say = (kind: string, n: ts.Node) => out.push(`${kind}: ${n.getText()}`);
  for (const n of nodesOf(sf)) {
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword)
      say("dynamic import", n);
    const awaits =
      ts.isAwaitExpression(n) ||
      (ts.isForOfStatement(n) && n.awaitModifier !== undefined);
    if (awaits && ts.findAncestor(n.parent, ts.isFunctionLike) === undefined)
      say("top-level await", n);
    if (
      ts.isMetaProperty(n) &&
      n.keywordToken === ts.SyntaxKind.ImportKeyword &&
      !(ts.isPropertyAccessExpression(n.parent) && n.parent.name.text === "env")
    )
      say("import.meta", n);
  }
  for (const e of importsOf(sf))
    if (e.kind !== "dynamic" && e.spec.startsWith(".")) out.push(`import: ${e.spec}`);
  return out;
}

function cyclesIn(tree: Tree): string[] {
  const graph = new Map<string, string[]>();
  for (const p of tree.sources.keys()) if (ships(p)) graph.set(p, []);
  for (const { from, to, kind } of tree.edges)
    if (kind === "value" && to !== null) graph.get(from)?.push(to);

  const cycles: string[] = [];
  const state = new Map<string, "open" | "done">();
  const stack: string[] = [];
  const walk = (node: string) => {
    const seen = state.get(node);
    if (seen === "done") return;
    if (seen === "open") {
      cycles.push([...stack.slice(stack.indexOf(node)), node].join(" → "));
      return;
    }
    state.set(node, "open");
    stack.push(node);
    for (const next of graph.get(node) ?? []) walk(next);
    stack.pop();
    state.set(node, "done");
  };
  for (const node of graph.keys()) walk(node);
  return cycles;
}

const POSITION = "src/engine/position/";
/** Where the kinds of a planning game's board are listed, each in an interface
 * whose name ends in `Kinds`, a key a kind. */
const KINDS_LISTED = ["starts.ts", "drawings/registry.ts", "gestures/registry.ts"].map(
  (p) => `${POSITION}${p}`,
);

/** The keys that tell a kind, but `move`, which names every compiled move. */
function kindKeys({ sources }: Tree): ReadonlySet<string> {
  const keys = KINDS_LISTED.flatMap((p) =>
    [...nodesOf(parsed(p, sources.get(p) ?? ""))].flatMap((n) =>
      ts.isInterfaceDeclaration(n) && n.name.text.endsWith("Kinds")
        ? n.members.flatMap((m) => (m.name === undefined ? [] : [m.name.getText()]))
        : [],
    ),
  );
  return new Set(keys.filter((key) => key !== "move"));
}

/** Each `"key" in x` that asks for a kind, in a module that is handed one: a
 * module of `position/`, but the registries, that imports from one, or from
 * what a record is. */
function kindsAsked(tree: Tree): string[] {
  const keys = kindKeys(tree);
  if (keys.size === 0) return ["no kind is listed"];
  const handed = new Set(
    tree.edges
      .filter(({ to }) =>
        [
          ...KINDS_LISTED,
          `${POSITION}drawings/drawing.ts`,
          `${POSITION}gestures/gesture.ts`,
        ].includes(to ?? ""),
      )
      .map(({ from }) => from),
  );
  return [...handed]
    .filter((p) => ships(p) && p.startsWith(POSITION) && !KINDS_LISTED.includes(p))
    .flatMap((p) =>
      [...nodesOf(parsed(p, tree.sources.get(p) ?? ""))].flatMap((n) =>
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind === ts.SyntaxKind.InKeyword &&
        ts.isStringLiteral(n.left) &&
        keys.has(n.left.text)
          ? [`${p}: ${n.getText()}`]
          : [],
      ),
    );
}

const FILL = "src/engine/fill/";
/** Where a fill board's modes and extras are registered. */
const OWNERS_LISTED = ["modes.ts", "extras.ts"].map((p) => `${FILL}${p}`);
/** The other lists that run an owner's part of one thing: its state, its space,
 * its deal, its stretch of a game ID. */
const OWNERS_RUN = [
  ...OWNERS_LISTED,
  ...["states.ts", "mode-spaces.ts", "deal.ts", "deal/samplers.ts", "desc.ts"].map(
    (p) => `${FILL}${p}`,
  ),
];

/** The owner a module of `fill/` is of: its directory, or itself where it is in
 * none; `null` outside `fill/`. */
const fillPartOf = (p: string): string | null =>
  p.startsWith(FILL) ? (/^[^/]+/.exec(p.slice(FILL.length))?.[0] ?? null) : null;

/** Each run-time import of a mode or an extra by a module of `fill/` that is
 * neither one itself nor a list of them. */
function ownersRun(tree: Tree): string[] {
  const edges = tree.edges.filter((e) => ships(e.from) && e.kind !== "type");
  const owners = new Set(
    edges.flatMap(({ from, to }) =>
      OWNERS_LISTED.includes(from) && to !== null ? [fillPartOf(to)] : [],
    ),
  );
  if (owners.size === 0) return ["no mode or extra is listed"];
  return shown(
    edges.filter(({ from, to }) => {
      const part = fillPartOf(from);
      return (
        part !== null &&
        to !== null &&
        !OWNERS_RUN.includes(from) &&
        !owners.has(part) &&
        owners.has(fillPartOf(to))
      );
    }),
  );
}

type Files = Readonly<Record<string, string>>;

const LISTED_OWNERS: Files = {
  [`${FILL}modes.ts`]: 'import { lamps } from "./lamps/mode.ts";',
  [`${FILL}extras.ts`]: 'import { carry } from "./carry.ts";',
  [`${FILL}lamps/mode.ts`]: "",
  [`${FILL}lamps/lamps.ts`]: "",
  [`${FILL}carry.ts`]: "",
};

const LISTED_KINDS: Files = {
  [`${POSITION}drawings/registry.ts`]:
    "interface DrawingKinds { readonly tiles: T; readonly pair: P }",
  [`${POSITION}starts.ts`]: "interface StartKinds { readonly move: S }",
};

interface Rule {
  readonly name: string;
  readonly offenders: (tree: Tree) => string[];
  /** Trees the rule refuses, each for exactly one offender, and trees it
   * passes. */
  readonly refuses: readonly Files[];
  readonly passes: readonly Files[];
}

const shown = (edges: readonly Edge[]) =>
  edges.map((e) => `${e.from} → ${e.to ?? e.spec}`);

const MIDEND = "src/engine/midend/midend.ts";
const A_GAME = "src/games/a/index.ts";
const B_GAME = "src/games/b/index.ts";
const IN_RENDER = "src/engine/render/plant.ts";
const OF_RENDER: Files = {
  [MIDEND]: "",
  "src/engine/hint/hint-plan.ts": "",
  "src/engine/render/draw.ts": "",
  "src/engine/board/dsf.ts": "",
};
const IN_EVERY_DIRECTORY: Files = Object.fromEntries(
  ENGINE_DIRECTORIES.map(({ dir }) => [`src/engine/${dir}/plant.ts`, ""]),
);

const RULES: readonly Rule[] = [
  {
    // Test files too: an import of one that is not there is as broken. Other
    // kinds of file (`.json`, `.css`) are not read here.
    name: "a relative `.ts` import names a module that exists",
    offenders: (tree) =>
      shown(
        tree.edges.filter(
          (e) => e.to === null && e.spec.startsWith(".") && e.spec.endsWith(".ts"),
        ),
      ),
    refuses: [{ [A_GAME]: 'import "./gone.ts";' }],
    passes: [
      {
        [A_GAME]: 'import "../../engine/board/dsf.ts";',
        "src/engine/board/dsf.ts": "",
      },
      { [A_GAME]: 'import "./data.json"; import "lit";' },
    ],
  },
  {
    name: "a game imports no other game: shared behavior belongs in src/engine/",
    offenders: (tree) =>
      shown(
        tree.edges.filter((e) => {
          const from = gameOf(e.from);
          const to = e.to === null ? null : gameOf(e.to);
          return ships(e.from) && from !== null && to !== null && to !== from;
        }),
      ),
    refuses: [
      { [A_GAME]: 'import type { B } from "../b/index.ts";', [B_GAME]: "" },
      {
        "src/generated/games/a/compiled.ts": 'import "../../../games/b/index.ts";',
        [B_GAME]: "",
      },
    ],
    passes: [{ [A_GAME]: 'import "./render.ts";', "src/games/a/render.ts": "" }],
  },
  {
    // A type counts: a game that names the midend's type is one step from
    // calling it. A game's tests drive a board through the midend.
    name: "a game does not import the midend, not even its types",
    offenders: (tree) =>
      shown(
        tree.edges.filter(
          (e) => ships(e.from) && gameOf(e.from) !== null && e.to === MIDEND,
        ),
      ),
    refuses: [
      {
        [A_GAME]: 'import type { Midend } from "../../engine/midend/midend.ts";',
        [MIDEND]: "",
      },
    ],
    passes: [
      {
        "src/games/a/a.test.ts": 'import "../../engine/midend/midend.ts";',
        [MIDEND]: "",
      },
    ],
  },
  {
    name: "the engine imports no game, except from the test helpers this check names",
    offenders: (tree) =>
      shown(
        tree.edges.filter(
          (e) =>
            ships(e.from) &&
            e.from.startsWith("src/engine/") &&
            !IMPORTS_GAMES.has(e.from) &&
            e.to !== null &&
            gameOf(e.to) !== null,
        ),
      ),
    refuses: [
      {
        "src/engine/testing/plant.ts": 'import "../../games/a/index.ts";',
        [A_GAME]: "",
      },
    ],
    passes: [
      {
        "src/engine/testing/enrollment.ts": 'import "../../games/a/index.ts";',
        [A_GAME]: "",
      },
    ],
  },
  {
    // The engine runs in a worker, where a component would break it. Stated as
    // what is allowed, so that a directory added later is refused without
    // being listed: three forbidden directories once let 182 files import a
    // fourth. Test files are held to it too.
    name: "the engine and the games import nothing else under src/",
    offenders: (tree) =>
      shown(tree.edges.filter((e) => isOwn(e.from) && e.to !== null && !isOwn(e.to))),
    refuses: [
      {
        "src/games/a/a.test.ts": 'import "../../new-directory/x.ts";',
        "src/new-directory/x.ts": "",
      },
    ],
    passes: [
      { "src/screens/x.ts": 'import "../games/a/index.ts";', [A_GAME]: "" },
      {
        [A_GAME]: 'import "../../generated/games/a/compiled.ts";',
        "src/generated/games/a/compiled.ts": "",
      },
    ],
  },
  {
    // A description imports only this module, and everything that reads a
    // description's tree imports it, so it stands beneath them all.
    name: "the language module imports nothing from the rest of src/",
    offenders: (tree) =>
      shown(
        tree.edges.filter(
          (e) =>
            e.from.startsWith("src/language/") &&
            e.spec.startsWith(".") &&
            !e.to?.startsWith("src/language/"),
        ),
      ),
    refuses: [
      {
        "src/language/a.ts": 'import type { D } from "../engine/board/dsf.ts";',
        "src/engine/board/dsf.ts": "",
      },
    ],
    passes: [{ "src/language/a.ts": 'import "./b.ts";', "src/language/b.ts": "" }],
  },
  {
    // An undeclared directory has no layer, so the next rule would skip it
    // without a sound; a module at the engine's top is in no concern.
    name: "every engine module is in a directory engine-directories.ts declares, and none of those is empty",
    offenders: (tree) => {
      const dirs = new Set(
        [...tree.sources.keys()].map(engineDirOf).filter((d) => d !== null),
      );
      return [
        ...[...dirs]
          .filter((d) => !LAYER.has(d))
          .map((d) => `src/engine/${d} is not declared`),
        ...[...LAYER.keys()]
          .filter((d) => !dirs.has(d))
          .map((d) => `src/engine/${d} is declared and empty`),
      ];
    },
    refuses: [
      { ...IN_EVERY_DIRECTORY, "src/engine/undeclared/x.ts": "" },
      { ...IN_EVERY_DIRECTORY, "src/engine/x.ts": "" },
      Object.fromEntries(Object.entries(IN_EVERY_DIRECTORY).slice(1)),
    ],
    passes: [IN_EVERY_DIRECTORY],
  },
  {
    // A dynamic import still runs the module it names. A test may drive its
    // module from above, through the midend.
    name: "an engine module imports at run time only from its own directory or one below it (engine-directories.ts)",
    offenders: (tree) =>
      shown(
        layeredEdges(tree).filter(
          (e) => (layerOf(e.to) as number) > (layerOf(e.from) as number),
        ),
      ),
    refuses: [
      { ...OF_RENDER, [IN_RENDER]: 'import { Midend } from "../midend/midend.ts";' },
      { ...OF_RENDER, [IN_RENDER]: 'const m = import("../hint/hint-plan.ts");' },
    ],
    passes: [
      'import type { Midend } from "../midend/midend.ts";',
      'import { type Midend } from "../midend/midend.ts";',
      'import { drawRectOutline } from "./draw.ts";',
      'import { Dsf } from "../board/dsf.ts";',
    ].map((text) => ({ ...OF_RENDER, [IN_RENDER]: text })),
  },
  {
    // A type counts: the contract is what every other directory is written
    // against, so a type it took from one would put that directory beneath
    // it. A test may read the games and the modules above.
    name: "contract imports nothing from another engine directory, not even a type",
    offenders: (tree) =>
      shown(
        tree.edges.filter(
          (e) =>
            ships(e.from) &&
            engineDirOf(e.from) === "contract" &&
            e.to !== null &&
            engineDirOf(e.to) !== null &&
            engineDirOf(e.to) !== "contract",
        ),
      ),
    refuses: [
      'import type { Flash } from "../render/win-wave.ts";',
      'import { type Flash } from "../render/win-wave.ts";',
      'export type { Flash } from "../render/win-wave.ts";',
      'import { NO_FLASH } from "../render/win-wave.ts";',
    ].map((text) => ({
      "src/engine/contract/plant.ts": text,
      "src/engine/render/win-wave.ts": "",
    })),
    passes: [
      {
        "src/engine/contract/plant.ts": 'import type { Point } from "./types.ts";',
        "src/engine/contract/types.ts": "",
      },
      {
        "src/engine/contract/plant.test.ts": 'import "../render/win-wave.ts";',
        "src/engine/render/win-wave.ts": "",
      },
    ],
  },
  {
    // It runs on older browsers, to keep them out of the rest of the app.
    name: "preflight.ts exists, and stays inside its Baseline 2023 gate",
    offenders: (tree) => {
      const text = tree.sources.get(PREFLIGHT);
      return text === undefined
        ? [`${PREFLIGHT} is not there`]
        : preflightBreaches(text);
    },
    refuses: [
      {},
      ...[
        'const m = import("./b.ts");',
        "await f();",
        "for await (const x of xs) g(x);",
        "const u = import.meta.url;",
        'import { a } from "./a.ts";',
      ].map((text) => ({ [PREFLIGHT]: text })),
    ],
    passes: [
      "async function f() { await g(); }",
      "const h = async () => { await g(); };",
      "const dev = import.meta.env.DEV;",
      "// await import('./b.ts'); import.meta.url",
    ].map((text) => ({ [PREFLIGHT]: text })),
  },
  {
    // The type of what a kind is told is a union, which only the key narrows,
    // so asking for a key is the one way to name a kind.
    name: "a module of position/ that is handed a drawing, a gesture or a start asks its record, never which kind it is",
    offenders: kindsAsked,
    refuses: [
      {},
      {
        ...LISTED_KINDS,
        [`${POSITION}game.ts`]:
          'import { drawingBy } from "./drawings/registry.ts"; if ("tiles" in d) f();',
      },
    ],
    passes: [
      {
        ...LISTED_KINDS,
        [`${POSITION}game.ts`]:
          'import { drawingBy } from "./drawings/registry.ts"; if ("move" in m) f();',
      },
      { ...LISTED_KINDS, [`${POSITION}desc.ts`]: 'if ("tiles" in segment) f();' },
    ],
  },
  {
    // A type runs nothing, and a union of what each owner declares names them
    // all. An owner may act on another, or be built from it.
    name: "a shared module of fill/ runs no mode's or extra's code: a registry hands it over",
    offenders: ownersRun,
    refuses: [
      {},
      {
        ...LISTED_OWNERS,
        [`${FILL}render/tile.ts`]: 'import { rows } from "../lamps/lamps.ts";',
      },
      { ...LISTED_OWNERS, [`${FILL}hint.ts`]: 'import { held } from "./carry.ts";' },
    ],
    passes: [
      {
        ...LISTED_OWNERS,
        [`${FILL}hint.ts`]: 'import type { Lamps } from "./lamps/lamps.ts";',
      },
      { ...LISTED_OWNERS, [`${FILL}carry.ts`]: 'import "./lamps/lamps.ts";' },
      { ...LISTED_OWNERS, [`${FILL}states.ts`]: 'import "./lamps/lamps.ts";' },
    ],
  },
  {
    name: "no cycle of runtime imports (an `import type` breaks one)",
    offenders: cyclesIn,
    refuses: [
      'import { b } from "./b.ts";',
      'import { type B, b } from "./b.ts";',
      'import "./b.ts";',
      'export { b } from "./b.ts";',
    ].map((text) => ({
      "src/a.ts": text,
      "src/b.ts": 'import { c } from "./c.ts";',
      "src/c.ts": 'import { a } from "./a.ts";',
    })),
    passes: [
      'import type { B } from "./b.ts";',
      'import { type B } from "./b.ts";',
      'const m = await import("./b.ts");',
    ].map((text) => ({
      "src/a.ts": text,
      "src/b.ts": 'import { a } from "./a.ts";',
    })),
  },
];

/** What the rules get wrong about their own planted trees. */
function misjudged(): string[] {
  const out: string[] = [];
  const judge = (rule: Rule, files: Files, want: number) => {
    const got = rule.offenders(treeOf(new Map(Object.entries(files))));
    if (got.length !== want)
      out.push(
        `"${rule.name}" found ${got.length} offenders, not ${want}, in ${JSON.stringify(files)}`,
      );
  };
  for (const rule of RULES) {
    if (rule.refuses.length === 0) out.push(`"${rule.name}" has no tree it refuses`);
    for (const files of rule.refuses) judge(rule, files, 1);
    for (const files of rule.passes) judge(rule, files, 0);
  }
  if (resolveSpecifier("src/x/y.ts", "../z.ts") !== "src/z.ts")
    out.push("`../` does not resolve");
  return out;
}

function fail(heading: string, lines: readonly string[]): void {
  console.error(`✗ module-layering: ${heading}`);
  for (const line of lines) console.error(`  ${line}`);
  process.exitCode = 1;
}

const wrong = misjudged();
if (wrong.length > 0) fail("the check misjudges its own planted trees:", wrong);

const tree = treeOf(
  new Map(
    readdirSync(path.join(ROOT, "src"), { recursive: true, encoding: "utf8" })
      .filter((p) => p.endsWith(".ts"))
      .map((p) => `src/${p.split(path.sep).join("/")}`)
      .sort()
      .map((p) => [p, readFileSync(path.join(ROOT, p), "utf8")]),
  ),
);
for (const rule of RULES) {
  const offenders = rule.offenders(tree);
  if (offenders.length > 0) fail(rule.name, offenders);
}

// Floors far below the counts the last line prints: they tell "working" from
// "resolved nothing", and never need raising.
const resolved = tree.edges.filter((e) => e.to !== null).length;
const layered = layeredEdges(tree).length;
if (resolved <= 2000 || layered <= 200)
  fail("too little was read to say anything:", [
    `${resolved} imports resolved, ${layered} of them between engine modules`,
  ]);

if (process.exitCode !== 1)
  console.log(
    `✓ module-layering: ${RULES.length} rules hold over ${tree.sources.size} modules and ${resolved} imports (${layered} of them run time, between engine modules).`,
  );
