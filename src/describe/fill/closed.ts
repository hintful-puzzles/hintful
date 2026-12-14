/**
 * A board whose walls close off regions (`play.closed`): when a group they
 * close off is one region, and what reads it, a colored clue and a claimed
 * one.
 */

import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  elem,
  expect,
  Out,
  setOf,
  type Val,
} from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { parse } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/**
 * Refuses `play.closed` off an answer on the edges with a wall and a none
 * to read a group's boundary and inside by, a `{name}` in `play.status`
 * that is no size or range and a `{#v}` that is no value, a colored kind or a claimed one that is no clue at a
 * cell, and claims on a board whose closed groups are no regions.
 */
export function checkClosed(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (
    p.closed !== undefined &&
    (json.answer.value.sort !== "edge" ||
      p.primary === undefined ||
      p.secondary === undefined)
  )
    throw new CompileError(
      "play closed: the answer is not on the edges, with a primary and a secondary value",
    );
  for (const [, count, name] of (p.status ?? "").matchAll(/\{(#?)([^}]*)\}/g)) {
    if (count !== "") {
      if (p.values?.[name] === undefined)
        throw new CompileError(`play status: {#${name}} is no value the player sets`);
    } else if (
      name !== "w" &&
      name !== "h" &&
      json.sizes?.[name] === undefined &&
      json.settings?.[name]?.kind !== "range"
    )
      throw new CompileError(`play status: {${name}} is no size or range`);
  }
  for (const [key, kind] of [
    ["colored", p.colored],
    ["claims", p.claims],
  ] as const)
    if (kind !== undefined && d.clueKinds.get(kind)?.at !== "cell")
      throw new CompileError(`play ${key}: ${kind} is no clue kind at a cell`);
  if (p.claims !== undefined && p.closed === undefined)
    throw new CompileError(
      "play claims: a claim is a closed group, and the play states no `closed`",
    );
}

/**
 * `oneRegion(G, sp, cl)`: whether the group of cells `G` the walls close off is
 * one region, from `play.closed`. Nothing where the play states none.
 */
export function closedOf(
  when: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (when === null) return [];
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(parse(when)),
    new Map<string, Val>([["G", { code: "G", sort: setOf(elem("cell")) }]]),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expect(v, "bool", "play closed");
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** Whether the group of cells `G` the walls close off is one region",
    " * (`play.closed`). */",
    `export function oneRegion(${[
      "G: readonly number[]",
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  ];
}
