/**
 * The score of a row on a board whose probed kind is at the board
 * (`clues.<kind>.probed.row`): the kind's `means` read forward. Each of its
 * conjuncts is `f(k) = E`, `f` a field the player does not write and `E`
 * reading the written row and the answer, so the meaning is stated once and
 * a record it scores holds it.
 */

import { compileExpr } from "../compile-expr.ts";
import { CompileError, type Env, elem, Out, type Val } from "../compile-sorts.ts";
import { freeNames } from "../compile-terms.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";
import { probedKinds } from "./probed-kinds.ts";
import { fieldsAsNames } from "./records.ts";

/** The `E` of each conjunct `f(k) = E` of `means`, by the scored field `f`. */
function scoredTerms(
  means: Expr,
  scored: readonly string[],
  refuse: (why: string) => never,
): ReadonlyMap<string, Expr> {
  const terms = new Map<string, Expr>();
  const field = (x: Expr): string | null =>
    x.k === "call" &&
    scored.includes(x.fn) &&
    x.args.length === 1 &&
    x.args[0].k === "name" &&
    x.args[0].name === "k"
      ? x.fn
      : null;
  const read = (e: Expr): void => {
    if (e.k === "bin" && e.op === "and") {
      read(e.a);
      read(e.b);
      return;
    }
    if (e.k !== "bin" || e.op !== "=")
      refuse("whose meaning is `f(k) = E` of each scored field, joined by `and`");
    else {
      const [f, term] = field(e.a) !== null ? [field(e.a), e.b] : [field(e.b), e.a];
      if (f === null || terms.has(f))
        refuse("whose meaning states each scored field once, as `f(k) = E`");
      else terms.set(f, term);
    }
  };
  read(means);
  return terms;
}

/** One record, its row written over at each call: spread anew each time, it
 * was most of what a score cost. */
function recordedRow(kind: string, row: string, fields: readonly string[]): string[] {
  return [
    "  if (dealt !== scoredOn) {",
    `    scoring = { ...dealt, ${kind}: { n: 1, ${fields
      .map((f) => `${f}: ${f === row ? "[row]" : "[]"}`)
      .join(", ")} } };`,
    "    scoredOn = dealt;",
    "  }",
    "  const cl = scoring as Dealt;",
    `  (cl.${kind}.${row} as unknown as ArrayLike<number>[])[0] = row;`,
  ];
}

/** `scoreRow(g, sp, dealt, row)`, the fields kind `kind`'s record of `row`
 * holds beside it, against the whole answer `g`. */
export function rowScoreOf(
  kind: string,
  row: string,
  places: string | null,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const clue = d.clueKinds.get(kind);
  if (clue === undefined) throw new CompileError(`no clue kind ${kind}`);
  if (places !== null) {
    env.used.add("placedMarks");
    return scoreRowLines(
      kind,
      [`  return { ${places}: placedMarks(g, sp.cells, row) };`],
      [],
    );
  }
  const refuse = (why: string): never => {
    throw new CompileError(`clue ${kind}: probed, ${why}`);
  };
  const written = clue.fields.get(row);
  if (written === undefined || written.at !== "cell" || written.list)
    refuse(`and ${row} is no field at cells`);
  const scored = [...clue.fields.keys()].filter((f) => f !== row);
  const terms = scoredTerms(clue.means, scored, refuse);
  if (env.cellDomain) refuse("by rows, on a board whose squares' values differ");
  const out = new Out(1);
  const scratch: string[] = [];
  // No definition is kept: each row scored is another board to them, and a
  // hint scores millions, so a store made for one would cost more than it
  // saves (2026-12-14).
  const answer = { ...answerEnv(env, { yes: false }, scratch), kept: null };
  // `domain` in a formula is the one every square has, worked out only where a
  // term reads it.
  const head = new Out(1);
  const domain = compileExpr(measured(d.domain), new Map(), answer, head);
  head.emit(`const _domain = ${domain.code};`);
  let readsDomain = false;
  const results = scored.map((f): string => {
    const term = terms.get(f) ?? refuse(`whose meaning states no ${f}`);
    const named = fieldsAsNames(term, new Set(scored), (x) => `_r_${x}`);
    const free = new Set<string>();
    freeNames(named, free, new Set());
    if (scored.some((x) => free.has(`_r_${x}`)))
      refuse(`and ${f} is scored from another scored field`);
    if (free.has("domain")) readsDomain = true;
    const scope = new Map<string, Val>([
      ["k", { code: "_k", sort: elem(`clue ${kind}`) }],
      ["domain", { code: "_domain", sort: domain.sort }],
    ]);
    const v = compileExpr(measured(term), scope, answer, out);
    out.emit(`const _r_${f}: number = Number(${v.code});`);
    return `${f}: _r_${f}`;
  });
  return scoreRowLines(
    kind,
    [
      ...recordedRow(kind, row, [...clue.fields.keys()]),
      "  const _k = 0;",
      ...(readsDomain ? head.text() : []),
      ...out.text(),
      `  return { ${results.join(", ")} };`,
    ],
    // What a term keeps as it works, made once: a hint scores millions of
    // rows, and each use empties it.
    [
      "let scoredOn: Dealt | null = null;",
      "let scoring: Dealt | null = null;",
      ...scratch,
      "",
    ],
  );
}

/** `scoreRow`, of body `body`, after the lines `before` it declares. */
const scoreRowLines = (
  kind: string,
  body: readonly string[],
  before: readonly string[],
): string[] => [
  "",
  ...before,
  `/** What the ${kind} record of \`row\` holds beside it, on the answer \`g\`. */`,
  `export function scoreRow(${[
    "g: ArrayLike<number>",
    param("sp", "GridSpace", body),
    param("dealt", "Dealt", body),
    "row: readonly number[]",
  ].join(", ")}) {`,
  ...body,
  "}",
];

/** Whether the description probes a kind by rows. */
export const probesRows = (json: DescriptionJson): boolean =>
  probedKinds(json).some((k) => json.clues?.[k].probed?.row !== undefined);

/** Refuses a row's pegs (`play.pegs`) that names no field the board's rows
 * are scored by, a board of rows that states none, and one on any other. */
export function checkPegs(json: DescriptionJson, p: PlayJson): void {
  const probed = probedKinds(json)
    .map((k) => json.clues?.[k].probed)
    .find((x) => x?.row !== undefined);
  if (probed === undefined) {
    if (p.pegs !== undefined)
      throw new CompileError("play pegs: the board is probed by no rows");
    return;
  }
  if (probed.places !== undefined) {
    if (p.pegs !== undefined)
      throw new CompileError("play pegs: the rows are scored by place, and drawn so");
    return;
  }
  if (p.pegs === undefined)
    throw new CompileError("play: a board of rows states no pegs");
  const fields = Object.keys(json.clues?.[probedKinds(json)[0]].fields ?? {});
  for (const f of Object.values(p.pegs))
    if (f === probed.row || !fields.includes(f))
      throw new CompileError(`play pegs: the rows are scored by no field ${f}`);
}
