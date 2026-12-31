/**
 * What a fill board reads of a mark that narrows the answer, on the edges or,
 * where the player places it (`play.squares`), on the squares: the meanings it
 * starts with, and whether the player's tie across a side holds
 * (`play.tie`).
 */

import { need } from "../../engine/contract/need.ts";
import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  elem,
  expect,
  Out,
  type Val,
} from "../compile-sorts.ts";
import { type DescriptionJson, edgeMarkOf, relationMarkOf } from "../description.ts";
import { type Expr, filled, parse, states } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/**
 * `edgeMarkValues`: what each mark on the edges that narrows the answer
 * starts with, every meaning its notation names, which a board's marks hold
 * before any is struck. Refuses a set that is not two numbers' range, which
 * no board here needs.
 */
export function edgeMarkValuesOf(json: DescriptionJson): string[] {
  const read = json.play === undefined ? null : edgeMarkOf(json);
  // A mark on the squares is a board's only where the player places it.
  const squares = read?.sort === "cell" && json.play?.squares !== undefined;
  if (read === null || (read.sort === "cell" && !squares)) return [];
  const mark = need(json.marks?.[read.name], "the mark on the edges");
  const notation = mark.notation;
  const set = parse(notation.replace(/^set of /, ""));
  if (set.k !== "call" || set.fn !== "range")
    throw new CompileError(`mark ${read.name}: its notation is a set of a range`);
  const [from, to] = set.args.map((a) => (a.k === "num" ? a.v : Number.NaN));
  if (!(from >= 0 && to >= from && to < 31))
    throw new CompileError(`mark ${read.name}: a range of numbers from 0 to 30`);
  return [
    "",
    `/** Every meaning \`${read.name}\` starts with, on each ${squares ? "square" : read.sort}. */`,
    `export const edgeMarkValues = ${((2 << to) - 1) & ~((1 << from) - 1)};`,
    ...(read.sort === "cell" || read.sort === "face"
      ? [`export const edgeMarkOn = ${JSON.stringify(read.sort)};`]
      : []),
  ];
}

/**
 * The notes `play.noted` names, as the engine's `FillPlay.noted`: a corner's,
 * the mark on a tiling's angles that counts the lines of each, and a pair's,
 * the relation over the edges. Refuses a board with no tiling, a name that is
 * neither mark, and a corner's mark that does not count two edges. `null`
 * where the board takes none.
 */
export function notedMarks(
  json: DescriptionJson,
): { corners?: true; pairs?: true } | null {
  const names = json.play?.noted;
  if (names === undefined) return null;
  if (json.space.tiling === undefined)
    throw new CompileError("play noted: notes are a board on a tiling's");
  const angle = edgeMarkOf(json);
  const relation = relationMarkOf(json);
  const noted: { corners?: true; pairs?: true } = {};
  for (const name of names) {
    if (name === relation) noted.pairs = true;
    else if (name === angle?.name && angle.sort === "angle") {
      const notation = json.marks?.[name]?.notation;
      if (notation !== "set of range(0, 2)")
        throw new CompileError(
          `play noted: ${name} is noted as the lines of a corner, a set of range(0, 2)`,
        );
      noted.corners = true;
    } else
      throw new CompileError(
        `play noted: ${name} is no mark on the angles or relation over the edges`,
      );
  }
  return noted;
}

/**
 * The marks `play.faces` puts on a tiling's faces, as the engine's
 * `FillPlay.tiling.faces`. Refuses a board with no tiling, a name that is no
 * mark on the faces of two meanings, 1 and 2, and a key the edges take.
 */
export function faceMarks(
  json: DescriptionJson,
): Omit<NonNullable<NonNullable<DescriptionJson["play"]>["faces"]>, "mark"> | null {
  const faces = json.play?.faces;
  if (faces === undefined) return null;
  const { mark, values, given } = faces;
  const read = edgeMarkOf(json);
  if (read?.name !== mark || read.sort !== "face")
    throw new CompileError(
      `play faces: ${mark} is no mark on a tiling's faces with an \`of\``,
    );
  if (json.marks?.[mark]?.notation !== "set of range(1, 2)")
    throw new CompileError(`play faces: ${mark} is a set of range(1, 2)`);
  const taken = Object.values(json.play?.values ?? {}).flatMap((v) => v.key);
  for (const { key } of [values[1], values[2]]) {
    if (taken.includes(key))
      throw new CompileError(`play faces: ${key} places another value`);
    taken.push(key);
  }
  if (given !== undefined) {
    const clue = json.clues?.[given];
    if (clue?.at !== "face" || !states(clue.value ?? null, "range(1, 2)"))
      throw new CompileError(
        `play faces: given ${given} is no clue kind of range(1, 2) at a face`,
      );
  }
  return { values, ...(given === undefined ? {} : { given }) };
}

/**
 * `notedOf(g, sp, cl, a)`: what the corner notes' mark, or the faces', gives
 * angle or face `a` on the values `g`, by which Check & Save judges a note.
 */
export function cornerCountOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (notedMarks(json)?.corners !== true && faceMarks(json) === null) return [];
  const { name, of, sort } = need(edgeMarkOf(json), "the mark on the edges");
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(of),
    new Map<string, Val>([["at", { code: "a", sort: elem(sort) }]]),
    answerEnv(env, readsClues, scratch),
    out,
  );
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    `/** What \`${name}\` is on ${sort} \`a\` on the values \`g\`. */`,
    `export function notedOf(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
      param("a", "number", body),
    ].join(", ")}): number {`,
    ...body,
    "}",
  ];
}

/**
 * `tieHolds(g, sp, cl, e)`: whether the tie across edge `e` holds of the
 * whole answer `g`, from its mark's `of` (`play.tie`), which Check & Save
 * judges each by. Refuses a tie off a board of buttons with its answer on the
 * squares, on one with gaps, where a clue would lie under it, or naming no
 * mark on the edges that says what it is `of`.
 */
export function tieHoldsOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const p = json.play;
  if (p?.tie === undefined) return [];
  if (
    json.answer.value.sort !== "cell" ||
    p.numbers !== undefined ||
    p.gaps !== undefined
  )
    throw new CompileError(
      "play tie: a board of buttons with its answer on the squares, and no gaps",
    );
  const { mark, value } = p.tie;
  const m = json.marks?.[mark];
  if (m?.sort !== "edge" || m.of === undefined)
    throw new CompileError(`play tie: ${mark} is no mark on the edges with an \`of\``);
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(filled(`OF = ${value}`, { OF: m.of })),
    new Map<string, Val>([["at", { code: "e", sort: elem("edge") }]]),
    answerEnv(env, readsClues, scratch),
    out,
  );
  expect(v, "bool", `mark ${mark} of`);
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    `/** Whether the tie across edge \`e\` holds of the whole answer \`g\`: its`,
    ` * ${mark} there is ${value}. Check & Save marks one that does not. */`,
    `export function tieHolds(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
      param("e", "number", body),
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  ];
}
