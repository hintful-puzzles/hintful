/**
 * `deal.records`: a clue at the board dealt one record a binding (Crossing's
 * numbers, a run's digits), and the sites each binding reads its list off,
 * which typing goes along (`play.along`); and the records a sampled answer
 * derives where no binding is stated (Undead's totals).
 */

import { need } from "../../engine/contract/need.ts";
import { bindingLoops, compileExpr } from "../compile-expr.ts";
import {
  boundTo,
  CompileError,
  type Env,
  expect,
  isArray,
  isSetOf,
  Out,
  type Val,
} from "../compile-sorts.ts";
import { freeNames } from "../compile-terms.ts";
import type { Description, DescriptionJson } from "../description.ts";
import type { Binder, Expr } from "../expr.ts";
import { answerEnv, appendHanded, emitHanded, handedTo, param } from "./emit.ts";

/** `deal.records`: by clue kind at the board, the binding a record is read
 * at and a formula of it a field. */
export function recordsOf(
  json: DescriptionJson,
): NonNullable<NonNullable<DescriptionJson["deal"]>["records"]> {
  return json.deal?.records ?? {};
}

type RecordFields = NonNullable<
  Description["clueKinds"] extends ReadonlyMap<string, infer K> ? K : never
>["fields"];

/** Refuse a formula of no field, a field with none, and one at an element. */
function checkRecordFields(
  fields: RecordFields,
  given: Readonly<Record<string, unknown>>,
  refuse: (why: string) => never,
): void {
  for (const f of Object.keys(given))
    if (!fields.has(f)) refuse(`${f} is no field of the clue`);
  for (const [f, x] of fields) {
    if (given[f] === undefined) refuse(`the field ${f} is read off no formula`);
    if (x.at !== null)
      refuse(`the field ${f} is at an element, which no binding gives`);
  }
}

/**
 * The records a clue at the board deals one a binding of `deal.records`
 * (Crossing's numbers, a run's digits): each field its formula of the
 * binding, a list field the answer's values along the ordered cells its
 * formula gives; then sorted, field by field, a list shorter first and then
 * member by member, so the order says nothing of where each was read. The
 * binding may read the kinds `dealt` before it, as a cell's kind may.
 */
export function recordsBound(
  kind: string,
  c: Description["clueKinds"] extends ReadonlyMap<string, infer K> ? K : never,
  bound: NonNullable<ReturnType<typeof recordsOf>>[string],
  {
    dealt,
    env,
    measured,
    derive,
  }: {
    readonly dealt: readonly string[];
    readonly env: Env;
    readonly measured: (e: Expr) => Expr;
    readonly derive: Out;
  },
): string {
  const refuse = (why: string): never => {
    throw new CompileError(`deal records ${kind}: ${why}`);
  };
  const { for: binding, ...given } = bound;
  const fields = [...c.fields];
  checkRecordFields(c.fields, given, refuse);
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const henv = answerEnv(env, readsClues, scratch);
  const loops = new Out(0);
  const at = (f: string): string => `${kind}_${f}`;
  bindingLoops(
    binding.map((b) => ({
      ...b,
      of: measured(b.of),
      where: b.where === null ? null : measured(b.where),
    })),
    new Map(),
    henv,
    loops,
    (sc) => {
      for (const [f, x] of fields) {
        const v = compileExpr(measured(given[f] as Expr), sc, henv, loops);
        if (!x.list) {
          expect(v, "num", `deal records ${kind}.${f}`);
          loops.emit(`${at(f)}.push(${v.code});`);
          continue;
        }
        if (!isArray(v.sort) || !isSetOf(v.sort, "cell"))
          refuse(`the list field ${f} is read off an ordered set of cells`);
        loops.emit(`${at(f)}.push(Int32Array.from(${v.code}, (_x) => g[_x]));`);
      }
    },
  );
  for (const [f, x] of fields)
    derive.emit(`const ${at(f)}: ${x.list ? "Int32Array" : "number"}[] = [];`);
  // The clues dealt so far, which the binding reads where it reads any.
  const handed = `cl_${kind}`;
  if (readsClues.yes) emitHanded(derive, handed, dealt, env);
  // The binding runs in `deriveClues`, which holds no `cl`: a clue read, and
  // the clues handed to a definition that reads one (Crossing's runs between
  // its walls), are the ones dealt so far.
  for (const s of scratch) derive.emit(handedTo(s, handed));
  appendHanded(derive, handed, loops);
  // Each record's place in the sorted order, its fields compared in turn.
  const order = `_order_${kind}`;
  derive.emit(
    `const ${order} = ${at(fields[0][0])}.map((_r, _i) => _i).sort((_a, _b) => ${fields
      .map(([f, x]) =>
        x.list
          ? `compareLists(${at(f)}[_a], ${at(f)}[_b])`
          : `${at(f)}[_a] - ${at(f)}[_b]`,
      )
      .join(" || ")});`,
  );
  if (fields.some(([, x]) => x.list)) env.used.add("compareLists");
  return `${kind}: { n: ${order}.length, ${fields
    .map(([f]) => `${f}: ${order}.map((_i) => ${at(f)}[_i])`)
    .join(", ")} }`;
}

/**
 * `recordSites(sp, cl)`: the ordered cells each binding of `deal.records`
 * for the list `kind` reads its list field off (Crossing's runs), for
 * typing along them (`play.along`). A site is read off the clues alone, so
 * a binding or a formula that reads the values is refused, and so is a
 * list the deal reads off no binding.
 */
export function recordSitesOf(
  json: DescriptionJson,
  d: Description,
  kind: string,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const refuse = (why: string): never => {
    throw new CompileError(`play along: ${why}`);
  };
  const bound = recordsOf(json)[kind];
  if (bound === undefined) refuse(`the deal reads ${kind} off no \`deal.records\``);
  const { for: binding, ...given } = bound;
  const c = d.clueKinds.get(kind);
  const [field] = [...(c?.fields ?? [])].filter(([, x]) => x.list).map(([f]) => f);
  if (field === undefined || given[field] === undefined)
    refuse(`${kind} has no list field read off a binding`);
  const scratch: string[] = [];
  const henv = answerEnv(env, { yes: false }, scratch);
  const loops = new Out(1);
  bindingLoops(
    binding.map((b) => ({
      ...b,
      of: measured(b.of),
      where: b.where === null ? null : measured(b.where),
    })),
    new Map(),
    henv,
    loops,
    (sc) => {
      const v = compileExpr(measured(given[field] as Expr), sc, henv, loops);
      if (!isArray(v.sort) || !isSetOf(v.sort, "cell"))
        refuse(`${kind}'s ${field} is read off no ordered set of cells`);
      loops.emit(`_sites.push(Int32Array.from(${v.code}));`);
    },
  );
  const body = [
    ...scratch.map((s) => `  ${s}`),
    "  const _sites: Int32Array[] = [];",
    ...loops.text(),
    "  return _sites;",
  ];
  if (body.some((l) => /\bg\b/.test(l)))
    refuse(`${kind}'s sites read the values, and a site is the clues'`);
  return [
    "",
    `/** The ordered cells each ${kind} record is read along, one a binding of`,
    " * `deal.records`: the sites typing goes along (`play.along`). */",
    `export function recordSites(${param("sp", "GridSpace", body)}, ${param("cl", "Dealt", body)}): Int32Array[] {`,
    ...body,
    "}",
  ];
}

/** `e` with each `f(k)` of a field `f` in `fields` read as the name `rename(f)`. */
export function fieldsAsNames(
  e: Expr,
  fields: ReadonlySet<string>,
  rename: (f: string) => string,
): Expr {
  const go = (x: Expr): Expr => fieldsAsNames(x, fields, rename);
  const goB = (b: Binder): Binder => ({
    ...b,
    of: go(b.of),
    where: b.where === null ? null : go(b.where),
  });
  switch (e.k) {
    case "num":
    case "name":
      return e;
    case "call": {
      const [a] = e.args;
      if (fields.has(e.fn) && e.args.length === 1 && a.k === "name" && a.name === "k")
        return { k: "name", name: rename(e.fn) };
      return { ...e, args: e.args.map(go) };
    }
    case "set":
      return { ...e, elems: e.elems.map(go) };
    case "size":
    case "not":
    case "neg":
      return { ...e, of: go(e.of) };
    case "bin":
      return { ...e, a: go(e.a), b: go(e.b) };
    case "quant":
      return { ...e, binders: e.binders.map(goB), body: go(e.body) };
    case "agg":
      return {
        ...e,
        binders: e.binders.map(goB),
        where: e.where === null ? null : go(e.where),
        term: e.term === null ? null : go(e.term),
      };
    case "with":
      return { ...e, cell: go(e.cell), value: go(e.value), body: go(e.body) };
  }
}

/** `E` of a meaning `E = last(k)`, either way round; `null` for any other. */
function equatedTo(m: Expr, last: string): Expr | null {
  const isLast = (e: Expr): boolean =>
    e.k === "call" &&
    e.fn === last &&
    e.args.length === 1 &&
    e.args[0].k === "name" &&
    e.args[0].name === "k";
  if (m.k !== "bin" || m.op !== "=") return null;
  return isLast(m.b) ? m.a : isLast(m.a) ? m.b : null;
}

/**
 * The records a clue at the board deals (Undead's totals): one for each
 * value of every field but the last, in their values' order, the last read
 * off the answer by the meaning `E = f(k)` (either way round), `f` the last
 * field and `E` reading the others' `g(k)` alone of the record.
 * `record_<kind>(g, sp, …)` is `E`; the lines build `<kind>_<field>` for each
 * field, and the result is the `Dealt` entry. A meaning of any other shape is
 * refused.
 */
export function recordsDerived(
  kind: string,
  c: Description["clueKinds"] extends ReadonlyMap<string, infer K> ? K : never,
  env: Env,
  measured: (e: Expr) => Expr,
  holds: string[],
  derive: Out,
): string {
  const fields = [...c.fields];
  const refuse = (why: string): never => {
    throw new CompileError(
      `clue ${kind}: a sampled deal derives a clue at the board ${why}`,
    );
  };
  if (fields.length < 2) refuse("of two fields or more");
  if (fields.some(([, f]) => f.list || f.at !== null))
    refuse("whose fields are numbers");
  const keys = fields.slice(0, -1).map(([n]) => n);
  const last = need(fields.at(-1), "a record's last field")[0];
  const term = equatedTo(c.means, last);
  if (term === null) refuse(`whose meaning is E = ${last}(k)`);
  const named = (f: string): string => `_r_${f}`;
  const read = fieldsAsNames(need(term, "a record's term"), new Set(keys), named);
  const free = new Set<string>();
  freeNames(read, free, new Set());
  if (free.has("k")) refuse(`whose meaning reads ${last}(k) of the other fields alone`);
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(read),
    new Map<string, Val>(
      keys.map((f) => [named(f), { code: named(f), sort: { k: "num" } }]),
    ),
    answerEnv(env, readsClues, scratch),
    out,
  );
  if (readsClues.yes) refuse("whose meaning reads no clue");
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return Number(${v.code});`,
  ];
  holds.push(
    "",
    `/** The ${last} of the ${kind} record of ${keys.join(", ")} the whole board \`g\` deals. */`,
    `export function record_${kind}(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      ...keys.map((f) => param(named(f), "number", body)),
    ].join(", ")}): number {`,
    ...body,
    "}",
  );
  for (const [f] of fields) derive.emit(`const ${kind}_${f}: number[] = [];`);
  bindingLoops(
    fields.slice(0, -1).map(([f, x]) => ({
      name: named(f),
      kind: "in" as const,
      of: measured(x.value),
      where: null,
    })),
    new Map(),
    { ...answerEnv(env, { yes: false }, []), readsClues: { yes: false } },
    derive,
    (sc) => {
      const at = keys.map((f) => boundTo(sc, named(f)).code);
      for (const [i, f] of keys.entries()) derive.emit(`${kind}_${f}.push(${at[i]});`);
      derive.emit(`${kind}_${last}.push(record_${kind}(g, sp, ${at.join(", ")}));`);
    },
  );
  return `${kind}: { n: ${kind}_${last}.length, ${fields.map(([f]) => `${f}: ${kind}_${f}`).join(", ")} }`;
}
