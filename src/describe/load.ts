/**
 * Reading a `*.description.yaml`: the one loader `npm run describe`, the help
 * build, the tests and the research tools share. Nothing the app bundles
 * imports it, so neither parser ships.
 */

import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import { LineCounter, parseDocument } from "yaml";
import { parseClause } from "../language/clause-notation.ts";
import { type Clause, isClause } from "../language/narration.ts";
import schema from "./description.schema.json" with { type: "json" };
import { type DescriptionFile, type DescriptionJson, isFormal } from "./description.ts";
import {
  DescriptionError,
  gather,
  parsedFrom,
  type Source,
  type SourceError,
  textOf,
  throwAll,
  written,
} from "./errors.ts";
import {
  type Binder,
  children,
  type Expr,
  FormulaError,
  isTree,
  parseBinders,
  parse as parseFormula,
} from "./expr.ts";
import { expandKind, KindError } from "./kinds.ts";
import { ENGINE_PHRASES, VerdictError, withVerdicts } from "./rival-verdicts.ts";

const PARSERS = { formula: parseFormula, binders: parseBinders, clause: parseClause };

/** What one walk of a description parses: its formulas as the file is read,
 * and its clauses last, once the loader has rewritten them as text. */
type Parsing = ReadonlySet<keyof typeof PARSERS>;
const FORMULAS: Parsing = new Set(["formula", "binders"]);
const CLAUSES: Parsing = new Set(["clause"]);

const ajv = new Ajv2020({ allErrors: true });
// What `schema-types.ts` and `treesOf` read, and no rule of their own.
ajv.addKeyword("tsType");
ajv.addKeyword("parsed");
const validate = ajv.compile(schema);

// A branch compiled alone lacks the `type` its parent states, which strict
// mode would warn of at each.
const branchAjv = new Ajv2020({ strict: false });
branchAjv.addKeyword("tsType");
branchAjv.addKeyword("parsed");
branchAjv.addSchema(schema);

/** A node of the schema, as far as the walk to its `parsed` strings reads it. */
interface Node {
  $ref?: string;
  parsed?: keyof typeof PARSERS;
  oneOf?: Node[];
  anyOf?: Node[];
  allOf?: Node[];
  if?: Node;
  then?: Node;
  else?: Node;
  properties?: Record<string, Node>;
  patternProperties?: Record<string, Node>;
  additionalProperties?: Node | boolean;
  items?: Node | boolean;
  prefixItems?: Node[];
}

/** The schema's node at the JSON pointer `ref`. */
function nodeAt(ref: string): Node {
  let node: unknown = schema;
  for (const step of ref.slice(2).split("/"))
    node = (node as Record<string, unknown>)[step];
  return node as Node;
}

/** `data` as its file states it, for a branch to be tried against: each tree
 * a string again, and nothing a kind planted. */
const asStated = (data: unknown): unknown =>
  data === undefined
    ? data
    : JSON.parse(
        JSON.stringify(data, (key, v: unknown) =>
          isTree(v) || isBinders(v) || isClause(v) ? "x" : unplanted(key, v),
        ),
      );

const isBinders = (v: unknown): boolean =>
  Array.isArray(v) && v.length > 0 && v.every((b) => isTree((b as Binder | null)?.of));

/** Whether the node at `ref` admits `data`. */
function admits(ref: string, data: unknown): boolean {
  const branch = branchAjv.getSchema(`${schema.$id}${ref}`);
  if (branch === undefined) throw new Error(`no schema at ${ref}`);
  return branch(data) === true;
}

/** A node of the schema, and where in it. */
type At = readonly [node: Node, ref: string];

/** The nodes `node` hands the same data on to. Of a choice's branches only
 * those that admit it, since one field may be a formula in one branch and a
 * name in another; where none admits it, all are. */
function branchesOf(node: Node, ref: string, data: unknown): At[] {
  const to = (at: string): At => [nodeAt(at), at];
  const out: At[] = node.$ref === undefined ? [] : [to(node.$ref)];
  for (const choice of ["oneOf", "anyOf"] as const) {
    const refs = node[choice]?.map((_, i) => `${ref}/${choice}/${i}`);
    if (refs === undefined) continue;
    const stated = asStated(data);
    const admitted = refs.filter((r) => admits(r, stated));
    out.push(...(admitted.length > 0 ? admitted : refs).map(to));
  }
  out.push(...(node.allOf ?? []).map((_, i) => to(`${ref}/allOf/${i}`)));
  if (node.if !== undefined) {
    const side = admits(`${ref}/if`, asStated(data)) ? "then" : "else";
    if (node[side] !== undefined) out.push(to(`${ref}/${side}`));
  }
  return out;
}

/** The nodes of an array's elements, by index. */
function elementsOf(node: Node, ref: string, data: unknown[]): [number, At][] {
  return data.flatMap((_, i): [number, At][] => {
    const first = node.prefixItems?.[i];
    if (first !== undefined) return [[i, [first, `${ref}/prefixItems/${i}`]]];
    return typeof node.items === "object" ? [[i, [node.items, `${ref}/items`]]] : [];
  });
}

/** The nodes of the property `k` of an object `node` states. */
function propertyOf(node: Node, ref: string, k: string): At[] {
  const out: At[] = [];
  const own = node.properties;
  if (own !== undefined && Object.hasOwn(own, k))
    out.push([own[k], `${ref}/properties/${k}`]);
  for (const [pattern, next] of Object.entries(node.patternProperties ?? {}))
    if (new RegExp(pattern, "u").test(k)) {
      const step = pattern.replaceAll("~", "~0").replaceAll("/", "~1");
      out.push([next, `${ref}/patternProperties/${encodeURIComponent(step)}`]);
    }
  if (out.length === 0 && typeof node.additionalProperties === "object")
    out.push([node.additionalProperties, `${ref}/additionalProperties`]);
  return out;
}

/** What a loader's error is about: the file, or for a test's data the name
 * it is given. */
type From = Source | string;

/** `what`, wrong with the node at `path` of the file `from`. */
function fault(
  from: From,
  path: readonly string[],
  what: string,
  inside: { readonly text: string; readonly offset: number } | null = null,
): DescriptionError {
  const error = new DescriptionError(what);
  if (typeof from !== "string") return error.at({ source: from, path }, inside);
  return new DescriptionError(`${from}: /${path.join("/")}: ${what}`);
}

/** One walk of `parseUnder`: what it parses, and what it found wrong. */
interface Walk {
  readonly parsing: Parsing;
  readonly from: From;
  readonly errors: SourceError[];
}

/** Parses, in place, each string under `holder[key]` that the node at `ref`
 * marks `parsed`, `path` naming it. */
function parseUnder(
  [node, ref]: At,
  holder: Record<string | number, unknown>,
  key: string | number,
  path: readonly string[],
  walk: Walk,
): void {
  const data = holder[key];
  if (isTree(data)) return;
  if (
    node.parsed !== undefined &&
    walk.parsing.has(node.parsed) &&
    typeof data === "string"
  ) {
    try {
      const tree = PARSERS[node.parsed](data);
      parsedFrom(tree, data);
      holder[key] = tree;
    } catch (e) {
      const inside = e instanceof FormulaError ? { text: data, offset: e.at } : null;
      walk.errors.push(fault(walk.from, path, (e as Error).message, inside));
    }
    return;
  }
  for (const next of branchesOf(node, ref, data))
    parseUnder(next, holder, key, path, walk);
  if (typeof data !== "object" || data === null) return;
  const inside = data as Record<string | number, unknown>;
  const children = Array.isArray(data)
    ? elementsOf(node, ref, data)
    : Object.keys(data).flatMap((k) =>
        propertyOf(node, ref, k).map((next): [string, At] => [k, next]),
      );
  for (const [k, next] of children)
    parseUnder(next, inside, k, [...path, String(k)], walk);
}

/** The fault a writer can act on: an error inside a branch of a `oneOf` or
 * an `if` says which field is wrong, where the branch's own error says only
 * that no branch fit. */
function deepest(errors: readonly ErrorObject[]): ErrorObject {
  const branch = new Set(["oneOf", "anyOf", "if"]);
  return (
    [...errors]
      .filter((e) => !branch.has(e.keyword))
      .sort((a, b) => b.instancePath.length - a.instancePath.length)[0] ?? errors[0]
  );
}

/** `T` with each tree also writable as the string that states it, as a
 * description's file has it and a test builds one. */
export type Written<T> = T extends Expr
  ? T | string
  : T extends Binder[]
    ? T | string
    : T extends Clause
      ? T | string
      : T extends object
        ? { [K in keyof T]: Written<T[K]> }
        : T;

/** `data`, changed in place, with each string the schema marks `parsed`, of a
 * kind in `parsing`, as the tree it states; a string that states none is added
 * to `errors` and left. Nothing here or in the rewrites copies a tree, since
 * what it was parsed from and where it was written are kept by its identity. */
function parsedAs(
  data: unknown,
  from: From,
  parsing: Parsing,
  errors: SourceError[],
): unknown {
  const root = { data };
  const walk = { parsing, from, errors };
  parseUnder([schema as unknown as Node, "#"], root, "data", [], walk);
  return root.data;
}

/** A copy of `data` with every formula and clause as the tree it states. */
export function treesOf<T>(data: Written<T>, name = "description"): T {
  const errors: SourceError[] = [];
  const formulas = parsedAs(structuredClone(data), name, FORMULAS, errors);
  const trees = parsedAs(formulas, name, CLAUSES, errors);
  throwAll(errors);
  return trees as T;
}

/** The document `text` states. */
function sourceOf(text: string, file: string): Source {
  const lines = new LineCounter();
  const doc = parseDocument(text, {
    version: "1.2",
    schema: "core",
    uniqueKeys: true,
    lineCounter: lines,
  });
  throwAll(
    doc.errors.map((e) => {
      // The position is said in front, and the excerpt after is the file's.
      const what = e.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");
      return new DescriptionError(what).atPosition(file, lines.linePos(e.pos[0]));
    }),
  );
  return { file, text, doc, lines };
}

/** Registers, for the compiler's errors and comments, where each node of the
 * loaded description was written. */
function register(node: unknown, source: Source, path: readonly string[]): void {
  if (typeof node !== "object" || node === null) return;
  const origin = { source, path };
  written(node, origin);
  if (isBinders(node))
    for (const b of node as Binder[]) {
      written(b.of, origin);
      if (b.where !== null) written(b.where, origin);
    }
  if (isTree(node) || isBinders(node)) return;
  for (const [k, v] of Object.entries(node)) register(v, source, [...path, k]);
}

/** The description `source` states, after the loader's rewrites, its formulas
 * parsed and its clauses still strings. */
function rewritten(source: Source): DescriptionFile {
  const data = source.doc.toJS() as unknown;
  valid(data, source);
  // A placement's words are whole only once laid over its kind's, so the
  // expanded file is checked again.
  const placed = withKinds(
    withGivens(withJudged(data as Written<DescriptionFile>, source), source),
    source,
  );
  if (placed !== data) valid(JSON.parse(JSON.stringify(placed), unplanted), source);
  const errors: SourceError[] = [];
  const formulas = parsedAs(
    structuredClone(placed),
    source,
    FORMULAS,
    errors,
  ) as DescriptionFile;
  throwAll(errors);
  return withPhrases(withBreaks(formulas, source), source);
}

/**
 * The description `text` states, validated against `description.schema.json`;
 * `file` names it in an error. YAML 1.2's core schema is pinned, so a prose
 * field that is the word `no` stays a string; a formula written unquoted that
 * YAML reads as a map fails as not a string, at its field.
 */
export function loadDescriptionFile(text: string, file: string): DescriptionFile {
  const source = sourceOf(text, file);
  const errors: SourceError[] = [];
  const loaded = parsedAs(rewritten(source), source, CLAUSES, errors);
  throwAll(errors);
  register(loaded, source, []);
  return loaded as DescriptionFile;
}

/** The description `text` states as the compiler receives it: after the
 * loader's rewrites, every formula a string. */
export function expandedDescription(text: string, file: string): unknown {
  return JSON.parse(
    JSON.stringify(rewritten(sourceOf(text, file)), (key, v: unknown) =>
      typeof v === "object" && v !== null && textOf(v) !== null
        ? textOf(v)
        : unplanted(key, v),
    ),
  );
}

/** A technique as `withBreaks` reads and rewrites it. */
interface Saying {
  id?: string;
  as?: string;
  for?: Binder[];
  premise?: Expr;
  says?: Record<string, unknown> & { terms?: Record<string, unknown> };
}

const cap = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());

/** What `{broke}` says for the breaks `said`: each one's words where it is the
 * one that held, and the last's otherwise. */
function brokeWords(
  said: readonly string[],
  look: ReadonlyMap<string, unknown>,
): string {
  return said
    .slice(0, -1)
    .reduceRight(
      (rest, n) => `{if broke${cap(n)}: ${look.get(n)} | ${rest}}`,
      look.get(said[said.length - 1]) as string,
    );
}

/** `v`, a technique's `says` or a part of it under `key`, with each clause's
 * `{broke}` replaced by `words`. */
function withBrokeWords(v: unknown, key: string | null, words: string): unknown {
  if (typeof v === "string")
    return key !== null && CLAUSE_KEYS.has(key) ? v.replaceAll("{broke}", words) : v;
  if (isTree(v) || isBinders(v)) return v;
  if (Array.isArray(v)) return v.map((x) => withBrokeWords(x, null, words));
  if (v === null || typeof v !== "object") return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [k, withBrokeWords(x, k, words)]),
  );
}

/** Add to `into` the definitions `e` reads, itself or through those it reads. */
function reached(e: Expr, bodies: ReadonlyMap<string, Expr>, into: Set<string>): void {
  const called = e.k === "call" ? e.fn : e.k === "name" ? e.name : null;
  const body = called === null ? undefined : bodies.get(called);
  if (called !== null && body !== undefined && !into.has(called)) {
    into.add(called);
    reached(body, bodies, into);
  }
  for (const x of children(e)) reached(x, bodies, into);
}

/**
 * `data` with each break clause (`breaks`) put in `define`, where every
 * reader of the file finds the rule it states, and each `{broke}` of a
 * technique's clauses replaced by the words of the breaks its formula reads,
 * each said where it is the one that held: `{if brokeStuck: …}`. The terms
 * those words read are added to the technique's, each read at the firing's
 * witness (`witnessOf` in `compile-expr.ts`), which the technique then says.
 */
function withBreaks(data: DescriptionFile, source: Source): DescriptionFile {
  if (!("techniques" in data) || !("breaks" in data)) return data;
  const { breaks } = data;
  if (breaks === undefined || Object.keys(breaks).length === 0) return data;
  const nameOf = (head: string): string => head.replace(/\(.*$/, "");
  const define: Record<string, Expr> = { ...data.define };
  const defined = new Set(Object.keys(define).map(nameOf));
  for (const [head, b] of Object.entries(breaks)) {
    if (defined.has(nameOf(head)))
      throw fault(
        source,
        ["breaks", head],
        `break ${nameOf(head)} is also a definition`,
      );
    define[head] = b.when;
  }
  const bodies = new Map(Object.entries(define).map(([h, b]) => [nameOf(h), b]));
  const names = Object.keys(breaks).map(nameOf);
  const look = new Map(Object.entries(breaks).map(([h, b]) => [nameOf(h), b.look]));
  const termsOf = new Map(
    Object.entries(breaks).map(([h, b]) => [nameOf(h), Object.keys(b.terms ?? {})]),
  );
  const rewrite = (t: Saying, at: readonly string[]): Saying => {
    if (t.says === undefined || !JSON.stringify(t.says).includes("{broke}")) return t;
    const id = t.id ?? t.as ?? "?";
    const read = new Set<string>();
    for (const b of t.for ?? []) {
      reached(b.of, bodies, read);
      if (b.where !== null) reached(b.where, bodies, read);
    }
    if (t.premise !== undefined) reached(t.premise, bodies, read);
    const said = names.filter((n) => read.has(n));
    if (said.length === 0)
      throw fault(source, at, `${id} says {broke}, and its formula reads no break`);
    const terms: Record<string, unknown> = { ...t.says.terms };
    const add = (name: string, term: unknown): void => {
      if (name in terms)
        throw fault(source, at, `${id}: a break's term ${name} is also its own`);
      terms[name] = term;
    };
    for (const n of said.slice(0, -1)) add(`broke${cap(n)}`, { broke: n, term: null });
    for (const n of said)
      for (const term of termsOf.get(n) ?? []) add(term, { broke: n, term });
    const worded = withBrokeWords(t.says, null, brokeWords(said, look)) as object;
    return { ...t, says: { ...worded, terms, witness: true } };
  };
  return withTechniques({ ...data, define }, (t, at) => rewrite(t, at));
}

/** A file's techniques, and those its variations add. */
interface Techniques {
  techniques?: readonly object[];
  variations?: Record<string, { add?: { techniques?: readonly object[] } }>;
}

/** `data` with each of its techniques as `make` makes it, told where it is, a
 * variation's added ones included. Every one of a list is tried. */
function withTechniques<T extends object>(
  data: T,
  make: (t: object, at: readonly string[]) => object,
): T {
  const { techniques, variations } = data as Techniques;
  const each = (ts: readonly object[], at: readonly string[]): object[] =>
    gather([...ts.entries()], ([i, t]) => make(t, [...at, String(i)]));
  const added = Object.entries(variations ?? {}).map(([name, v]) => {
    if (v.add?.techniques === undefined) return [name, v];
    const at = ["variations", name, "add", "techniques"];
    return [name, { ...v, add: { ...v.add, techniques: each(v.add.techniques, at) } }];
  });
  return {
    ...data,
    ...(techniques === undefined
      ? {}
      : { techniques: each(techniques, ["techniques"]) }),
    ...(variations === undefined ? {} : { variations: Object.fromEntries(added) }),
  };
}

/** A JSON reviver dropping the plant a kind's technique carries and the kind
 * it was placed as, which the statement it expands into has no field for. */
const unplanted = (key: string, v: unknown): unknown =>
  key === "plant" || key === "fromKind" ? undefined : v;

const steps = (pointer: string): string[] =>
  pointer
    .split("/")
    .slice(1)
    .map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~"));

/** The part of a description a fault at `path` is in: a technique, or else
 * the entry under one of the file's keys. */
function partOf(path: readonly string[]): string {
  return path.slice(0, path[0] === "variations" ? 5 : 2).join("/");
}

/** Every part of `data` the schema refuses, each by its one most telling
 * fault. */
function valid(data: unknown, source: Source): void {
  if (validate(data)) return;
  const parts = new Map<string, ErrorObject[]>();
  for (const e of validate.errors ?? []) {
    const part = partOf(steps(e.instancePath));
    parts.set(part, [...(parts.get(part) ?? []), e]);
  }
  // A fault above a part's own is the choice that failed because of it.
  const above = (part: string): boolean =>
    [...parts.keys()].some(
      (p) => p !== part && (part === "" || p.startsWith(`${part}/`)),
    );
  throwAll(
    [...parts]
      .filter(([part]) => !above(part))
      .map(([, errors]) => {
        const e = deepest(errors);
        const extra =
          e.keyword === "additionalProperties" || e.keyword === "unevaluatedProperties"
            ? ` (${Object.values(e.params).join(", ")})`
            : "";
        return fault(source, steps(e.instancePath), `${e.message}${extra}`);
      }),
  );
}

/** `data` with each technique placed as a kind of rule (`kinds.ts`) replaced
 * by the technique it stands for, a variation's added ones included. */
function withKinds(
  data: Written<DescriptionFile>,
  source: Source,
): Written<DescriptionFile> {
  if (!("techniques" in data) || !Array.isArray(data.techniques)) return data;
  const words = "kindWords" in data ? data.kindWords : undefined;
  return withTechniques(data, (t, at) => {
    if (!("kind" in t)) return t;
    try {
      return expandKind(t as never, words);
    } catch (e) {
      if (e instanceof KindError) throw fault(source, at, e.message);
      throw e;
    }
  });
}

/** `data` with the verdicts its steps say of a move's rivals worded. */
function withJudged(
  data: Written<DescriptionFile>,
  source: Source,
): Written<DescriptionFile> {
  try {
    return withVerdicts(data);
  } catch (e) {
    if (e instanceof VerdictError) throw fault(source, e.path, e.message);
    throw e;
  }
}

/** The clue kind `given: [value]` names in a game the engine plays: a cell
 * dealt holding its value. */
const GIVEN = "given";

/**
 * `data` with `given: [value]` stated as what it means where the engine plays
 * the board (`play:`): a clue kind `given` at a cell, any value of the
 * answer's domain, meaning the cell holds it, first among the kinds so the
 * hide takes givens first, and the kind `play.dealt` deals holding it. A
 * description that states either itself keeps its own.
 */
function withGivens(
  data: Written<DescriptionFile>,
  source: Source,
): Written<DescriptionFile> {
  const refuse = (what: string): DescriptionError => fault(source, ["given"], what);
  if (!isFormal(data as DescriptionFile)) return data;
  const game = data as Written<DescriptionJson>;
  if (game.play === undefined) return data;
  if (!game.given?.includes("value")) return data;
  if (game.answer.value.sort !== "cell")
    throw refuse("given: the answer's value is not at a cell");
  const clues = game.clues ?? {};
  // The domain names its cell `c`, and a clue its place `at`: Seismic's
  // number is at most its area's size.
  const domain = game.answer.value.domain as string;
  if (/\bat\b/.test(domain)) throw refuse("given: the answer's domain reads an at");
  if ("c" in (game.sizes ?? {}))
    throw refuse(
      "given: a size is named c, which the answer's domain reads as its cell",
    );
  // A value the deal alone places (Undead's mirrors) is a cell's by its own
  // clue, and never a given: the values are those below it.
  const dealOnly = Object.keys(game.play.given ?? {}).map(Number);
  const value =
    dealOnly.length === 0
      ? domain.replace(/\bc\b/g, "at")
      : `range(1, ${Math.min(...dealOnly) - 1})`;
  return {
    ...game,
    clues:
      GIVEN in clues
        ? clues
        : {
            [GIVEN]: {
              at: "cell",
              value,
              means: "value(at) = v",
            },
            ...clues,
          },
    play: { ...game.play, dealt: game.play.dealt ?? GIVEN },
  } as Written<DescriptionFile>;
}

/** The keys whose strings are clauses. */
const CLAUSE_KEYS: ReadonlySet<string> = new Set([
  "aim",
  "answers",
  "look",
  "follows",
  "move",
  "effect",
  "again",
  "later",
]);

/**
 * `data` with every `{name}` of a phrase it declares (`phrases`), or of one
 * the engine gives every description (`ENGINE_PHRASES`), replaced by
 * the phrase, in every clause of its `steps` and `techniques`, so a clause is
 * checked and emitted with its phrases in it. A phrase may say another; one
 * that says itself, and a term named like a phrase (which `{name}` would never
 * say), are refused.
 */
function withPhrases(data: DescriptionFile, source: Source): DescriptionFile {
  const own = ("phrases" in data ? data.phrases : undefined) ?? {};
  for (const name of Object.keys(ENGINE_PHRASES))
    if (name in own)
      throw fault(source, ["phrases", name], `the engine says the phrase ${name}`);
  const phrases: Readonly<Record<string, string>> = { ...ENGINE_PHRASES, ...own };
  const names = Object.keys(phrases);
  const slot = new RegExp(`\\{(${names.join("|")})\\}`, "g");
  const expand = (src: string, seen: readonly string[]): string =>
    src.replace(slot, (_, name: string) => {
      if (seen.includes(name))
        throw fault(
          source,
          ["phrases", name],
          `phrase ${name} says itself (${[...seen, name].join(" > ")})`,
        );
      return expand(phrases[name], [...seen, name]);
    });
  const walk = (v: unknown, key: string | null): unknown => {
    if (typeof v === "string")
      return key !== null && CLAUSE_KEYS.has(key) ? expand(v, []) : v;
    if (isTree(v) || isBinders(v)) return v;
    if (Array.isArray(v)) return v.map((x) => walk(x, null));
    if (v === null || typeof v !== "object") return v;
    if (key === "terms")
      for (const t of Object.keys(v))
        if (names.includes(t))
          throw fault(
            source,
            ["phrases", t],
            `a term named ${t} is shadowed by the phrase of that name: rename one`,
          );
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
  };
  const out: Record<string, unknown> = { ...data };
  for (const part of ["steps", "techniques"])
    if (part in out) out[part] = walk(out[part], part);
  return out as unknown as DescriptionFile;
}
