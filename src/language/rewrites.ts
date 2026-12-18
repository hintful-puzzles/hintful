/**
 * What `game()` states for a description beyond what it says: the clue a
 * given value is, and each break a technique's words read. Both work on the
 * tree.
 */

import type { Game } from "./description.ts";
import type { Binder, Expr } from "./formula.ts";
import type { Clause, Piece } from "./narration.ts";

type Obj = Record<string, unknown>;

/** The clue kind `given: [value]` names in a game the engine plays: a cell
 * dealt holding its value. */
const GIVEN = "given";

/** `e` with each use of the name `from` as `to`. */
function renamed(e: Expr, from: string, to: string): Expr {
  return JSON.parse(JSON.stringify(e), (_, v: unknown) =>
    typeof v === "object" && v !== null && (v as Obj)["k"] === "name" && "name" in v
      ? { ...v, name: v.name === from ? to : v.name }
      : v,
  ) as Expr;
}

/** Whether `v` reads the name `n`, as a term or a call. */
function names(v: unknown, n: string): boolean {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Obj;
  if (o["k"] === "name" && o["name"] === n) return true;
  return Object.values(o).some((x) => names(x, n));
}

/** The values a given may hold: any of the answer's domain, but for one the
 * deal alone places (Undead's mirrors), which is a cell's by its own clue. */
function givenDomain(all: Expr, given?: object): Expr {
  const dealOnly = Object.keys(given ?? {}).map(Number);
  const num = (v: number): Expr => ({ k: "num", v });
  return dealOnly.length === 0
    ? renamed(all, "c", "at")
    : { k: "call", fn: "range", args: [num(1), num(Math.min(...dealOnly) - 1)] };
}

/**
 * `data` with `given: [value]` stated as what it means where the engine plays
 * the board (`play:`): a clue kind `given` at a cell, any value of the
 * answer's domain, meaning the cell holds it, first among the kinds so the
 * hide takes givens first, and the kind `play.dealt` deals holding it. A
 * description that states either itself keeps its own.
 */
function withGivens(data: Obj): Obj {
  const game = data as {
    space?: unknown;
    position?: unknown;
    play?: { dealt?: string; given?: object };
    given?: string[];
    answer?: { value: { sort: string; domain: Expr } };
    clues?: Obj;
    sizes?: object;
    game?: string;
  };
  if (game.space === undefined || game.position !== undefined) return data;
  if (game.play === undefined || !game.given?.includes("value")) return data;
  const fail = (why: string): never => {
    throw new Error(`${game.game}: given: ${why}`);
  };
  const value = game.answer?.value;
  if (value?.sort !== "cell") return fail("the answer's value is not at a cell");
  const clues = game.clues ?? {};
  // The domain names its cell `c`, and a clue its place `at`: Seismic's
  // number is at most its area's size.
  if (names(value.domain, "at")) fail("the answer's domain reads an at");
  if ("c" in (game.sizes ?? {}))
    fail("a size is named c, which the answer's domain reads as its cell");
  const domain = givenDomain(value.domain, game.play.given);
  const means: Expr = {
    k: "bin",
    op: "=",
    a: { k: "call", fn: "value", args: [{ k: "name", name: "at" }] },
    b: { k: "name", name: "v" },
  };
  return {
    ...data,
    clues:
      GIVEN in clues
        ? clues
        : { [GIVEN]: { at: "cell", value: domain, means }, ...clues },
    play: { ...game.play, dealt: game.play.dealt ?? GIVEN },
  };
}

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

interface Break {
  when: Expr;
  look: Clause;
  terms?: Obj;
}

interface Saying {
  id?: string;
  as?: string;
  for?: Binder[];
  premise?: Expr;
  says?: Obj & { terms?: Obj };
}

const cap = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
const nameOf = (head: string): string => head.replace(/\(.*$/, "");

const isBroke = (p: Piece): boolean =>
  "name" in p && p.name === "broke" && p.role === null;

/** What `{broke}` says for the breaks `said`: each one's words where it is the
 * one that held, and the last's otherwise. */
function brokeWords(
  said: readonly string[],
  look: ReadonlyMap<string, Clause>,
): Clause {
  return said
    .slice(0, -1)
    .reduceRight(
      (rest, n): Clause => [
        { name: `broke${cap(n)}`, role: "if", words: [look.get(n) as Clause, rest] },
      ],
      look.get(said[said.length - 1]) as Clause,
    );
}

/** `clause` with each `{broke}` replaced by `words`, and each run of literal
 * words as one. */
function filled(clause: Clause, words: Clause): Clause {
  const out: Clause = [];
  for (const p of clause) {
    const each: Clause = isBroke(p)
      ? words
      : "text" in p || p.words === null
        ? [p]
        : [{ ...p, words: p.words.map((w) => filled(w, words)) }];
    for (const next of each) {
      const last = out[out.length - 1];
      if ("text" in next && last !== undefined && "text" in last)
        out[out.length - 1] = { text: last.text + next.text };
      else out.push(next);
    }
  }
  return out;
}

/** `v`, a technique's `says` or a part of it under `key`, with each clause's
 * `{broke}` replaced by `words`. */
function withBrokeWords(v: unknown, key: string | null, words: Clause): unknown {
  if (key !== null && CLAUSE_KEYS.has(key)) return filled(v as Clause, words);
  if (Array.isArray(v)) return v.map((x) => withBrokeWords(x, null, words));
  if (v === null || typeof v !== "object") return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [k, withBrokeWords(x, k, words)]),
  );
}

/** Whether `v`, a part of a `says`, says `{broke}`. */
const saysBroke = (v: unknown): boolean =>
  typeof v === "object" &&
  v !== null &&
  (isBroke(v as Piece) || Object.values(v).some(saysBroke));

/** What gives a technique that says `{broke}` the words and terms of the
 * breaks its formula reads. */
function breakRewriter(
  game: string,
  define: Record<string, Expr>,
  breaks: Record<string, Break>,
): (t: Saying) => Saying {
  const bodies = new Map(Object.entries(define).map(([h, b]) => [nameOf(h), b]));
  const all = Object.keys(breaks).map(nameOf);
  const look = new Map(Object.entries(breaks).map(([h, b]) => [nameOf(h), b.look]));
  const termsOf = new Map(
    Object.entries(breaks).map(([h, b]) => [nameOf(h), Object.keys(b.terms ?? {})]),
  );
  // The definitions `v` reads, itself or through those it reads.
  const reached = (v: unknown, into: Set<string>): void => {
    if (typeof v !== "object" || v === null) return;
    const e = v as Obj;
    const called = e["k"] === "call" ? e["fn"] : e["k"] === "name" ? e["name"] : null;
    if (typeof called === "string" && bodies.has(called) && !into.has(called)) {
      into.add(called);
      reached(bodies.get(called), into);
    }
    for (const x of Object.values(e)) reached(x, into);
  };
  return (t) => {
    if (t.says === undefined || !saysBroke(t.says)) return t;
    const id = t.id ?? t.as ?? "?";
    const read = new Set<string>();
    for (const b of t.for ?? []) reached([b.of, b.where], read);
    reached(t.premise, read);
    const said = all.filter((n) => read.has(n));
    if (said.length === 0)
      throw new Error(`${game}: ${id} says {broke}, and its formula reads no break`);
    const terms: Obj = { ...t.says.terms };
    const add = (name: string, term: unknown): void => {
      if (name in terms)
        throw new Error(`${game}: ${id}: a break's term ${name} is also its own`);
      terms[name] = term;
    };
    for (const n of said.slice(0, -1)) add(`broke${cap(n)}`, { broke: n, term: null });
    for (const n of said)
      for (const term of termsOf.get(n) ?? []) add(term, { broke: n, term });
    const worded = withBrokeWords(t.says, null, brokeWords(said, look)) as Obj;
    return { ...t, says: { ...worded, terms, witness: true } };
  };
}

/**
 * `data` with each break (`breaks`) put in `define`, where every reader of the
 * tree finds the rule it states, and each `{broke}` of a technique's clauses
 * replaced by the words of the breaks its formula reads, each said where it is
 * the one that held. The terms those words read are added to the technique's,
 * each read at the firing's witness (`witnessOf` in `compile-expr.ts`), which
 * the technique then says.
 */
function withBreaks(data: Obj): Obj {
  const breaks = data["breaks"] as Record<string, Break> | undefined;
  if (data["techniques"] === undefined || breaks === undefined) return data;
  if (Object.keys(breaks).length === 0) return data;
  const game = String(data["game"]);
  const define = { ...(data["define"] as Record<string, Expr> | undefined) };
  const defined = new Set(Object.keys(define).map(nameOf));
  for (const [head, b] of Object.entries(breaks)) {
    if (defined.has(nameOf(head)))
      throw new Error(`${game}: break ${nameOf(head)} is also a definition`);
    define[head] = b.when;
  }
  const rewrite = breakRewriter(game, define, breaks);
  const rewritten = (ts: unknown): Saying[] => (ts as Saying[]).map(rewrite);
  const variations = data["variations"] as
    | Record<string, { add?: { techniques?: unknown } }>
    | undefined;
  return {
    ...data,
    define,
    techniques: rewritten(data["techniques"]),
    ...(variations === undefined
      ? {}
      : {
          variations: Object.fromEntries(
            Object.entries(variations).map(([name, v]) => [
              name,
              v.add?.techniques === undefined
                ? v
                : {
                    ...v,
                    add: { ...v.add, techniques: rewritten(v.add.techniques) },
                  },
            ]),
          ),
        }),
  };
}

export const rewritten = (tree: unknown): Game =>
  withBreaks(withGivens(tree as Obj)) as unknown as Game;
