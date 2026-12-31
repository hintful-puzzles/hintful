/**
 * `markHolds`, a compiled module's judge of the marks that name a clue, from
 * the one cell mark's `means`, by which Check & Save judges each.
 */

import { need } from "../../engine/contract/need.ts";
import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  elem,
  expect,
  isSetOf,
  Out,
  sameSort,
  type Val,
} from "../compile-sorts.ts";
import {
  type Description,
  type DescriptionJson,
  matchedSidesOf,
} from "../description.ts";
import type { Expr } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/** The loop's line or lines for one mark, what follows the loop, and what the
 * function returns. */
interface Judged {
  readonly before: readonly string[];
  readonly each: Out;
  readonly after: Out;
  readonly returned: string;
}

/** What a `means` is read with. */
interface Reading {
  readonly name: string;
  readonly env: Env;
  readonly measured: (e: Expr) => Expr;
  /** `at` and `v`, the square and the clue it names. */
  readonly own: ReadonlyMap<string, Val>;
}

/** A term of a `means`, refused where it is not of the sort asked. */
function term(
  r: Reading,
  e: Expr,
  names: ReadonlyMap<string, Val>,
  out: Out,
  sort: "bool" | "cell" | "cells",
): string {
  const v = compileExpr(r.measured(e), names, r.env, out);
  if (sort === "bool") expect(v, "bool", `mark ${r.name} means`);
  else {
    const fits =
      sort === "cells" ? isSetOf(v.sort, "cell") : sameSort(v.sort, elem("cell"));
    if (!fits) throw new CompileError(`mark ${r.name} means: paired is of two cells`);
  }
  return v.code;
}

/** A `means` true of each mark on its own. */
function judgedAlone(r: Reading, means: Expr): Judged {
  const each = new Out(2);
  each.emit(`if (!(${term(r, means, r.own, each, "bool")})) return false;`);
  return { before: [], each, after: new Out(1), returned: "true" };
}

/** A `means` of `paired(a, b)`: each mark's pair gathered, and one pairing of
 * the sets the rules' `matched` is of asked to hold them all. */
function judgedTogether(r: Reading, d: Description, args: readonly Expr[]): Judged {
  if (args.length !== 2)
    throw new CompileError(`mark ${r.name} means: paired takes two cells`);
  const sides = matchedSidesOf(d.rules.map((rule) => rule.expr));
  if (sides === null)
    throw new CompileError("paired: the rules assert no one `matched`");
  const each = new Out(2);
  const [a, b] = args.map((e) => term(r, e, r.own, each, "cell"));
  each.emit(`_pairs.push([${a}, ${b}]);`);
  const after = new Out(1);
  const [A, B] = sides.map((e) => term(r, e, new Map(), after, "cells"));
  r.env.used.add("pairedOff");
  return {
    before: ["  const _pairs: [number, number][] = [];"],
    each,
    after,
    returned: `pairedOff(sp, ${A}, ${B}, _pairs)`,
  };
}

/**
 * `markHolds(g, sp, cl, marks)`: whether the marks naming a clue (the clue
 * each cell names, -1 for none) hold together of the whole answer `g`. A
 * `means` of `paired(a, b)` is judged over every mark at once: one pairing of
 * the answer holds them all. Any other holds mark by mark. Nothing where no
 * mark names a clue, or where no board is played.
 */
export function markHoldsOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const mark = env.cellMark;
  if (mark === null || json.play === undefined) return [];
  const means = need(json.marks?.[mark.name]?.means, "the mark's meaning");
  const scratch: string[] = [];
  const reading: Reading = {
    name: mark.name,
    env: answerEnv(env, { yes: false }, scratch),
    measured,
    own: new Map<string, Val>([
      ["at", { code: "c", sort: elem("cell") }],
      ["v", { code: "v", sort: elem(`clue ${mark.kind}`) }],
    ]),
  };
  const judged =
    means.k === "call" && means.fn === "paired"
      ? judgedTogether(reading, d, means.args)
      : judgedAlone(reading, means);
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...judged.before,
    "  for (const c of sp.cells) {",
    "    const v = marks[c];",
    "    if (v < 0) continue;",
    ...judged.each.text(),
    "  }",
    ...judged.after.text(),
    `  return ${judged.returned};`,
  ];
  return [
    "",
    `/** Whether the ${mark.name} marks hold together of the whole answer \`g\`:`,
    " * its `means`. Check & Save marks one that does not. */",
    `export function markHolds(${[
      "g: ArrayLike<number>",
      "sp: GridSpace",
      param("cl", "Dealt", body),
      "marks: ArrayLike<number>",
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  ];
}
