/**
 * What a game asks of its player, read off its formal rules, so that the home
 * screen's map joins two games that play alike however each is drawn and
 * dealt. `capabilities.ts` reads the other half, what a description names for
 * the engine to run.
 *
 * Each trait is a shape looked for in the rules' formulas, never a game's id,
 * so a new game has the traits its rules give it. A name a description
 * defines is read as its definition.
 */
import { isList, isRecord } from "../../language/shapes.ts";
import type { DescriptionFile } from "../description.ts";
import { type Binder, children, type Expr, isTree } from "../expr.ts";

type Quant = Extract<Expr, { k: "quant" }>;

/** The parts of a description, or of a variation of it, that say what an
 * answer is. */
const RULES = ["shape", "rules", "clues"] as const;

/** Every formula anywhere under `x`. */
function treesIn(x: unknown): Expr[] {
  if (isTree(x)) return [x];
  if (isList(x)) return x.flatMap(treesIn);
  return isRecord(x) ? Object.values(x).flatMap(treesIn) : [];
}

/** A game's rules with those of its variations, each as the record it is. */
function ruleBooks(file: Readonly<Record<string, unknown>>) {
  const variations = Object.values(file["variations"] ?? {}).flatMap((v) =>
    isRecord(v) ? [v["add"], v["replace"]] : [],
  );
  return [file, ...variations].filter(isRecord);
}

/** A reader of formulas that follows the names `books` define. */
function reader(books: readonly Readonly<Record<string, unknown>>[]) {
  const defined = new Map<string, readonly Expr[]>(
    books.flatMap((b) =>
      Object.entries(b["define"] ?? {}).map(
        ([head, body]) => [head.replace(/\(.*$/s, ""), treesIn(body)] as const,
      ),
    ),
  );
  /** `e` and every term under it, each definition read once. */
  const under = (e: Expr, read: ReadonlySet<string> = new Set()): Expr[] => {
    const name = e.k === "call" ? e.fn : e.k === "name" ? e.name : null;
    const body = name === null || read.has(name) ? undefined : defined.get(name);
    return [
      e,
      ...children(e).flatMap((c) => under(c, read)),
      ...(body ?? []).flatMap((b) => under(b, new Set([...read, name ?? ""]))),
    ];
  };
  /** `e`, and what it is defined as where it is a name for something. */
  const meant = (e: Expr): readonly Expr[] => {
    const name = e.k === "call" ? e.fn : e.k === "name" ? e.name : "";
    return [e, ...(defined.get(name) ?? [])];
  };
  return { under, meant };
}

const isCall = (e: Expr, ...fns: readonly string[]): boolean =>
  e.k === "call" && fns.includes(e.fn);
/** `value(x)`, of a square the formula names. */
const isValue = (e: Expr): boolean => isCall(e, "value") && children(e)[0].k === "name";
const isAgg = (e: Expr, fn: string): boolean => e.k === "agg" && e.fn === fn;

/** `e` and every term written in it, its definitions left unread. */
const written = (e: Expr): Expr[] => [e, ...children(e).flatMap(written)];

/** What a binder ranges over, its filter included. */
const ranged = (b: Binder): Expr[] => [b.of, ...(b.where ? [b.where] : [])];

type Under = ReturnType<typeof reader>["under"];

const NEXT_TO = ["adj4", "adj8", "borders", "near"];

/** A rule that holds of each square beside another. */
const ofNeighbors = (e: Expr, under: Under): e is Quant =>
  e.k === "quant" &&
  e.q === "forall" &&
  e.binders.some((b) =>
    ranged(b).some((r) => under(r).some((x) => isCall(x, ...NEXT_TO))),
  );

/** A clue of the kind `at` stands on whose number is a count. */
const countsAt =
  (...sorts: readonly string[]) =>
  ({ clues, under }: Rules): boolean =>
    clues.some(
      ({ at, means }) =>
        sorts.includes(at) &&
        means.some((m) =>
          under(m).some(
            (e) =>
              e.k === "bin" &&
              e.op === "=" &&
              e.b.k === "name" &&
              e.b.name === "v" &&
              under(e.a).some((x) => isAgg(x, "count")),
          ),
        ),
    );

interface Rules {
  readonly file: Readonly<Record<string, unknown>>;
  /** Every term of the rules, the clues' meanings included. */
  readonly terms: readonly Expr[];
  readonly clues: readonly { readonly at: string; readonly means: readonly Expr[] }[];
  readonly under: Under;
  readonly meant: ReturnType<typeof reader>["meant"];
}

/** Each trait, and how the rules show it. */
export const TRAITS: Readonly<Record<string, (rules: Rules) => boolean>> = {
  "rule: sums": ({ file, clues, under }) =>
    isRecord(file["answer"]) &&
    isRecord(file["answer"]["value"]) &&
    file["answer"]["value"]["sort"] === "cell" &&
    clues.some(({ means }) =>
      means
        .flatMap((m) => under(m))
        .some(
          (e) =>
            (e.k === "agg" &&
              e.fn === "sum" &&
              e.term !== null &&
              written(e.term).some((x) => isCall(x, "value", "index"))) ||
            (e.k === "bin" &&
              e.op === "+" &&
              children(e).every((x) => isCall(x, "value"))),
        ),
    ),
  "rule: no repeats": ({ terms }) =>
    terms.some(
      (e) =>
        isCall(e, "latin") ||
        (e.k === "agg" && e.fn === "distinct" && e.term !== null && isValue(e.term)) ||
        (e.k === "quant" &&
          e.binders.some((b) => isCall(b.of, "before")) &&
          e.body.k === "bin" &&
          e.body.op === "!=" &&
          children(e.body).every(isValue)),
    ),
  "rule: neighbors differ": ({ terms, under }) =>
    terms.some(
      (e) =>
        ofNeighbors(e, under) &&
        e.body.k === "bin" &&
        e.body.op === "!=" &&
        children(e.body).every(isValue),
    ),
  "rule: no touching": ({ terms, under }) =>
    terms.some(
      (e) =>
        ofNeighbors(e, under) &&
        e.body.k === "bin" &&
        isValue(e.body.a) &&
        e.body.b.k === "num",
    ),
  "rule: connected": ({ terms }) =>
    terms.some(
      (e) =>
        isCall(e, "connected") ||
        (e.k === "quant" &&
          e.q === "forall" &&
          e.body.k === "bin" &&
          e.body.op === "in" &&
          isCall(e.body.b, "through") &&
          e.binders.filter((b) => b.of.k === "name" && b.of.name === "cells").length ===
            2),
    ),
  "rule: no 2x2": ({ terms }) =>
    terms.some(
      (e) =>
        e.k === "quant" &&
        e.binders.some((b) => b.of.k === "name" && b.of.name === "corners") &&
        e.body.k === "quant" &&
        e.body.q === "exists",
    ),
  "rule: no three": ({ terms, under }) =>
    terms.some(
      (e) =>
        e.k === "not" &&
        new Set(
          under(e)
            .filter((x) => isCall(x, "sq"))
            .map((x) => JSON.stringify(x)),
        ).size === 3,
    ),
  "rule: known sizes": ({ terms, meant }) =>
    terms.some(
      (e) =>
        e.k === "bin" &&
        e.op === "=" &&
        e.a.k === "size" &&
        // The set itself, and not one its definition mentions.
        meant(e.a.of).some((x) => isCall(x, "through")),
    ),
  "rule: chain": ({ terms }) => terms.some((e) => isCall(e, "chain")),
  "clue: counts around": countsAt("cell", "face", "point"),
  "clue: counts a line": countsAt("line"),
  "clue: looks along": ({ clues, under }) =>
    clues.some(({ means }) =>
      means.some((m) =>
        under(m).some((e) => isCall(e, "ray", "sight", "visible", "seen")),
      ),
    ),
  "marks: candidates": ({ file }) =>
    Object.values(file["marks"] ?? {}).some(
      (m) =>
        isRecord(m) &&
        m["sort"] === "cell" &&
        String(m["notation"]).startsWith("set of") &&
        m["of"] === undefined,
    ),
  "finish: cleared": ({ file }) =>
    treesIn(file["finish"]).some(
      (e) =>
        e.k === "quant" &&
        e.q === "forall" &&
        e.binders.length === 1 &&
        e.binders[0].where === null &&
        e.body.k === "bin" &&
        e.body.op === "=" &&
        e.body.a.k === "call" &&
        e.body.b.k === "num" &&
        e.body.b.v === 0,
    ),
  "move: a way": ({ file }) =>
    isRecord(file["moves"]) &&
    Object.values(file["moves"]).some(
      (m) =>
        isRecord(m) &&
        isList(m["for"]) &&
        m["for"].some(
          (b) => isRecord(b) && treesIn(b["of"]).some((x) => isCall(x, "adj4", "adj8")),
        ),
    ),
  lose: ({ file }) => file["lose"] !== undefined,
};

/** The traits of the game `description` states. */
export function traits(description: DescriptionFile): Set<string> {
  const file: Readonly<Record<string, unknown>> = { ...description };
  const books = ruleBooks(file);
  const { under, meant } = reader(books);
  const rules: Rules = {
    file,
    under,
    meant,
    terms: books
      .flatMap((b) => RULES.flatMap((k) => treesIn(b[k])))
      .flatMap((e) => under(e)),
    clues: books
      .flatMap((b) => Object.values(b["clues"] ?? {}))
      .filter(isRecord)
      .map((c) => ({ at: String(c["at"]), means: treesIn(c["means"]) })),
  };
  return new Set(
    Object.entries(TRAITS).flatMap(([trait, shown]) => (shown(rules) ? [trait] : [])),
  );
}
