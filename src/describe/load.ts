/**
 * Reading a `*.description.yaml`: the one loader `npm run describe`, the help
 * build, the tests and the research tools share. Nothing the app bundles
 * imports it, so neither parser ships.
 */

import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import { parse } from "yaml";
import schema from "./description.schema.json" with { type: "json" };
import { type DescriptionFile, isFormal, type VariationJson } from "./description.ts";
import { children, type Expr, parse as parseFormula } from "./expr.ts";
import { expandKind, KindError } from "./kinds.ts";

export class DescriptionError extends Error {}

const validate = new Ajv2020({ allErrors: true }).compile(schema);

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

/**
 * The description `text` states, validated against `description.schema.json`;
 * `path` names it in an error. YAML 1.2's core schema is pinned, so a prose
 * field that is the word `no` stays a string; a formula written unquoted that
 * YAML reads as a map fails as not a string, at its field.
 */
export function loadDescriptionFile(text: string, path: string): DescriptionFile {
  let data: unknown;
  try {
    data = parse(text, { version: "1.2", schema: "core", uniqueKeys: true });
  } catch (e) {
    throw new DescriptionError(`${path}: ${e instanceof Error ? e.message : e}`);
  }
  valid(data, path);
  // A placement's words are whole only once laid over its kind's, so the
  // expanded file is checked again.
  const placed = withKinds(withGivens(data as DescriptionFile, path), path);
  if (placed !== data) valid(JSON.parse(JSON.stringify(placed), unplanted), path);
  return withPhrases(withBreaks(placed, path), path);
}

/** A technique as `withBreaks` reads and rewrites it. */
interface Saying {
  id?: string;
  as?: string;
  for?: string;
  premise?: string;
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
  if (Array.isArray(v)) return v.map((x) => withBrokeWords(x, null, words));
  if (v === null || typeof v !== "object") return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [k, withBrokeWords(x, k, words)]),
  );
}

/**
 * `data` with each break clause (`breaks`) put in `define`, where every
 * reader of the file finds the rule it states, and each `{broke}` of a
 * technique's clauses replaced by the words of the breaks its formula reads,
 * each said where it is the one that held: `{if brokeStuck: …}`. The terms
 * those words read are added to the technique's, each read at the firing's
 * witness (`witnessOf` in `compile-expr.ts`), which the technique then says.
 */
function withBreaks(data: DescriptionFile, path: string): DescriptionFile {
  if (!("techniques" in data) || !("breaks" in data)) return data;
  const { breaks } = data;
  if (breaks === undefined || Object.keys(breaks).length === 0) return data;
  const nameOf = (head: string): string => head.replace(/\(.*$/, "");
  const define: Record<string, string> = { ...data.define };
  const defined = new Set(Object.keys(define).map(nameOf));
  for (const [head, b] of Object.entries(breaks)) {
    if (defined.has(nameOf(head)))
      throw new DescriptionError(`${path}: break ${nameOf(head)} is also a definition`);
    define[head] = b.when;
  }
  const bodies = new Map<string, Expr>();
  for (const [head, body] of Object.entries(define))
    try {
      bodies.set(nameOf(head), parseFormula(body));
    } catch {
      // The compiler reports a formula that does not parse, by its place.
    }
  const names = Object.keys(breaks).map(nameOf);
  const look = new Map(Object.entries(breaks).map(([h, b]) => [nameOf(h), b.look]));
  const termsOf = new Map(
    Object.entries(breaks).map(([h, b]) => [nameOf(h), Object.keys(b.terms ?? {})]),
  );
  // The definitions `e` reads, itself or through those it reads.
  const reached = (e: Expr, into: Set<string>): void => {
    const called = e.k === "call" ? e.fn : e.k === "name" ? e.name : null;
    if (called !== null && bodies.has(called) && !into.has(called)) {
      into.add(called);
      reached(bodies.get(called) as Expr, into);
    }
    for (const x of children(e)) reached(x, into);
  };
  const rewrite = (t: Saying): Saying => {
    if (t.says === undefined || !JSON.stringify(t.says).includes("{broke}")) return t;
    const id = t.id ?? t.as ?? "?";
    const read = new Set<string>();
    for (const src of [t.for === undefined ? null : `exists ${t.for}: true`, t.premise])
      if (src !== null && src !== undefined) reached(parseFormula(src), read);
    const said = names.filter((n) => read.has(n));
    if (said.length === 0)
      throw new DescriptionError(
        `${path}: ${id} says {broke}, and its formula reads no break`,
      );
    const terms: Record<string, unknown> = { ...t.says.terms };
    const add = (name: string, term: unknown): void => {
      if (name in terms)
        throw new DescriptionError(
          `${path}: ${id}: a break's term ${name} is also its own`,
        );
      terms[name] = term;
    };
    for (const n of said.slice(0, -1)) add(`broke${cap(n)}`, { broke: n, term: null });
    for (const n of said)
      for (const term of termsOf.get(n) ?? []) add(term, { broke: n, term });
    const worded = withBrokeWords(t.says, null, brokeWords(said, look)) as object;
    return { ...t, says: { ...worded, terms, witness: true } };
  };
  const rewritten = (ts: readonly object[]): object[] =>
    ts.map((t) => rewrite(t as Saying));
  const variations: Record<string, VariationJson> | null = data.variations ?? null;
  return {
    ...data,
    define,
    ...(data.techniques === undefined
      ? {}
      : { techniques: rewritten(data.techniques) }),
    ...(variations === null
      ? {}
      : {
          variations: Object.fromEntries(
            Object.entries(variations).map(([name, v]) => [
              name,
              v.add?.techniques === undefined
                ? v
                : { ...v, add: { ...v.add, techniques: rewritten(v.add.techniques) } },
            ]),
          ),
        }),
  } as unknown as DescriptionFile;
}

/** A JSON reviver dropping the plant a kind's technique carries and the kind
 * it was placed as, which the statement it expands into has no field for. */
const unplanted = (key: string, v: unknown): unknown =>
  key === "plant" || key === "fromKind" ? undefined : v;

function valid(data: unknown, path: string): void {
  if (validate(data)) return;
  const e = deepest(validate.errors ?? []);
  const extra =
    e.keyword === "additionalProperties" || e.keyword === "unevaluatedProperties"
      ? ` (${Object.values(e.params).join(", ")})`
      : "";
  throw new DescriptionError(`${path}: ${e.instancePath || "/"} ${e.message}${extra}`);
}

/** `data` with each technique placed as a kind of rule (`kinds.ts`) replaced
 * by the technique it stands for, a variation's added ones included. */
function withKinds(data: DescriptionFile, path: string): DescriptionFile {
  if (!("techniques" in data) || !Array.isArray(data.techniques)) return data;
  const words = "kindWords" in data ? data.kindWords : undefined;
  const expanded = (ts: readonly object[]): object[] =>
    ts.map((t) => ("kind" in t ? expandKind(t as never, path, words) : t));
  const variations: Record<string, VariationJson> | null =
    "variations" in data ? (data.variations ?? null) : null;
  try {
    return {
      ...data,
      techniques: expanded(data.techniques),
      ...(variations === null
        ? {}
        : {
            variations: Object.fromEntries(
              Object.entries(variations).map(([name, v]) => [
                name,
                v.add?.techniques === undefined
                  ? v
                  : { ...v, add: { ...v.add, techniques: expanded(v.add.techniques) } },
              ]),
            ),
          }),
    } as unknown as DescriptionFile;
  } catch (e) {
    if (e instanceof KindError) throw new DescriptionError(e.message);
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
function withGivens(data: DescriptionFile, path: string): DescriptionFile {
  if (!isFormal(data) || data.play === undefined) return data;
  if (!("given" in data) || !data.given?.includes("value")) return data;
  if (data.answer.value.sort !== "cell")
    throw new DescriptionError(`${path}: given: the answer's value is not at a cell`);
  const clues = data.clues ?? {};
  // The domain names its cell `c`, and a clue its place `at`: Seismic's
  // number is at most its area's size.
  const { domain } = data.answer.value;
  if (/\bat\b/.test(domain))
    throw new DescriptionError(`${path}: given: the answer's domain reads an at`);
  if ("c" in (data.sizes ?? {}))
    throw new DescriptionError(
      `${path}: given: a size is named c, which the answer's domain reads as its cell`,
    );
  // A value the deal alone places (Undead's mirrors) is a cell's by its own
  // clue, and never a given: the values are those below it.
  const dealOnly = Object.keys(data.play.given ?? {}).map(Number);
  const value =
    dealOnly.length === 0
      ? domain.replace(/\bc\b/g, "at")
      : `range(1, ${Math.min(...dealOnly) - 1})`;
  return {
    ...data,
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
    play: { ...data.play, dealt: data.play.dealt ?? GIVEN },
  } as DescriptionFile;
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
 * `data` with every `{name}` of a phrase it declares (`phrases`) replaced by
 * the phrase, in every clause of its `steps` and `techniques`, so a clause is
 * checked and emitted with its phrases in it. A phrase may say another; one
 * that says itself, and a term named like a phrase (which `{name}` would never
 * say), are refused.
 */
function withPhrases(data: DescriptionFile, path: string): DescriptionFile {
  const phrases = "phrases" in data ? data.phrases : undefined;
  const names = Object.keys(phrases ?? {});
  if (phrases === undefined || names.length === 0) return data;
  const slot = new RegExp(`\\{(${names.join("|")})\\}`, "g");
  const expand = (src: string, seen: readonly string[]): string =>
    src.replace(slot, (_, name: string) => {
      if (seen.includes(name))
        throw new DescriptionError(
          `${path}: phrase ${name} says itself (${[...seen, name].join(" > ")})`,
        );
      return expand(phrases[name], [...seen, name]);
    });
  const walk = (v: unknown, key: string | null): unknown => {
    if (typeof v === "string")
      return key !== null && CLAUSE_KEYS.has(key) ? expand(v, []) : v;
    if (Array.isArray(v)) return v.map((x) => walk(x, null));
    if (v === null || typeof v !== "object") return v;
    if (key === "terms")
      for (const t of Object.keys(v))
        if (names.includes(t))
          throw new DescriptionError(
            `${path}: a term named ${t} is shadowed by the phrase of that name: rename one`,
          );
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
  };
  const out: Record<string, unknown> = { ...data };
  for (const part of ["steps", "techniques"])
    if (part in out) out[part] = walk(out[part], part);
  return out as unknown as DescriptionFile;
}
