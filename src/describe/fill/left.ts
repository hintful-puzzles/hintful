/**
 * What the status line counts down (`engine/fill/left.ts`): the pieces still
 * to place, where the player places a known set of them (`play.toPlace`), and
 * otherwise the clues whose number is not yet met.
 */

import { needAt } from "../../engine/contract/need.ts";
import { compileExpr } from "../compile-expr.ts";
import { CompileError, type Env, expect, Out, type Val } from "../compile-sorts.ts";
import type {
  ClueKind as DescribedClue,
  Description,
  DescriptionJson,
} from "../description.ts";
import type { Expr } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";
import { numberKinds } from "./numbers.ts";

/** Where a clue counted may sit. One at a cage, a corner or an edge lies
 * among the few squares it is about, which show by being filled that it is
 * done with. */
const COUNTED_AT: readonly string[] = ["cell", "point", "slot", "line"];

/** Whether `e` is the clue's number, or the part of it an arrow leaves
 * (`v / 4`). */
const isNumber = (e: Expr): boolean =>
  (e.k === "name" && e.name === "v") ||
  (e.k === "bin" && e.op === "/" && isNumber(e.a) && e.b.k === "num");

/** Whether `means` says outright what its number is of the marks: something
 * counted or added up equals it, and not the value of a square. */
function saysItsNumber(means: Expr): boolean {
  if (means.k !== "bin") return false;
  const { op, a, b } = means;
  if (op === "and") return saysItsNumber(a) || saysItsNumber(b);
  return op === "=" && isNumber(b) && !(a.k === "call" && a.fn === "value");
}

/** The clue kinds the status line counts by their meaning: none where the
 * board draws its numbers done, which counts those (`numbersLeft`), and none
 * the player uncovers by probing, which are not there to be met. */
function countedKinds(
  json: DescriptionJson,
  d: Description,
): [string, DescribedClue][] {
  const plain = json.play?.plain ?? [];
  if (numberKinds(json, d).some(([kind]) => !plain.includes(kind))) return [];
  return [...d.clueKinds].filter(
    ([kind, c]) =>
      COUNTED_AT.includes(c.at) &&
      json.clues?.[kind]?.letters === undefined &&
      json.clues?.[kind]?.probed === undefined &&
      saysItsNumber(c.means),
  );
}

/** `clueMet`'s entry for `kind`: its meaning, read of the clue at index `k`
 * of its list. */
function metOf(
  kind: string,
  c: DescribedClue,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const sorts = needAt(env.clues, kind, "the clue kind");
  const scratch: string[] = [];
  const out = new Out(2);
  const place = `cl.${kind}.at[k]`;
  if (sorts.per) {
    env.used.add("perElement");
    env.used.add("perValue");
  }
  const scope = new Map<string, Val>([
    ["at", { code: "at", sort: sorts.at }],
    ["v", { code: "v", sort: sorts.v }],
    ...(sorts.per
      ? [["per", { code: "per", sort: { k: "num" } }] as [string, Val]]
      : []),
  ]);
  const met = compileExpr(
    measured(c.means),
    scope,
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expect(met, "bool", `clue ${kind}`);
  const body = [
    `    const at = ${sorts.per ? `perElement(${place})` : place};`,
    ...(sorts.per ? [`    const per = perValue(${place});`] : []),
    `    const v = cl.${kind}.${sorts.list ? "lists" : "v"}[k];`,
    ...scratch.map((s) => `    ${s}`),
    ...out.text(),
    `    return ${met.code};`,
  ];
  return [
    `  ${kind}(g: ArrayLike<number>, ${param("sp", "GridSpace", body)}, cl: Dealt, k: number): boolean {`,
    ...body,
    "  },",
  ];
}

/** `piecesLeft(g, sp, cl)`, from `play.toPlace`. */
function piecesLeftOf(count: Expr, env: Env, measured: (e: Expr) => Expr): string[] {
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(count),
    new Map<string, Val>(),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expect(v, "num", "play toPlace count");
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** How many pieces are still to place on the values `g` (`play.toPlace`). */",
    `export function piecesLeft(${[
      param("g", "ArrayLike<number>", body),
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
    ].join(", ")}): number {`,
    ...body,
    "}",
  ];
}

/**
 * What the status line counts down. A board whose player may leave squares
 * open does not show by its open squares how far along it is, so one that
 * counts nothing is refused unless it says why (`play.uncounted`), or is
 * probed, whose status line says what the player has found.
 */
export function leftOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const { play } = json;
  if (play === undefined) return [];
  const kinds = play.toPlace === undefined ? countedKinds(json, d) : [];
  const plain = play.plain ?? [];
  const counts =
    play.toPlace !== undefined ||
    kinds.length > 0 ||
    numberKinds(json, d).some(([kind]) => !plain.includes(kind)) ||
    [...d.clueKinds.values()].some((c) => c.at === "face");
  const probed = Object.values(json.clues ?? {}).some((c) => c.probed !== undefined);
  if (counts && play.uncounted !== undefined)
    throw new CompileError("play uncounted: the status line counts what is left");
  if (!counts && !probed && play.blank !== undefined && play.uncounted === undefined)
    throw new CompileError(
      "play: a square may be left open, so the board does not show how much is left: count its pieces (`toPlace`), or say why not (`uncounted`)",
    );
  if (play.toPlace !== undefined)
    return piecesLeftOf(play.toPlace.count, env, measured);
  if (kinds.length === 0) return [];
  return [
    "",
    "/** By clue kind the status line counts, whether clue `k` of it holds of the",
    " * values `g`. */",
    "export const clueMet = {",
    ...kinds.flatMap(([kind, c]) => metOf(kind, c, env, measured)),
    "};",
  ];
}
