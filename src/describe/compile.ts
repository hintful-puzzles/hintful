/**
 * The compiler from a description's techniques to TypeScript
 * (`openspec/changes/compile-the-latin-ladder/design.md`): each technique
 * becomes a function over `engine/solve/describe-runtime.ts`'s marks and grid that enumerates its
 * bindings in the order its binders are written, and fires the first whose
 * conclusion changes the marks.
 *
 * Every term is given a sort before any code is written, and the sort decides
 * the representation: a number, a truth, an element as its index, a set of
 * values as a bitmask, a set of elements as an ordered array. A formula that
 * reads a name or calls a function the grid does not have, or mixes sorts,
 * is refused here, so a description that compiles is well-sorted.
 *
 * This module writes a game's or a library's module; the `compile-*.ts`
 * modules beside it compile the techniques and terms that go in it.
 */

import { needAt } from "../engine/contract/need.ts";
import { calloutsBlock } from "./compile-callouts.ts";
import { compileExpr } from "./compile-expr.ts";
import { fillOf } from "./compile-fill.ts";
import {
  answerSet,
  type ClueKind,
  CompileError,
  type ElemSort,
  type Env,
  elem,
  expect,
  isMask,
  NUM,
  Out,
  once,
  type Sort,
  setOf,
  type Val,
} from "./compile-sorts.ts";
import {
  checkOwnWords,
  speaksOfOneCell,
  statedTable,
  stepsBlock,
} from "./compile-stated.ts";
import { capitalized, compileTechnique, concludes } from "./compile-technique.ts";
import { freeNames, kindsRead, reads } from "./compile-terms.ts";
import {
  type LabelSource,
  type MarkRead,
  violationCheck,
  waitsCheck,
} from "./compile-violations.ts";
import {
  cellMarkOf,
  type ClueKind as DescribedClueKind,
  type Description,
  type DescriptionJson,
  edgeMarkOf,
  type LibraryJson,
  loadDescription,
  narrowsAnswer,
  noteMarkOf,
  relationMarkOf,
  spelledKindsOf,
  stepsOf,
  type Technique,
  techniqueOf,
  UNPLACED,
  withEveryVariation,
} from "./description.ts";
import { blaming, gather, inherit } from "./errors.ts";
import { type Binder, type Expr, isName, parse } from "./expr.ts";
import { refuseCellOnly } from "./fill/cell-only.ts";
import { readSizesOf } from "./fill/derived-sizes.ts";
import { boxesDealtBy } from "./fill/partitions.ts";
import { probedKinds } from "./fill/probed-kinds.ts";
import { blocksOf } from "./settings/blocks.ts";

// --- modules ----------------------------------------------------------------

/** The names a module may need from beside the runtime, each by the engine
 * module it is in. A spelled clue's reader is a module of its own, as it
 * brings the word list with it. */
const BESIDE = [
  { from: "solve/spelled.ts", names: ["spelledTrails", "spelledWords"] },
  { from: "generate/word-list/lay.ts", names: ["layWords"] },
  { from: "generate/word-list/index.ts", names: ["commonWords"] },
  { from: "solve/describe-runtime/worded.ts", names: ["spellsGuess", "wordList"] },
  { from: "fill/play.ts", names: ["FillPlay"], type: true },
] as const;

/** The import lines of the {@link BESIDE} names the module has, each on a new
 * line. */
function besideImports(runtime: string, named: (n: string) => boolean): string {
  return BESIDE.map(({ from, names, ...of }) => {
    const had = names.filter(named);
    if (had.length === 0) return "";
    const module = runtime.replace("solve/describe-runtime.ts", from);
    return `\nimport ${"type" in of ? "type " : ""}{ ${had.join(", ")} } from "${module}";`;
  }).join("");
}

/** What a module needs from the runtime, as an import line: of the types and
 * the helpers the compiler used, those its code still names, since a set
 * compiled and then read another way (`linkedAggregate`) is never written,
 * and a description with no techniques fires nothing. */
function runtimeImport(
  used: ReadonlySet<string>,
  clueTypes: readonly string[],
  regions: boolean,
  runtime: string,
  body: string,
): string {
  const named = (n: string): boolean =>
    new RegExp(`\\b${n.replace(/^type /, "")}\\b`).test(body);
  const names = [
    ...clueTypes.map((t) => `type ${t}`),
    "type Fire",
    "type GridSpace",
    "type Marks",
    "type Violation",
    "type BreachLabel",
    "type CalloutMarks",
    ...(regions ? ["type Partition", "type Squares"] : []),
    ...[...used].sort(),
  ].filter(named);
  const line = `import { ${names.join(", ")} } from "${runtime}";${besideImports(runtime, named)}`;
  // Read once a module: under Vitest each read of `import.meta.env` is a
  // lookup, and in the stale-read guard's condition, in every binding, it
  // doubled the cost of a solve (2026-11-10). A build folds it to `false`
  // and drops the guard all the same.
  return names.includes("staleChecking")
    ? `${line}\n\nconst DEV = import.meta.env.DEV;`
    : line;
}

/** The terms any of `t`'s arms says that are words spelled by a clue's records. */
const spelledTerms = (t: Technique): string[] => [
  ...new Set(
    (t.says?.variants ?? []).flatMap((v) =>
      v.terms.filter((x) => x.spells === true).map((x) => x.name),
    ),
  ),
];
const spells = (t: Technique): boolean => spelledTerms(t).length > 0;

const HEADER = (source: string): string =>
  `// Compiled by \`npm run describe\` from ${source}: edit that, not this.`;

/** A library's techniques, each a function over any grid's units. */
export function compileLibrary(
  lib: LibraryJson,
  source: string,
  runtime: string,
  stepVoice: string,
): string {
  Out.reset();
  const used = new Set<string>();
  const env: Env = {
    defs: new Map(),
    breaks: { of: new Map(), sorts: new Map() },
    clues: new Map(),
    regions: new Set(),
    boxes: null,
    boxesDealt: false,
    diagonals: false,
    cellDomain: false,
    // The library's techniques run on boards of numbers too.
    numerals: true,
    sizes: { names: new Set(), read: new Set() },
    used,
    concluding: false,
    answer: null,
    position: null,
    carrying: null,
    tables: new Map(),
    geometry: true,
    tiling: false,
    faces: null,
    answerSort: "cell",
    memo: false,
    scratch: null,
    readsClues: { yes: false },
    hoist: null,
    boardRoot: null,
    epoch: null,
    prelude: null,
    relations: new Set(),
    squares: null,
    edgeMark: null,
    edgeMarkSort: "edge",
    relation: null,
    cellMark: null,
    supposed: [],
    kept: null,
  };
  const compiled = gather(Object.entries(lib.techniques), ([id, stated]) =>
    libraryTechnique(`${lib.library}.${id}`, id, stated, env),
  );
  const techniques = compiled.map((c) => c.technique);
  const parts = compiled.map((c) => c.code);
  const steps = stepsBlock(stepsOf(lib.steps ?? {}), techniques, null, stepVoice)
    .join("\n")
    .trimEnd();
  const stated = [statedTable(techniques).join("\n").trimEnd(), steps]
    .filter((s) => s !== "")
    .join("\n\n");
  const body = (stated === "" ? parts : [...parts, stated]).join("\n\n");
  return `${[HEADER(source), "", runtimeImport(used, [], false, runtime, body), "", body].join("\n")}\n`;
}

/** A library's technique, called `name` in an error, and its function. */
function libraryTechnique(
  name: string,
  id: string,
  stated: LibraryJson["techniques"][string],
  env: Env,
): { technique: Technique; code: string } {
  return blaming(stated, () => {
    const t: Technique = inherit({ ...techniqueOf(id, stated), ...UNPLACED }, stated);
    const { code, clues } = compileTechnique(t, env);
    if (clues) throw new CompileError(`${name}: a library technique reads no clues`);
    return { technique: t, code };
  });
}

/** The element sort a clue, or a clue at the board's field, sits at. */
function placeSort(what: string, at: string, env: Env): ElemSort {
  if (
    at === "edge" ||
    at === "cell" ||
    at === "line" ||
    at === "slot" ||
    at === "corner" ||
    at === "point" ||
    at === "center"
  )
    return at;
  if (env.tiling && (at === "face" || at === "angle")) return at;
  if (env.regions.has(at)) return `region ${at}`;
  throw new CompileError(`${what}: no element sort "${at}"`);
}

/** The sort of the members of `value`, a set, which may read `at`. */
function valuesSort(what: string, value: Expr, at: Sort | null, env: Env): Sort {
  // Compiled only for its sort, so what it would call is not imported, and
  // a mask it would make runs nowhere.
  const v = compileExpr(
    value,
    new Map(at === null ? [] : [["at", { code: "at", sort: at }]]),
    {
      ...env,
      wide: false,
      used: new Set(),
      readsClues: { yes: false },
      sizes: { ...env.sizes, read: new Set() },
    },
    new Out(0),
  );
  if (v.sort.k !== "set") throw new CompileError(`${what}: its values are not a set`);
  return v.sort.of;
}

/** The type a clue at the board is dealt as: how many there are, and each
 * field's values by clue, and by element where it is one an element, or
 * its list. */
function recordsType(fields: NonNullable<ClueKind["fields"]>): string {
  const parts = [...fields].map(
    ([name, f]) =>
      `readonly ${name}: readonly ${f.v.k === "list" ? "Int32Array" : f.at === null ? "number" : "(readonly number[])"}[]`,
  );
  return `{ readonly n: number; ${parts.join("; ")} }`;
}

/** The sorts of a clue kind's place and value, or of a clue at the board's
 * fields, from its declaration. */
function clueSorts(kind: string, c: DescribedClueKind, env: Env): ClueKind {
  if (c.value === null) {
    const fields = new Map<string, { at: ElemSort | null; v: Sort }>();
    for (const [name, f] of c.fields) {
      if (env.defs.has(name) || env.clues.has(name) || env.regions.has(name))
        throw new CompileError(`clue ${kind}: its field ${name} is named twice`);
      const at = f.at === null ? null : placeSort(`clue ${kind} ${name}`, f.at, env);
      const v = valuesSort(`clue ${kind} ${name}`, f.value, null, env);
      if (v.k !== "num")
        throw new CompileError(`clue ${kind} ${name}: its values are not numbers`);
      fields.set(name, { at, v: f.list ? { k: "list" } : v });
    }
    return { at: { k: "none" }, v: { k: "none" }, per: false, list: false, fields };
  }
  const at = elem(placeSort(`clue ${kind}`, c.at, env));
  const v = valuesSort(`clue ${kind}`, c.value, at, env);
  if (c.list && v.k !== "num")
    throw new CompileError(`clue ${kind}: a list holds numbers`);
  return { at, v: c.list ? { k: "list" } : v, per: c.per, list: c.list, fields: null };
}

/**
 * The ladder's order: the description's, but a technique a variation adds,
 * which the description lists after its own, goes before the first of a
 * higher tier on its scale, so a ladder in tier order stays in tier order
 * with the variation on.
 */
function rungOrder(
  techniques: readonly Technique[],
  addedBy: ReadonlyMap<string, string>,
): Technique[] {
  const out = techniques.filter((t) => !addedBy.has(t.id));
  for (const t of techniques.filter((x) => addedBy.has(x.id))) {
    const at = out.findIndex((x) => x.scale === t.scale && x.tier > t.tier);
    out.splice(at < 0 ? out.length : at, 0, t);
  }
  return out;
}

type SpaceJson = DescriptionJson["space"];

/** The space's refusals: a fill board is a grid, a tiling or parts, deals
 * no relation and reads only the parts' sides. Its relations, read. */
function refuseSpace(
  game: string,
  space: SpaceJson,
  grid: SpaceJson["grid"] | null,
  tiling: boolean,
  squares: string | null,
): string[] {
  // A board of cells with no geometry, its neighbors a relation it deals, is
  // a planning game's: a fill board whose cells are not squares is a
  // partition's parts, which read their neighbors off it.
  if (space.cells !== undefined)
    throw new CompileError(
      `${game}: space cells is a planning game's; a fill board that is not a grid is parts`,
    );
  if ([grid !== null, tiling, squares !== null].filter(Boolean).length !== 1)
    throw new CompileError(
      `${game}: a space is a grid, a tiling or parts, one of them`,
    );
  const relations = Object.keys(space.relations ?? {});
  const dealt = relations.filter((r) => space.relations?.[r] !== "sides");
  if (dealt.length > 0)
    throw new CompileError(
      `relations ${dealt.join(", ")}: dealt is a planning game's; a board of parts reads sides`,
    );
  if (relations.length > 0 && squares === null)
    throw new CompileError(
      `relations ${relations.join(", ")}: sides, on a board of no parts`,
    );
  if (squares !== null && space.regions?.[squares] !== undefined)
    throw new CompileError(`space parts: ${squares} is the squares', not the cells'`);
  return relations;
}

/** The partition among the units, the space's boxes, dealt or not; and the
 * other partitions dealt, which no clue kind's name may be. */
function boxesOf(
  space: SpaceJson,
  clueKinds: ReadonlyMap<string, unknown>,
): { boxes: string | null; regions: Set<string> } {
  const parts = Object.keys(space.regions ?? {});
  const unitParts = parts.filter((name) => space.units.includes(name));
  if (unitParts.length > 1)
    throw new CompileError(`${unitParts.join(", ")}: one partition among the units`);
  const boxes = unitParts[0] ?? null;
  const regions = new Set(
    parts.filter(
      (name) => name !== boxes && isName(space.regions?.[name] ?? null, "dealt"),
    ),
  );
  for (const kind of clueKinds.keys())
    if (regions.has(kind))
      throw new CompileError(
        `${kind}: a partition and a clue kind are dealt by one name`,
      );
  return { boxes, regions };
}

/** The sizes the board is not measured in: `order`, `w` and `h` are the
 * space's own, and on a board of parts the squares'. A tiling's `w` and `h`
 * count its repeating units. */
function unmeasured(
  names: readonly string[],
  measured: { readonly w: Expr; readonly h: Expr } | null,
  tiling: boolean,
): Set<string> {
  return new Set(
    names.filter((n) => {
      if (measured === null) return !(tiling && (n === "w" || n === "h"));
      return (
        n !== "order" &&
        n !== "w" &&
        n !== "h" &&
        !isName(measured.w, n) &&
        !isName(measured.h, n)
      );
    }),
  );
}

/** What the board's mode adds: the sorts its steps ring, where they are not
 * the answer's, and a space of lines. */
function modeEnv(json: DescriptionJson): Pick<Env, "rings" | "laid"> {
  if (json.play?.follow !== undefined) return { rings: ["arrow", "square"] };
  if (json.space.tiling === "lines") return { rings: ["line"], laid: true };
  return {};
}

/** The ends of the `range` the domain is, or is drawn from. */
function boundsOf(domain: Expr): readonly [number | null, number | null] {
  const range = domain.k === "agg" ? domain.binders[0].of : domain;
  if (range.k !== "call" || range.fn !== "range") return [null, null];
  const [least, most] = range.args.map((e) => (e.k === "num" ? e.v : null));
  return [least, most];
}

/** What a board's mode and its answer's domain say of its terms. */
const answerRead = (json: DescriptionJson, d: Description) => ({
  ...modeEnv(json),
  bounds: boundsOf(d.domain),
});

/** The sizes the engine itself reads off a board: those the fill engine's
 * space cuts its blocks by (`spaceOf`), and the one that limits a probed
 * board's rows. */
function engineSizes(json: DescriptionJson, boxes: string | null): string[] {
  const blocks = json.play === undefined ? null : blocksOf(json, boxes);
  return [
    ...(blocks ?? []).flatMap((a) => (typeof a === "string" ? [a] : [])),
    ...Object.values(json.clues ?? {}).flatMap((c) =>
      c.probed?.limit === undefined ? [] : [c.probed.limit],
    ),
  ];
}

/** What a game's module compiles in: its space, its partitions and marks,
 * and the sizes the engine reads off its board. */
function gameEnv(
  json: DescriptionJson,
  d: Description,
  clues: ReadonlyMap<string, ClueKind>,
): Env {
  const used = new Set<string>();
  const { space } = d.json;
  const grid = space.grid ?? null;
  const tiling = space.tiling !== undefined;
  const squares = space.parts?.of ?? null;
  const relations = refuseSpace(json.game, space, grid, tiling, squares);
  const edgeMark = edgeMarkOf(d.json);
  const { boxes, regions } = boxesOf(space, d.clueKinds);
  const env: Env = {
    defs: d.defs,
    breaks: { of: d.breaks, sorts: new Map() },
    clues,
    spelled: spelledKindsOf(json),
    regions,
    boxes,
    boxesDealt: boxes !== null && isName(space.regions?.[boxes] ?? null, "dealt"),
    diagonals: space.diagonals === true,
    sizes: {
      names: unmeasured(Object.keys(d.json.sizes), grid ?? space.parts ?? null, tiling),
      read: new Set(),
    },
    cellDomain: false,
    numerals: json.play?.numbers !== undefined,
    ...answerRead(json, d),
    used,
    concluding: false,
    answer: null,
    position: null,
    carrying: null,
    tables: new Map(),
    geometry: grid !== null || tiling,
    tiling,
    faces: null,
    answerSort: d.answerSort,
    to: d.to,
    wide: d.wide,
    memo: false,
    scratch: null,
    readsClues: { yes: false },
    markedKinds: new Set([
      ...kindsRead(d.domain, d.defs),
      ...(json.play?.dealt === undefined ? [] : [json.play.dealt]),
    ]),
    hoist: null,
    boardRoot: null,
    epoch: null,
    prelude: null,
    relations: new Set(relations),
    squares,
    edgeMark: edgeMark?.name ?? null,
    edgeMarkSort: edgeMark?.sort ?? "edge",
    relation: relationMarkOf(d.json),
    cellMark: cellMarkOf(d.json),
    supposed: [],
    kept: { defs: new Map(), used, terms: new Map() },
  };
  for (const name of engineSizes(json, boxes)) env.sizes.read.add(name);
  return env;
}

/** Each clue kind's sorts, into `clues` (`env`'s) in the description's
 * order. A kind's values may read another kind (the givens, over the answer's
 * domain, which reads Undead's mirrors), so its sorts are made after that
 * kind's. */
function sortClues(d: Description, env: Env, clues: Map<string, ClueKind>): void {
  const pending = new Map(d.clueKinds);
  while (pending.size > 0) {
    const ready = [...pending].filter(
      ([kind, c]) =>
        c.value === null ||
        [...kindsRead(c.value, d.defs)].every((k) => k === kind || !pending.has(k)),
    );
    if (ready.length === 0)
      throw new CompileError(
        `clues: ${[...pending.keys()].join(", ")} each read another's values`,
      );
    for (const [kind, c] of ready) {
      clues.set(
        kind,
        blaming(c, () => clueSorts(kind, c, env)),
      );
      pending.delete(kind);
    }
  }
  const sorted = new Map(clues);
  clues.clear();
  for (const kind of d.clueKinds.keys())
    clues.set(kind, needAt(sorted, kind, "the clue kind"));
}

/** The partitions the board deals. One among its units is dealt as any other
 * is. */
function dealtPartsOf({ boxes, boxesDealt, regions, squares }: Env): string[] {
  return [
    ...regions,
    ...(boxesDealt && boxes !== null ? [boxes] : []),
    ...(squares === null ? [] : [squares]),
  ];
}

/** The runtime's types the clues dealt as lists are typed by. */
function listTypes(clues: ReadonlyMap<string, ClueKind>): string[] {
  return [
    ...new Set(
      [...clues.values()].flatMap((c) =>
        c.fields !== null ? [] : [c.list ? "ListClues" : "ClueList"],
      ),
    ),
  ].sort();
}

function ruleNameLines(json: DescriptionJson, d: Description): string[] {
  return [
    "/** The statements a violation names, so a game that draws one its own",
    " * way names it by a name the description has. */",
    `export type RuleName = ${quoted([
      "domain",
      ...[...ruleList(json), ...impliedList(json)].map((r) => r.name),
      ...[...d.clueKinds.keys()].map((k) => `clue.${k}`),
    ])};`,
  ];
}

/**
 * A game's own techniques, its clue lists, and its ladder: every technique,
 * the library's it places included, by id and tier in the description's
 * order, which is the order a rung runs them in.
 */
export function compileGame(
  json: DescriptionJson,
  libraries: readonly LibraryJson[],
  source: string,
  runtime: string,
  stepVoice: string,
): string {
  Out.reset();
  const every = withEveryVariation(json);
  refuseCellOnly(every);
  const d = loadDescription(every, libraries);
  const clues = new Map<string, ClueKind>();
  const env = gameEnv(json, d, clues);
  const { boxes, squares } = env;
  const grid = d.json.space.grid ?? null;
  Out.own("", () => sortClues(d, env, clues));
  const domainLines = Out.own("domainOf", () =>
    cellDomain(d.domain, env, d.json.sizes),
  );
  const own = d.techniques.filter((t) => !t.id.includes("."));
  checkOwnWords(own);
  const compiled = compiledTechniques(own, env);
  const code = compiled.map((c) => c.code);
  const check = Out.own("isAnswer", () => answerCheck(json, d, env));
  const broken = Out.own("violations", () => violationsOf(json, d, env));
  const measured = grid === null ? (e: Expr) => e : measuredBy(grid);
  const fill = Out.own("", () => fillOf(json, d, env, measured));
  const readSizes = Out.own("readSizes", () => readSizesOf(json, env));
  const pointed = calloutsBlock(
    json,
    { ...env, answer: { repeats: d.repeat !== null } },
    ["g: ArrayLike<number>", "sp: GridSpace", "cl: Dealt"],
    measured,
    env.cellDomain ? null : wholeDomain(d, env, measured),
  );
  code.push(...keptCode(env, own));
  const sizes = [...env.sizes.read].sort();
  const dealtParts = dealtPartsOf(env);
  const clueLines = dealtBlock(json, clues, dealtParts, sizes, boxes, squares);
  const ladder = ladderBlock({ json, d, env, own, compiled, stepVoice });
  const body = [
    ...clueLines,
    ...ladder,
    ...domainLines,
    "",
    ...check,
    "",
    ...broken,
    ...fill,
    ...readSizes,
    "",
    ...pointed,
    ...ruleNameLines(json, d),
    "",
    code.join("\n\n"),
  ].join("\n");
  refuseExportClash(json.game, body);
  return `${[
    HEADER(source),
    "",
    runtimeImport(env.used, listTypes(clues), dealtParts.length > 0, runtime, body),
    "",
    body,
  ].join("\n")}\n`;
}

/** The description's own techniques compiled, each with what its entry in
 * the module's `techniques` table says of it. */
function compiledTechniques(own: readonly Technique[], env: Env) {
  return gather(own, (t) =>
    blaming(t, () => ({
      id: t.id,
      kind: t.kind,
      byValue: t.says?.byValue === true,
      whole: t.says?.whole === true,
      check:
        !concludes(t.conclude, "place", env) && !concludes(t.conclude, "strike", env),
      byCell: t.says !== null && !t.says.byValue && speaksOfOneCell(t.says),
      rung: t.rungs.length === 1 && t.rungs[0] !== t.id ? t.rungs[0] : null,
      ...compileTechnique(t, env),
    })),
  );
}

type CompiledEntry = ReturnType<typeof compiledTechniques>[number];

/** The definitions kept by a technique or by the rules alone (Signpost's
 * `nextGiven`), each named apart from every technique. */
function keptCode(env: Env, own: readonly Technique[]): string[] {
  const kept = env.kept?.defs ?? new Map();
  for (const fn of kept.keys())
    if (own.some((t) => t.id === fn))
      throw new CompileError(`${fn}: a kept definition and a technique share the name`);
  return [...kept.values()].map((k) => k.code);
}

/** A technique is exported under its id, beside the module's own tables. */
function refuseExportClash(game: string, body: string): void {
  const exported = new Set<string>();
  for (const [, name] of body.matchAll(/^export (?:const|function) (\w+)/gm)) {
    if (exported.has(name))
      throw new CompileError(
        `${game}: "${name}" names a technique and one of the module's own exports: rename the technique`,
      );
    exported.add(name);
  }
}

const quoted = (xs: readonly string[]): string =>
  xs.length === 0 ? "never" : xs.map((id) => JSON.stringify(id)).join(" | ");

/** What the ladder's part of a module is written from. */
interface LadderParts {
  readonly json: DescriptionJson;
  readonly d: Description;
  readonly env: Env;
  readonly own: readonly Technique[];
  readonly compiled: readonly CompiledEntry[];
  readonly stepVoice: string;
}

/** The module's space, its techniques by how each is run, their steps and
 * words, and the ladder with its tiers. */
function ladderBlock(g: LadderParts): string[] {
  const { json, d, env, own } = g;
  const ids = d.techniques.filter((t) => t.on === null).map((t) => t.id);
  // A technique a variation adds runs only on a board the variation is on.
  const addedBy = new Map<string, string>();
  for (const [name, v] of Object.entries(json.variations ?? {}))
    for (const t of v.add?.techniques ?? [])
      addedBy.set("use" in t ? t.use : t.id, name);
  return [
    ...spaceBlock(json, env, d.json.space, env.boxes),
    "/** Every technique a rung runs, by id: the description's, in its order. */",
    `export type LadderId = ${quoted(ids)};`,
    "",
    ...(json.words === undefined
      ? []
      : [
          "/** The game's nouns, which the engine's hint words read. */",
          `export const WORDS = ${JSON.stringify(json.words)} as const;`,
          "",
        ]),
    ...(d.rulesOut === null
      ? []
      : [
          "/** What a placement rules out at a glance: the preference's words, and the",
          " * techniques whose conclusions a placement brings. */",
          `export const RULES_OUT = ${JSON.stringify(d.rulesOut)} as const;`,
          "",
        ]),
    ...stepsBlock(d.steps, own, json.words ?? null, g.stepVoice),
    ...saysBlock(own),
    ...onCellBlock(d, addedBy),
    ...techniquesTable(json, g.compiled),
    ...rungsTable(json, d, addedBy),
    ...tiersBlock(json, d),
  ];
}

/** The techniques run as a value is placed, and as one is struck. */
function onCellBlock(d: Description, addedBy: ReadonlyMap<string, string>): string[] {
  const placing = d.techniques.filter((t) => t.on === "place").map((t) => t.id);
  const striking = d.techniques.filter((t) => t.on === "strike").map((t) => t.id);
  const onCellEntry = (id: string): string => {
    const by = addedBy.get(id);
    const fields = [
      `id: ${JSON.stringify(id)}`,
      ...(by === undefined ? [] : [`variation: ${JSON.stringify(by)}`]),
    ];
    return `  { ${fields.join(", ")} },`;
  };
  return [
    "/** Every technique run as each value is placed, by id. */",
    `export type PlacingId = ${quoted(placing)};`,
    "",
    "/** The techniques run as each value is placed, in the description's order,",
    " * each with the variation that adds it where one does. */",
    "export const placing: readonly { id: PlacingId; variation?: string }[] = [",
    ...placing.map(onCellEntry),
    "];",
    "",
    "/** Every technique run as a value is struck from a cell, by id. */",
    `export type StrikingId = ${quoted(striking)};`,
    "",
    "/** The techniques run as a value is struck from a cell, in the",
    " * description's order, each with the variation that adds it where one",
    " * does. */",
    "export const striking: readonly { id: StrikingId; variation?: string }[] = [",
    ...striking.map(onCellEntry),
    "];",
    "",
  ];
}

/** The `techniques` table: each own technique's function and what the
 * engine reads of it. */
function techniquesTable(
  json: DescriptionJson,
  compiled: readonly CompiledEntry[],
): string[] {
  const fill = json.play !== undefined;
  return [
    "/** Each of the description's own techniques, by id, and whether it reads",
    " * what the board deals: the engine runs each on the board's clues where it",
    " * does (`describedLadder`). A fill game's names the bindings of a firing",
    " * that name a clue it reads: an element's, with the kinds placed there, or",
    " * a clue's index by its kind; the terms its firings say that name slots,",
    " * which it marks off the grid, and those that name a clue, by its kind,",
    " * which it marks where the clue is drawn;",
    " * the kind of rule it was placed as; whether it leads, placing with no",
    " * notes read; whether its steps strike a value each, or a cell each; and",
    " * its one rung, where that is not its id. */",
    "export const techniques = {",
    ...compiled.map(
      (c) =>
        `  ${c.id}: { dealt: ${c.clues}, run: ${c.id}${
          fill ? `, reads: ${JSON.stringify(c.reads)}` : ""
        }${!fill || c.slotTerms.length === 0 ? "" : `, slotTerms: ${JSON.stringify(c.slotTerms)}`}${
          !fill || Object.keys(c.clueTerms).length === 0
            ? ""
            : `, clueTerms: ${JSON.stringify(c.clueTerms)}`
        }${
          !fill || Object.keys(c.clueMarks).length === 0
            ? ""
            : `, clueMarks: ${JSON.stringify(c.clueMarks)}`
        }${!fill || noteMarkOf(json) === null ? "" : walkOf(c)} },`,
    ),
    "} as const;",
    "",
  ];
}

/** The `ladder` table: each rung's tier and the bounds it runs within. */
function rungsTable(
  json: DescriptionJson,
  d: Description,
  addedBy: ReadonlyMap<string, string>,
): string[] {
  return [
    "/** The ladder: each technique's tier, on its scale where that is not the",
    " * description's tiers, the least cap it runs at where that is above its",
    " * tier, the cap from which it no longer runs where it has one, the most",
    " * times a board of its tier fires it where that is bounded, where a",
    " * hint's walk asks it where that is not with the others, and the",
    " * variation that adds it where one does, in the order the description",
    " * lists them, a variation's before the first of a higher tier. */",
    'export const ladder: readonly { id: LadderId; name: string; tier: number; scale?: string; from?: number; until?: number; most?: number; asked?: "first" | "last"; variation?: string }[] = [',
    ...rungOrder(
      d.techniques.filter((t) => t.on === null),
      addedBy,
    ).map((t) => {
      const by = addedBy.get(t.id);
      // Check & save names a move by the technique that made it.
      if (t.name === null)
        blaming(t, () => {
          throw new CompileError(
            `${json.game} ${t.id}: no name (\`names\`, by its id or a rung)`,
          );
        });
      const fields = [
        `id: ${JSON.stringify(t.id)}`,
        `name: ${JSON.stringify(t.name)}`,
        `tier: ${t.tier}`,
        ...(t.scale === null ? [] : [`scale: ${JSON.stringify(t.scale)}`]),
        ...(t.from === null ? [] : [`from: ${t.from}`]),
        ...(t.until === null ? [] : [`until: ${t.until}`]),
        ...(t.most === null ? [] : [`most: ${t.most}`]),
        ...(t.asked === null ? [] : [`asked: ${JSON.stringify(t.asked)}`]),
        ...(by === undefined ? [] : [`variation: ${JSON.stringify(by)}`]),
      ];
      return `  { ${fields.join(", ")} },`;
    }),
    "];",
    "",
  ];
}

/** The technique names a player reads, and the tiers of each scale. */
function tiersBlock(json: DescriptionJson, d: Description): string[] {
  const scales = Object.entries(d.json.scales ?? {});
  return [
    ...(json.names === undefined
      ? []
      : [
          "/** What a player calls each technique, by its id or a rung: a plan's",
          " * own rungs are named here too. */",
          `export const NAMES = ${JSON.stringify(json.names)} as const;`,
          "",
        ]),
    `/** The description's tiers, by name. */`,
    `export const tiers: readonly string[] = ${JSON.stringify(d.tiers)};`,
    "",
    "/** Each tier's index, by its name in lower case: the one way code names a",
    " * tier, so a tier the description does not have is a type error. */",
    `export const TIER: ${indexType(d.tiers)} = ${JSON.stringify(tierIndices(d.tiers, "tiers"))};`,
    ...(scales.length === 0
      ? []
      : [
          "",
          "/** Its other scales' tiers, by scale. */",
          `export const scales: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(Object.fromEntries(scales))};`,
          "",
          "/** Each of its other scales' tiers' index, by scale and then by the",
          " * tier's name in lower case, as {@link TIER} has the tiers'. */",
          `export const SCALE: { ${scales.map(([n, ts]) => `readonly ${n}: ${indexType(ts)}`).join("; ")} } = ${JSON.stringify(Object.fromEntries(scales.map(([n, ts]) => [n, tierIndices(ts, n)])))};`,
        ]),
  ];
}

/** What the walk of a board's notes reads of a technique, past its entry's
 * own: the kind of rule it was placed as, whether it leads, whether its steps
 * strike a value each or a cell each or place its values in one, whether it
 * concludes a truth alone, and its one rung where that is not its id. */
function walkOf(c: {
  kind: string | null;
  leads: boolean;
  byValue: boolean;
  byCell: boolean;
  whole: boolean;
  check: boolean;
  rung: string | null;
}): string {
  return `${c.kind === null ? "" : `, kind: ${JSON.stringify(c.kind)}`}${c.check ? ", check: true" : ""}${
    c.leads ? ", leads: true" : ""
  }${c.byValue ? ", byValue: true" : ""}${c.byCell ? ", byCell: true" : ""}${
    c.whole ? ", whole: true" : ""
  }${c.rung === null ? "" : `, rung: ${JSON.stringify(c.rung)}`}`;
}

/** The type of {@link tierIndices}' record: its names fixed and its indices
 * `number`, since a literal `0` would type a parameter defaulted to the
 * easiest tier as accepting no other. */
function indexType(names: readonly string[]): string {
  return `{ ${names.map((n) => `readonly ${n.toLowerCase()}: number`).join("; ")} }`;
}

/** Each tier's index on `scale`, by its name in lower case, which is how code
 * reads it. */
function tierIndices(names: readonly string[], scale: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [i, name] of names.entries()) {
    const key = name.toLowerCase();
    if (!/^[a-z]+$/.test(key))
      throw new CompileError(`${scale}: tier "${name}" is not one word of letters`);
    if (key in out) throw new CompileError(`${scale}: two tiers are named "${name}"`);
    out[key] = i;
  }
  return out;
}

/** What the parts of an answer check are written into, and read against. */
interface AnswerWriter {
  readonly env: Env;
  readonly measured: (e: Expr) => Expr;
  readonly scope: Map<string, Val>;
  readonly out: Out;
  readonly readsClues: { yes: boolean };
}

/** Every cell of the answer holds a value of its domain. A domain that is
 * the same for every cell is made once, before the loop, and is in scope
 * after it. */
function emitAnswerDomain(d: Description, w: AnswerWriter): void {
  const { env, scope, out } = w;
  out.open(`for (const cell of ${answerSet(env)}) {`);
  out.emit("const held = g[cell];");
  if (env.cellDomain) {
    w.readsClues.yes = true;
    out.emit(
      env.wide
        ? "if (!(held > 0 && domainHolds(sp, cl, cell, held))) return false;"
        : "if (!(held > 0 && (domainOf(sp, cl, cell) >> held) & 1)) return false;",
    );
    out.close();
    return;
  }
  const at = new Out(1);
  const dom = compileExpr(w.measured(d.domain), scope, env, at);
  if (!isMask(dom.sort)) throw new CompileError("the domain is not a set of values");
  out.emit("if (!(held > 0 && (_domain >> held) & 1)) return false;");
  out.close();
  out.entries.unshift(...at.entries, {
    indent: 1,
    text: `const _domain = ${dom.code};`,
  });
  scope.set("domain", { code: "_domain", sort: setOf(NUM) });
}

/** What a clue's meaning reads of clue `k` of `kind`, bound in the loop over
 * the kind's clues, which this opens. */
function openClues(
  kind: string,
  means: Expr,
  sorts: ClueKind,
  w: AnswerWriter,
): [string, Val][] {
  const { out } = w;
  const k = Out.fresh("_k");
  const at = Out.fresh("_at");
  const v = Out.fresh("_v");
  const per = sorts.per ? Out.fresh("_per") : "";
  out.open(
    `for (let ${k} = 0; ${k} < cl.${kind}.${sorts.fields ? "n" : "at.length"}; ${k}++) {`,
  );
  // A clue at the board is `k` in its meaning, its fields read of it.
  if (sorts.fields) return [["k", { code: k, sort: elem(`clue ${kind}`) }]];
  if (sorts.per) {
    w.env.used.add("perElement");
    w.env.used.add("perValue");
    out.emit(`const ${at} = perElement(cl.${kind}.at[${k}]);`);
    out.emit(`const ${per} = perValue(cl.${kind}.at[${k}]);`);
    out.emit(`const ${v} = cl.${kind}.v[${k}];`);
  } else {
    out.emit(`const ${at} = cl.${kind}.at[${k}];`);
    // A clue whose place is the whole of what it says (a block) has a value
    // its meaning never reads.
    if (reads(means, "v"))
      out.emit(`const ${v} = cl.${kind}.${sorts.list ? "lists" : "v"}[${k}];`);
  }
  return [
    ["at", { code: at, sort: sorts.at }],
    ["v", { code: v, sort: sorts.v }],
    ...(sorts.per ? [["per", { code: per, sort: NUM }] as [string, Val]] : []),
  ];
}

/** Each dealt clue of `kind` is true of the answer. */
function emitClueMeaning(
  kind: string,
  c: { readonly means: Expr },
  w: AnswerWriter,
): void {
  // A clue that says nothing of the answer itself (Signpost's arrow, which
  // the domain reads) holds of any.
  if (c.means.k === "name" && c.means.name === "true") return;
  w.readsClues.yes = true;
  const own = openClues(kind, c.means, needAt(w.env.clues, kind, "the clue kind"), w);
  const means = compileExpr(
    w.measured(c.means),
    new Map([...w.scope, ...own]),
    w.env,
    w.out,
  );
  expect(means, "bool", `clue ${kind}`);
  w.out.emit(`if (!(${means.code})) return false;`);
  w.out.close();
}

/**
 * The answer check: whether a whole grid, a value a cell and 0 where it has
 * none, is an answer to the board `cl` deals. Every cell holds a value of its
 * domain, and the shape, the rules and each dealt clue's meaning hold of it.
 * A rule a variation adds holds only where the board has the variation on,
 * as a technique a variation adds runs only there; a clue kind or partition
 * a variation adds is dealt empty where it is off.
 */
function answerCheck(json: DescriptionJson, d: Description, env: Env): string[] {
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const cenv: Env = {
    ...env,
    answer: { repeats: d.repeat !== null },
    readsClues,
    scratch,
    memo: false,
    hoist: null,
    boardRoot: null,
    epoch: null,
    concluding: false,
  };
  const out = new Out(1);
  // A check reads a whole grid it never changes, so what a rule binds is
  // made once where it is bound: a set of edges is joined into groups there,
  // not walked again from each square (Rectangles' shape).
  cenv.hoist = {
    root: out.slot(0),
    loops: 0,
    marks: true,
    projections: new Map(),
  };
  cenv.boardRoot = cenv.hoist.root;
  // A board of cells alone is measured in nothing.
  const { grid } = json.space;
  const measured = grid === undefined ? (e: Expr) => e : measuredBy(grid);
  const scope = new Map<string, Val>();
  emitAnswerDomain(d, { env: cenv, measured, scope, out, readsClues });
  if (d.repeat !== null) {
    const value = compileExpr(measured(d.repeat.value), scope, cenv, out);
    const times = compileExpr(measured(d.repeat.times), scope, cenv, out);
    out.emit(`const _repeat = ${value.code};`);
    out.emit(`const _times = ${times.code};`);
  }
  const rules = ruleList(json);
  for (const { src, name, on } of rules) {
    if (on !== null) out.open(`if (variations.includes(${JSON.stringify(on)})) {`);
    const v = compileExpr(measured(src), scope, cenv, out);
    expect(v, "bool", `rule ${name}`);
    out.emit(`if (!(${v.code})) return false;`);
    if (on !== null) out.close();
  }
  for (const [kind, c] of d.clueKinds)
    emitClueMeaning(kind, c, { env: cenv, measured, scope, out, readsClues });
  out.emit("return true;");
  const params = [
    "g: ArrayLike<number>",
    "sp: GridSpace",
    ...(readsClues.yes ? ["cl: Dealt"] : []),
    ...(rules.some((r) => r.on !== null) ? ["variations: readonly string[]"] : []),
  ];
  return [
    "/** Whether `g`, a value a cell and 0 where it has none, is an answer to the",
    " * board: every cell a value of its domain, and every rule and dealt clue",
    " * true of it, a variation's rules where `variations` has it on. */",
    `export function isAnswer(${params.join(", ")}): boolean {`,
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    "}",
  ];
}

/** The shape and the rules, each with the name a violation reports it by: a
 * variation's own rules, each after the description's. */
function ruleList(
  json: DescriptionJson,
): { src: Expr; name: string; on: string | null }[] {
  return [
    ...(json.shape ?? []).map((src, i) => ({ src, name: `shape.${i}`, on: null })),
    ...Object.entries(json.rules ?? {}).map(([name, src]) => ({ src, name, on: null })),
    ...Object.entries(json.variations ?? {}).flatMap(([on, v]) => [
      ...(v.add?.shape ?? []).map((src, i) => ({ src, name: `${on}.shape.${i}`, on })),
      ...Object.entries(v.add?.rules ?? {}).map(([name, src]) => ({
        src,
        name: `${on}.${name}`,
        on,
      })),
    ]),
  ];
}

/** The statements the rules imply, said so a breach shows on a board still
 * being filled: the violation check's alone. The answer check and the
 * soundness checker would gain nothing from them but their cost. */
function impliedList(json: DescriptionJson): { src: Expr; name: string; on: null }[] {
  return Object.entries(json.implied ?? {}).map(([name, src]) => ({
    src,
    name,
    on: null,
  }));
}

/** A breach label's text, its `{term}`s parsed and the rest as written. */
function labelText(says: string): LabelSource["says"] {
  return says
    .split(/(\{[^{}]*\})/)
    .filter((p) => p !== "")
    .map((p) => {
      if (!p.startsWith("{")) return p;
      const term = p.slice(1, -1);
      return term.startsWith("numeral ")
        ? { numeral: parse(term.slice("numeral ".length)) }
        : parse(term);
    });
}

/** The lines that make `_domain`, the domain every element has, for a check
 * that reads a whole grid; null where it is no mask. */
function wholeDomain(
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] | null {
  return Out.own("_domain", () => {
    const at = new Out(0);
    const answer = { ...env, answer: { repeats: false } };
    const dom = compileExpr(measured(d.domain), new Map(), answer, at);
    return isMask(dom.sort) ? [...at.text(), `const _domain = ${dom.code};`] : null;
  });
}

/** The violation check (`compile-violations.ts`) over the same statements
 * as {@link answerCheck}, and those they imply. */
function violationsOf(json: DescriptionJson, d: Description, env: Env): string[] {
  const { grid } = json.space;
  const measured = grid === undefined ? (e: Expr) => e : measuredBy(grid);
  const whole = env.cellDomain ? null : wholeDomain(d, env, measured);
  const domain = env.cellDomain
    ? { mask: "domainOf", lines: [] }
    : whole === null
      ? null
      : { mask: "_domain", lines: whole };
  // A scored row is true of the answer and says nothing against the cells,
  // which hold no row: it is no live error.
  const clueMeanings = [...d.clueKinds]
    .filter(([kind]) => json.clues?.[kind]?.probed?.row === undefined)
    .filter(([, c]) => !(c.means.k === "name" && c.means.name === "true"))
    .map(([kind, c]) => ({
      kind,
      means: c.means,
      sorts: needAt(env.clues, kind, "the clue kind"),
      readsV: reads(c.means, "v"),
    }));
  const statements = [...ruleList(json), ...impliedList(json)];
  for (const name of Object.keys(json.breaches ?? {}))
    if (!statements.some((s) => s.name === name))
      throw new CompileError(`breaches: ${name} names no rule or implied statement`);
  const probed = probedKinds(json);
  const waits = clueMeanings
    .filter((m) => probed.includes(m.kind))
    .flatMap((m) => waitsCheck(m.kind, m.means, m.sorts, { ...env, answer: null }));
  const parsed = statements.map((r) => ({
    name: r.name,
    expr: r.src,
    on: r.on,
    labels:
      json.breaches?.[r.name]?.map((l) => ({
        at: l.at,
        place: l.place,
        says: labelText(l.says),
      })) ?? null,
  }));
  const check = violationCheck(
    { statements: parsed, clueMeanings },
    domain,
    measured,
    d.repeat,
    { ...env, answer: { repeats: d.repeat !== null } },
    { mark: markRead(json, env), narrowed: narrowsAnswer(json) },
  );
  return [...check, ...waits];
}

/**
 * The mark the violation check reads, where its term reads the answer
 * through one definition at its element (Tracks' `drawn(at)`), or `null`.
 */
function markRead(json: DescriptionJson, env: Env): MarkRead | null {
  const m = edgeMarkOf(json);
  if (m === null || (m.sort !== "cell" && m.sort !== "edge")) return null;
  const of = m.of;
  const calls: Expr[] = [];
  const visit = (x: unknown): void => {
    if (Array.isArray(x)) for (const y of x) visit(y);
    else if (x !== null && typeof x === "object") {
      const e = x as Expr;
      if (e.k === "call" && env.defs.has(e.fn)) calls.push(e);
      else for (const y of Object.values(x)) visit(y);
    }
  };
  visit(of);
  const at: Expr = { k: "name", name: "at" };
  if (calls.length !== 1) return null;
  const [call] = calls;
  if (call.k !== "call" || JSON.stringify(call.args) !== JSON.stringify([at]))
    return null;
  const ofDef = JSON.parse(
    JSON.stringify(of).replaceAll(
      JSON.stringify(call),
      JSON.stringify({ k: "name", name: "_d" }),
    ),
  ) as Expr;
  return { def: call.fn, sort: m.sort, of, ofDef };
}

/**
 * A formula with the space's own measures read off the grid: where the
 * description measures its grid in a term of other sizes (Solo's `c * r`),
 * that term is the grid's width or height.
 */
function measuredBy(grid: { w: Expr; h: Expr }): (e: Expr) => Expr {
  const w = JSON.stringify(grid.w);
  const h = JSON.stringify(grid.h);
  const go = (e: Expr): Expr => {
    // A grid one cell high is measured in no term: a 1 is a 1.
    if (e.k === "num") return e;
    const s = JSON.stringify(e);
    if (s === w) return { k: "name", name: "w" };
    if (s === h) return { k: "name", name: "h" };
    const opt = (x: Expr | null): Expr | null => (x === null ? null : go(x));
    const binders = (bs: readonly Binder[]): Binder[] =>
      bs.map((b) => ({ ...b, of: go(b.of), where: opt(b.where) }));
    switch (e.k) {
      case "name":
        return e;
      case "call":
        return { ...e, args: e.args.map(go) };
      case "set":
        return { ...e, elems: e.elems.map(go) };
      case "size":
      case "not":
      case "neg":
        return { ...e, of: go(e.of) };
      case "bin":
        return { ...e, a: go(e.a), b: go(e.b) };
      case "with":
        return { ...e, cell: go(e.cell), value: go(e.value), body: go(e.body) };
      case "quant":
        return { ...e, binders: binders(e.binders), body: go(e.body) };
      case "agg":
        return {
          ...e,
          binders: binders(e.binders),
          where: opt(e.where),
          term: opt(e.term),
        };
    }
  };
  return go;
}

/**
 * Where the answer's domain is a cell's (it reads `c`, as Seismic's is its
 * area's numbers), the function the engine seeds each cell's candidates
 * from, and `domain` alone is then refused in a technique; nothing where it
 * is the board's.
 */
function cellDomain(
  domain: Expr,
  env: Env,
  sizes: Readonly<Record<string, unknown>>,
): string[] {
  if (env.wide) return wideDomain(domain, env);
  const names = new Set<string>();
  freeNames(domain, names, new Set());
  // Solo's board is measured in a `c`, which is no cell.
  if (!names.has("c") || "c" in sizes) return [];
  env.cellDomain = true;
  const out = new Out(1);
  // `c` is an element of the answer's sort: a cell, or an edge.
  const scope = new Map<string, Val>([
    ["c", { code: "v_c", sort: elem(env.answerSort) }],
  ]);
  const v = compileExpr(domain, scope, env, out);
  if (!isMask(v.sort)) throw new CompileError("the domain is not a set of values");
  const cl = env.readsClues.yes ? "cl: Dealt, " : "_cl: Dealt, ";
  env.readsClues.yes = false;
  const body = [...out.text(), `  return ${v.code};`];
  const sp = body.some((l) => /\bsp\b/.test(l)) ? "sp" : "_sp";
  return [
    "",
    "/** The values each cell may hold, by cell: its domain. */",
    `export function domainOf(${sp}: GridSpace, ${cl}v_c: number): number {`,
    ...body,
    "}",
  ];
}

/** The ends of a wide domain's range, its element's name and what filters it. */
function wideRange(domain: Expr): {
  readonly ends: readonly Expr[];
  readonly d: string;
  readonly where: Expr | null;
} {
  let range: Expr = domain;
  let d = "d";
  let where: Expr | null = null;
  if (domain.k === "agg" && domain.fn === "set" && domain.binders.length === 1) {
    const [bnd] = domain.binders;
    const term = domain.term;
    if (
      bnd.kind !== "in" ||
      (term !== null && !(term.k === "name" && term.name === bnd.name))
    )
      throw new CompileError(
        "a wide domain is `range(a, b)` or `{d in range(a, b) where P}`",
      );
    range = bnd.of;
    d = bnd.name;
    where = bnd.where ?? domain.where;
  }
  if (range.k !== "call" || range.fn !== "range" || range.args.length !== 2)
    throw new CompileError(
      "a wide domain is `range(a, b)` or `{d in range(a, b) where P}`",
    );
  return { ends: range.args, d, where };
}

/**
 * A wide domain, which no mask holds, as whether cell `c` may hold `d`: the
 * domain is `range(a, b)` or `{d in range(a, b) where P}`, so the engine
 * seeds each cell by asking it of every value. Always a cell's, so `domain`
 * alone is refused in a technique.
 */
function wideDomain(domain: Expr, env: Env): string[] {
  const { ends, d, where } = wideRange(domain);
  env.cellDomain = true;
  // The range's top alone, which bounds the values the marks have room for.
  const top = new Out(1);
  const most = compileExpr(
    ends[1],
    new Map<string, Val>([["c", { code: "v_c", sort: elem(env.answerSort) }]]),
    env,
    top,
  );
  expect(most, "num", "range");
  const topCl = env.readsClues.yes ? "cl: Dealt, " : "_cl: Dealt, ";
  env.readsClues.yes = false;
  const topBody = [...top.text(), `  return ${most.code};`];
  const out = new Out(1);
  const scope = new Map<string, Val>([
    ["c", { code: "v_c", sort: elem(env.answerSort) }],
    [d, { code: "v_d", sort: NUM }],
  ]);
  const [a, b] = ends.map((x) => {
    const t = once(compileExpr(x, scope, env, out), out);
    expect(t, "num", "range");
    return t.code;
  });
  out.emit(`if (v_d < ${a} || v_d > ${b}) return false;`);
  const p = where === null ? null : compileExpr(where, scope, env, out);
  if (p !== null) expect(p, "bool", "where");
  const cl = env.readsClues.yes ? "cl: Dealt, " : "_cl: Dealt, ";
  env.readsClues.yes = false;
  const body = [...out.text(), `  return ${p === null ? "true" : p.code};`];
  const spOf = (lines: readonly string[]) =>
    lines.some((l) => /\bsp\b/.test(l)) ? "sp" : "_sp";
  return [
    "",
    "/** The domain passes what a mask holds. */",
    "export const wideDomain = true;",
    "",
    "/** Whether cell `v_c` may hold `v_d`: its domain. */",
    `export function domainHolds(${spOf(body)}: GridSpace, ${cl}${body.some((l) => /\bv_c\b/.test(l)) ? "v_c" : "_c"}: number, v_d: number): boolean {`,
    ...body,
    "}",
    "",
    "/** The most cell `v_c` may hold. */",
    `export function domainMost(${spOf(topBody)}: GridSpace, ${topCl}${topBody.some((l) => /\bv_c\b/.test(l)) ? "v_c" : "_c"}: number): number {`,
    ...topBody,
    "}",
    "",
    "/** A wide domain is no mask: `domainHolds` answers for it. */",
    "export function domainOf(_sp: GridSpace, _cl: Dealt, _c: number): number {",
    '  throw new Error("a wide domain is no mask");',
    "}",
  ];
}

export { HEADER };

function markedSortsLines(own: readonly Technique[]): string[] {
  const marked = own
    .flatMap((t) => t.says?.variants ?? [])
    .flatMap((v) => v.marks)
    .flatMap((m) => (m.sort === null || m.sort === "cell" ? [] : [m.sort]));
  const sorts = [...new Set(marked)].sort();
  if (sorts.length === 0) return [];
  return [
    "/** The sorts besides squares a step's words mark, each drawn where it lies. */",
    `export const MARKED_SORTS: readonly string[] = ${JSON.stringify(sorts)};`,
    "",
  ];
}

/** What a firing of each technique that says anything says, and the tables
 * of its kinds, terms and marks a step reads. */
function saysBlock(own: readonly Technique[]): string[] {
  if (!own.some((t) => t.says !== null)) return [];
  return [
    "/** What a firing of each technique that says anything says, by id. */",
    "export interface SaysById {",
    ...own
      .filter((t) => t.says !== null)
      .map((t) => `  ${t.id}: ${capitalized(t.id)}Says;`),
    "}",
    "",
    "/** The kinds of step a firing can be: a technique's id, and for one whose",
    " * `says` has arms, `<id>.<arm>` for each. */",
    `export const SAYS_KINDS = ${JSON.stringify(
      own.flatMap((t) =>
        t.says === null
          ? []
          : t.says.variants.map((v) => (v.name === null ? t.id : `${t.id}.${v.name}`)),
      ),
    )} as const;`,
    "",
    ...statedTable(own),
    ...markedSortsLines(own),
    ...(own.some((t) => t.says?.each)
      ? [
          "/** The techniques whose step is made for each square the firing decides. */",
          `export const SAYS_EACH: readonly (keyof SaysById)[] = ${JSON.stringify(
            own.filter((t) => t.says?.each).map((t) => t.id),
          )};`,
          "",
        ]
      : []),
    ...(own.some(spells)
      ? [
          "/** The terms of each technique's firing that are words a spelled clue's",
          " * records spell, which a step's reference marks. */",
          `export const SAYS_SPELLS: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(
            Object.fromEntries(own.filter(spells).map((t) => [t.id, spelledTerms(t)])),
          )};`,
          "",
        ]
      : []),
    ...(own.some((t) => t.says?.legs)
      ? [
          "/** The techniques whose later squares' steps continue the first (a subset of",
          " * `SAYS_EACH`). */",
          `export const SAYS_LEGS: readonly (keyof SaysById)[] = ${JSON.stringify(
            own.filter((t) => t.says?.legs).map((t) => t.id),
          )};`,
          "",
        ]
      : []),
  ];
}

/** The space's units, the variation that adds each it adds, its partition
 * and how the blocks are cut, and its edges' geometry. */
function spaceBlock(
  json: DescriptionJson,
  env: Env,
  space: SpaceJson,
  boxes: string | null,
): string[] {
  // Read before any variation: a ruleset that deals the partition (Solo's
  // Jigsaw) leaves the formula every other board cuts it by.
  const boxBlocks = blocksOf(json, boxes);
  const dealtBy = boxBlocks === null ? null : boxesDealtBy(json, env);
  // A unit a variation adds is a unit only of a board it is on.
  const unitVariations = Object.fromEntries(
    Object.entries(json.variations ?? {}).flatMap(([name, v]) =>
      (v.add?.space?.units ?? []).map((u) => [u, name]),
    ),
  );
  return [
    "/** The units no value repeats in, in the description's order: the",
    " * engine builds the space from them. */",
    `export const units: readonly string[] = ${JSON.stringify(space.units)};`,
    "",
    ...(Object.keys(unitVariations).length === 0
      ? []
      : [
          "/** The variation that adds each unit it adds: a board has the unit",
          " * only where it is on. */",
          `export const unitVariations = ${JSON.stringify(unitVariations)} as const;`,
          "",
        ]),
    ...(boxes === null
      ? []
      : boxBlocks === null
        ? [
            "/** The partition among the units, which every board deals. */",
            `export const boxes = ${JSON.stringify({ name: boxes })} as const;`,
            "",
          ]
        : [
            "/** The partition among the units, cut into blocks this wide and tall,",
            " * each a number or a size the params give, where the board deals none:",
            " * one the variation `dealtBy` is on deals it. */",
            `export const boxes = ${JSON.stringify({ name: boxes, blocks: boxBlocks, ...(dealtBy === null ? {} : { dealtBy }) })} as const;`,
            "",
          ]),
    ...(space.edges === "king"
      ? [
          "/** A diagonal neighbor is across an edge too: the engine builds the",
          " * space's edges by it. */",
          'export const edgeGeometry = "king";',
          "",
        ]
      : []),
  ];
}

/** The interface of what the board deals: its partitions, its clues and the
 * sizes read that the grid does not give; nothing where it deals none and has
 * no deal to say so of. */
function dealtBlock(
  json: DescriptionJson,
  clues: ReadonlyMap<string, ClueKind>,
  dealtParts: readonly string[],
  sizes: readonly string[],
  boxes: string | null,
  squares: string | null,
): string[] {
  if (clues.size + dealtParts.length + sizes.length === 0)
    return json.deal === undefined
      ? []
      : [
          "/** The board deals nothing a rule or a technique names. */",
          "export type Dealt = Readonly<Record<string, never>>;",
          "",
        ];
  return [
    "/** What the board deals: its partitions by name, its clues by kind, and",
    " * the sizes a technique or the rules read that the grid does not give. */",
    // A type and not an interface: the engine reads it as a record by kind,
    // which an interface, having no index signature, is not.
    "export type Dealt = {",
    // A partition a ruleset deals in place of a formula's (Solo's
    // jigsaw blocks) is dealt only on a board of that ruleset.
    ...dealtParts.map((r) =>
      r === boxes && !isName(json.space.regions?.[r] ?? null, "dealt")
        ? `  ${r}?: Partition;`
        : r === squares
          ? `  ${r}: Squares;`
          : `  ${r}: Partition;`,
    ),
    ...[...clues].map(
      ([k, c]) =>
        `  ${k}: ${c.fields ? recordsType(c.fields) : c.list ? "ListClues" : "ClueList"};`,
    ),
    ...sizes.map((n) => `  ${n}: number;`),
    "};",
    "",
  ];
}
