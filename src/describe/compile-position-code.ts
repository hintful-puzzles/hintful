/**
 * How the planning compiler (`compile-position.ts` and its parts) parses a
 * formula and writes a function's lines.
 */

import { type Env, Out } from "./compile-sorts.ts";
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
  new RegExp(`\\b${name}\\b`).test(text) ? name : `_${name}`;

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
