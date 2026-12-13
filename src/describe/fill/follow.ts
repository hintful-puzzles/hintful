/**
 * A board of linked chains (`play.follow`): what it needs of the answer and
 * its clues, and the compiled reading of the square a value links to.
 */

import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  elem,
  expectElem,
  NUM,
  Out,
  type Val,
} from "../compile-sorts.ts";
import type { Description, PlayJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/** Refuses `play.follow` off an answer on the cells with a `to`, or naming a
 * kind that is no clue at a cell. */
export function checkFollow(d: Description, p: PlayJson): void {
  if (p.follow === undefined) return;
  if (d.answerSort !== "cell" || d.to === null)
    throw new CompileError(
      "play follow: the answer is not on the cells with a `to` saying where a value links",
    );
  for (const [key, kind] of Object.entries(p.follow))
    if (d.clueKinds.get(kind)?.at !== "cell")
      throw new CompileError(`play follow ${key}: ${kind} is no clue kind at a cell`);
}

/** `toOf(sp, cl, c, d)`: the square `c`'s value `d` links it to, from the
 * answer's `to`. Nothing where the play states no `follow`. */
export function toOfFn(
  d: Description,
  p: PlayJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (p.follow === undefined || d.to === null) return [];
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(d.to),
    new Map<string, Val>([
      ["c", { code: "c", sort: elem("cell") }],
      ["d", { code: "d", sort: NUM }],
    ]),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expectElem(v, "cell", "answer to");
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** The square `c`'s value `d` links it to (the answer's `to`), -1 for none. */",
    `export function toOf(${[
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
      param("c", "number", body),
      param("d", "number", body),
    ].join(", ")}): number {`,
    ...body,
    "}",
  ];
}
