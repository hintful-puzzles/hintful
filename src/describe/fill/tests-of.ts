/**
 * The tests of a cell or a pair on the values that a description states for
 * the board's painting: a wash, walls read off the values, finished squares
 * and highlights, each compiled to a function of the module.
 */

import { compileExpr } from "../compile-expr.ts";
import { type Env, elem, expect, Out, type Val } from "../compile-sorts.ts";
import type { PlayJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { parse } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/**
 * `washed(g, sp, cl, c)`: whether open cell `c` is washed on the values `g`,
 * from `play.wash.when`. Nothing where there is no wash.
 */
export function washedOf(
  when: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (when === null) return [];
  return cellTestOf(
    "washed",
    "/** Whether cell `c` is washed on the values `g` (`play.wash`). */",
    when,
    "play wash when",
    env,
    measured,
  );
}

/**
 * `walled(g, sp, cl, e)`: whether a wall is drawn across the pair `e` on the
 * values `g`, from `play.walls`. Nothing where there are none.
 */
export function wallsOf(
  when: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (when === null) return [];
  const walled = {
    name: "walled",
    doc: "/** Whether a wall is drawn across the pair `e` on the values `g` (`play.walls`). */",
    when,
    what: "play walls",
  };
  return testOf(walled, "edge", env, measured);
}

/**
 * `takesOf(sp, cl, c)` and `exitsOf(sp, cl, c)`: the lines square `c` takes
 * and those that leave the board there, from `play.lines`. Nothing where
 * `stated` is a number every square shares, or is not stated.
 */
export function lineCountOf(
  name: "takesOf" | "exitsOf",
  where: string,
  stated: number | string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (typeof stated !== "string") return [];
  const out = new Out(1);
  const v = compileExpr(
    measured(parse(stated)),
    new Map<string, Val>([["c", { code: "c", sort: elem("cell") }]]),
    { ...env, answer: { repeats: false } },
    out,
  );
  expect(v, "num", `play ${where}`);
  const body = [...out.text(), `  return ${v.code};`];
  return [
    "",
    `/** Square \`c\`'s \`play.${where.replace(" ", ".")}\`. */`,
    `export function ${name}(${param("sp", "GridSpace", body)}, ${param("cl", "Dealt", body)}, ${param("c", "number", body)}): number {`,
    ...body,
    "}",
  ];
}

/**
 * `ordersLines(sp, cl)`: whether the board's one line runs through its numbers
 * in order, from `play.trace.numbered.ordered`. Nothing where it is not stated.
 */
export function ordersLinesOf(
  ordered: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (ordered === null) return [];
  const out = new Out(1);
  const v = compileExpr(
    measured(parse(ordered)),
    new Map<string, Val>(),
    { ...env, answer: { repeats: false } },
    out,
  );
  expect(v, "bool", "play trace numbered ordered");
  const body = [...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** Whether one line runs through the numbers in order (`play.trace`). */",
    `export function ordersLines(${param("sp", "GridSpace", body)}, ${param("cl", "Dealt", body)}): boolean {`,
    ...body,
    "}",
  ];
}

/**
 * `finishedCell(g, sp, cl, c)`: whether square `c` is shaded finished on the
 * values `g`, from `play.finished`. Nothing where there is no shade.
 */
export function finishedCellsOf(
  when: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (when === null) return [];
  return cellTestOf(
    "finishedCell",
    "/** Whether square `c` is finished on the values `g` (`play.finished`). */",
    when,
    "play finished",
    env,
    measured,
  );
}

/**
 * `highlighted`, one test a highlight (`play.highlights`), in their order:
 * whether its `when` holds at cell `c` on the values `g`. Nothing where
 * there are none.
 */
export function highlightedOf(
  highlights: PlayJson["highlights"],
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (highlights === undefined) return [];
  const tests = highlights.flatMap((h, k) =>
    cellTestOf(
      `highlighted${k}`,
      `/** Whether cell \`c\` takes highlight ${k} on the values \`g\`. */`,
      h.when,
      `play highlights ${k} when`,
      env,
      measured,
    ),
  );
  return [
    ...tests,
    "",
    "/** Each highlight's test (`play.highlights`), in their order. */",
    `export const highlighted = [${highlights.map((_, k) => `highlighted${k}`).join(", ")}] as const;`,
  ];
}

/** `name(g, sp, cl, c)`, exported: whether the formula `when` holds of cell
 * `c` on the values `g`. */
function cellTestOf(
  name: string,
  doc: string,
  when: string,
  what: string,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  return testOf({ name, doc, when, what }, "cell", env, measured);
}

/** `name(g, sp, cl, x)`, exported: whether the formula `when` holds of the
 * element `x`, a cell `c` or an edge `e`, on the values `g`. */
function testOf(
  test: { name: string; doc: string; when: string; what: string },
  of: "cell" | "edge",
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const { name, doc, when, what } = test;
  const x = of === "cell" ? "c" : "e";
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(parse(when)),
    new Map<string, Val>([[x, { code: x, sort: elem(of) }]]),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expect(v, "bool", what);
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    doc,
    `export function ${name}(${[
      param("g", "ArrayLike<number>", body),
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
      `${x}: number`,
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  ];
}
