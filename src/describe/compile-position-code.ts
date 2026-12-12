/**
 * How the planning compiler (`compile-position.ts` and its parts) parses a
 * formula and writes a function's lines.
 */

import { compileExpr } from "./compile-expr.ts";
import { CompileError, type Env, expect, Out, show } from "./compile-sorts.ts";
import { type Expr, parse } from "./expr.ts";

export function parsed(game: string, where: string, src: string): Expr {
  try {
    return parse(src);
  } catch (e) {
    throw new SyntaxError(`${game} ${where}: ${(e as Error).message}`);
  }
}

/** A function's lines, `indent` deep, with the statements at its top that
 * bind the fields of `from` to the names its body reads (`v_x = m.x`). */
export function bound(
  fields: readonly string[],
  body: string[],
  indent: string,
  from = "m",
  as = "v_",
): string[] {
  const text = body.join("\n");
  return [
    ...fields
      .filter((f) => new RegExp(`\\b${as}${f}\\b`).test(text))
      .map((f) => `${indent}const ${as}${f} = ${from}.${f};`),
    ...body,
  ];
}

/** `name` where `text` reads it, `_name` where it does not, as a parameter. */
export const param = (name: string, text: string): string =>
  // A property of the same name (`m.f`) is no read of it; a spread (`...f`) is.
  new RegExp(`(?<!\\w|(?<!\\.\\.)\\.)${name}\\b`).test(text) ? name : `_${name}`;

/** A function's body, `depth` deep: what `write` emits, after the least
 * fixed points it reads, each computed once at its top. */
export function body(env: Env, depth: number, write: (out: Out) => void): string[] {
  const prelude = {
    out: new Out(depth),
    fixed: new Map<string, string>(),
    fixing: null,
  };
  const outer = env.prelude;
  env.prelude = prelude;
  const out = new Out(depth);
  try {
    Out.own("", () => write(out));
  } finally {
    env.prelude = outer;
  }
  return [...prelude.out.text(), ...out.text()];
}

/** What is read before there is a board: the grid's geometry alone. */
export const bareOf = (env: Env): Env => ({
  ...env,
  position: new Map(),
  relations: new Set(),
  tables: new Map(),
  sizes: { names: new Set(), read: new Set() },
});

/** `src`, of the grid, and of the sizes where `bare` has them, as a function
 * of what it reads. */
export function ofGrid(
  game: string,
  bare: Env,
  at: string,
  src: string | Expr,
  sort: "cell" | "num",
): string {
  const lines = body(bare, 3, (out) => {
    const e = typeof src === "string" ? parsed(game, at, src) : src;
    const v = compileExpr(e, new Map(), bare, out);
    if (sort === "num") expect(v, "num", at);
    else if (v.sort.k !== "elem" || v.sort.e !== "cell")
      throw new CompileError(`${at}: a cell, and this is ${show(v.sort)}`);
    out.emit(`return ${v.code};`);
  });
  const text = lines.join("\n");
  const cl = param("cl", text) === "cl" ? ", cl: Dealt" : "";
  return `(${param("sp", text)}: GridSpace${cl}): number => {\n${text}\n    }`;
}
