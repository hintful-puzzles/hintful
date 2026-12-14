/**
 * `readSizes(sp, cl)`, the sizes a description reads off the board's clues
 * (a size's `of`): the fill engine reads them as a board is built and before
 * it is dealt, so they join what the board deals.
 */

import { compileExpr } from "../compile-expr.ts";
import { CompileError, type Env, Out } from "../compile-sorts.ts";
import type { DescriptionJson } from "../description.ts";
import { parse } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

export function readSizesOf(json: DescriptionJson, env: Env): string[] {
  const stated = Object.entries(json.sizes).flatMap(([name, s]) =>
    s.of === undefined ? [] : [[name, s.of] as const],
  );
  if (stated.length === 0) return [];
  const scratch: string[] = [];
  const out = new Out(1);
  const genv = answerEnv(env, { yes: false }, scratch);
  const fields = stated.map(([name, of]) => {
    const got = compileExpr(parse(of), new Map(), genv, out);
    if (got.sort.k !== "int" && got.sort.k !== "num")
      throw new CompileError(`sizes ${name}: ${of} is not a number`);
    return `${name}: ${got.code}`;
  });
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return { ${fields.join(", ")} };`,
  ];
  const names = stated.map(([name]) => JSON.stringify(name)).join(" | ");
  return [
    "",
    "/** The sizes read off the board's clues. */",
    `export function readSizes(${[
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
    ].join(", ")}): Readonly<Record<${names}, number>> {`,
    ...body,
    "}",
  ];
}
