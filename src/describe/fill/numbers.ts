/**
 * The clue kinds a fill game writes as a number on their cell
 * (`engine/fill/numbers/numbers.ts`), with the cells each one's meaning reads.
 */

import { needAt } from "../../engine/contract/need.ts";
import { isSign } from "../../engine/fill/glyphs.ts";
import { PAINTERS } from "../../engine/render/pieces/index.ts";
import { compileExpr } from "../compile-expr.ts";
import { CompileError, type Env, Out, type Val } from "../compile-sorts.ts";
import { freeNames } from "../compile-terms.ts";
import type {
  ClueKind as DescribedClue,
  Description,
  DescriptionJson,
} from "../description.ts";
import type { Expr } from "../expr.ts";
import { children } from "../expr.ts";
import { answerEnv, param } from "./emit.ts";

/** The sets a clue's meaning ranges over. One its own binders choose, or one
 * that reads the clue's value, is no set of cells the clue reads. */
function setsRanged(means: Expr): Expr[] {
  const sets: Expr[] = [];
  const walk = (e: Expr, bound: ReadonlySet<string>): void => {
    if (e.k === "quant" || e.k === "agg") {
      const inner = new Set(bound);
      for (const b of e.binders) {
        const free = new Set<string>();
        freeNames(b.of, free, new Set());
        if (b.kind === "in" && ![...free].some((n) => inner.has(n))) sets.push(b.of);
        inner.add(b.name);
      }
      for (const x of children(e)) walk(x, inner);
      return;
    }
    for (const x of children(e)) walk(x, bound);
  };
  walk(means, new Set(["v"]));
  return sets;
}

/** A number's entry in `clueCells`. One whose meaning ranges over no set, or
 * over one its own binders choose, is refused. */
function blockLines(kind: string, means: Expr, env: Env): string[] {
  const sorts = needAt(env.clues, kind, "the clue kind");
  const sets = setsRanged(means);
  if (sets.length === 0)
    throw new CompileError(
      `clue ${kind}: a number on its cell ranges over the cells it counts, and this one ranges over none`,
    );
  const scratch: string[] = [];
  const out = new Out(2);
  const compiled = (e: Expr, into: string[], o: Out): Val =>
    compileExpr(
      e,
      new Map<string, Val>([["at", { code: "at", sort: sorts.at }]]),
      answerEnv(env, { yes: false }, into),
      o,
    );
  const ofAnswer = ({ sort }: Val): boolean =>
    sort.k === "set" && sort.of.k === "elem" && sort.of.e === env.answerSort;
  // A set of the answer's elements built from another (the edges toward a
  // square's neighbors) reads the built one alone.
  const read = sets.filter((e) => ofAnswer(compiled(e, [], new Out(2))));
  const all = (read.length > 0 ? read : sets).reduce((a, b) => ({
    k: "bin",
    op: "+",
    a,
    b,
  }));
  const v = compiled(all, scratch, out);
  if (!ofAnswer(v))
    throw new CompileError(
      `clue ${kind}: the sets its meaning ranges over are not the answer's ${env.answerSort}s`,
    );
  const body = [
    ...scratch.map((s) => `    ${s}`),
    ...out.text(),
    `    return ${v.code};`,
  ];
  return [
    `  ${kind}(${param("sp", "GridSpace", body)}, ${param("at", "number", body)}): readonly number[] {`,
    ...body,
    "  },",
  ];
}

/**
 * `numbers`, the clue kinds a fill game writes as a number on their cell:
 * each at a cell, of more than one value, and not one drawn another way: the
 * kind the board is dealt holding (`play.dealt`, its value), the one giving a
 * cell's piece its shape (`play.shape`, the piece), a square's dealt sides
 * (`play.lifted`, the lines) or the exits (a line number's `ends`); and
 * `clueCells`, the
 * cells each one's meaning reads, the sets its `means` ranges over with `at`
 * its cell. The engine draws a number's cells as its block, judges it done
 * where they are all decided, and searches the cells of the number with
 * fewest open.
 */
export function numbersOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const numbers = numberKinds(json, d);
  if (numbers.length === 0) return [];
  const plain = json.play?.plain ?? [];
  for (const kind of plain)
    if (!numbers.some(([k]) => k === kind))
      throw new CompileError(`play plain: ${kind} is no number on a cell`);
  const cells: string[] = [];
  for (const [kind, c] of numbers) {
    if (plain.includes(kind)) continue;
    cells.push(...blockLines(kind, measured(c.means), env));
  }
  return [
    "",
    "/** The clue kinds written as a number on their cell. */",
    `export const numbers = ${JSON.stringify(numbers.map(([k]) => k))} as const;`,
    "",
    "/** The cells each number's meaning reads, its block; none for a plain one. */",
    "export const clueCells = {",
    ...cells,
    "};",
  ];
}

/** The clue kinds written as a number on their cell, each with its kind:
 * at a cell, of more than one value, and drawn no other way
 * ({@link numbersOf}). */
export function numberKinds(
  json: DescriptionJson,
  d: Description,
): [string, DescribedClue][] {
  if (json.play === undefined) return [];
  const oneValued = (value: Expr | null): boolean => {
    const [lo, hi] = value?.k === "call" ? value.args : [];
    return lo?.k === "num" && hi?.k === "num" && lo.v === hi.v;
  };
  const shape = json.play.shape;
  if (shape !== undefined && d.clueKinds.get(shape)?.at !== "cell")
    throw new CompileError(`play shape: ${shape} is no clue kind at a cell`);
  // A kind setting its cell's value, on a board where the deal alone places
  // some values, is drawn as the value's piece (Undead's mirrors).
  const dealOnly = Object.keys(json.play.given ?? {}).length > 0;
  const setsItsValue = (means: Expr): boolean =>
    means.k === "bin" &&
    means.op === "=" &&
    means.a.k === "call" &&
    means.a.fn === "value" &&
    means.a.args.length === 1 &&
    means.a.args[0].k === "name" &&
    means.a.args[0].name === "at";
  const exits = (json.id ?? []).flatMap((s) =>
    "numbers" in s && s.ends !== undefined ? [s.ends.kind] : [],
  );
  return [...d.clueKinds].filter(
    ([kind, c]) =>
      c.at === "cell" &&
      kind !== json.play?.dealt &&
      kind !== shape &&
      kind !== json.play?.lifted &&
      !exits.includes(kind) &&
      !oneValued(c.value) &&
      !(dealOnly && setsItsValue(c.means)),
  );
}

/** By clue kind, what a hint calls its values where not their numerals
 * (`said`), each a number on its cell, by value; `null` where none says. */
export function saidOf(
  json: DescriptionJson,
  d: Description,
): Record<string, Record<number, string>> | null {
  const said = Object.entries(json.clues ?? {}).flatMap(([k, c]) =>
    c.said === undefined ? [] : [[k, c.said] as const],
  );
  const numbers = numberKinds(json, d).map(([k]) => k);
  const framed = json.play?.frames;
  if (framed !== undefined)
    checkDrawn("frames", framed, d, numbers, json.clues?.[framed]?.said);
  const stones = json.play?.stones;
  if (stones !== undefined)
    checkDrawn("stones", stones, d, numbers, json.clues?.[stones]?.said);
  checkHeads(json, numbers);
  const pictured = json.play?.pictures;
  if (pictured !== undefined) checkPictured(pictured, json, d);
  if (said.length === 0) return null;
  for (const [kind, by] of said) {
    if (kind === pictured) continue;
    if (!numbers.includes(kind))
      throw new CompileError(`clue ${kind}: said, and no number on its cell`);
    // The board draws a sign in place of its numeral, and a word only as a
    // frame or a stone: a hint names a square as the board draws it.
    const word = Object.values(by).find((w) => !isSign(w));
    if (word !== undefined && kind !== framed && kind !== stones)
      throw new CompileError(
        `clue ${kind}: said ${word}, a word the board draws only as a frame or a stone, and play's \`frames\` and \`stones\` are not ${kind}`,
      );
  }
  return Object.fromEntries(
    said.map(([k, by]) => [
      k,
      Object.fromEntries(Object.entries(by).map(([v, w]) => [Number(v), w])),
    ]),
  );
}

/** Refuses `play.pictures` that name no kind at a tiling's faces, or one some
 * value of which is not said as the painter that draws it. */
function checkPictured(kind: string, json: DescriptionJson, d: Description): void {
  const clue = d.clueKinds.get(kind);
  if (clue?.at !== "face")
    throw new CompileError(`play pictures: ${kind} is no clue kind at a face`);
  const { value } = clue;
  const [lo, hi] = value?.k === "call" && value.fn === "range" ? value.args : [];
  if (lo?.k !== "num" || hi?.k !== "num")
    throw new CompileError(
      `play pictures: ${kind}'s values are no range(a, b) of numbers`,
    );
  for (let v = lo.v; v <= hi.v; v++) {
    const name = json.clues?.[kind]?.said?.[v] ?? "";
    if (!(name in PAINTERS))
      throw new CompileError(
        `play pictures: ${kind}'s value ${v} is said ${JSON.stringify(name)}, which no painter draws`,
      );
  }
}

/** Refuses a `play.heads` whose kinds are not two numbers on their cells, drawn
 * plain, or on a board with no walls for them to stand on. */
function checkHeads({ play }: DescriptionJson, numbers: readonly string[]): void {
  if (play?.heads === undefined) return;
  const { across, down } = play.heads;
  if (across === down) throw new CompileError("play heads: one kind both ways");
  for (const kind of [across, down]) {
    if (!numbers.includes(kind))
      throw new CompileError(`play heads: ${kind} is no number on its cell`);
    if (play.plain?.includes(kind) !== true)
      throw new CompileError(`play heads: ${kind} is not drawn plain (play.plain)`);
  }
  if (play.numbers === undefined || play.given === undefined)
    throw new CompileError("play heads: a board of numbers with walls (play.given)");
}

/** The words a value of a kind drawn as frames or as stones may be said as. */
const DRAWN_WORDS = {
  frames: ["square", "tall", "wide"],
  stones: ["black", "white"],
} as const;

/** Refuses a `play.frames` or a `play.stones` that is no number on its cell,
 * or one some value of whose domain is not said as the board draws it. */
function checkDrawn(
  as: keyof typeof DRAWN_WORDS,
  kind: string,
  d: Description,
  numbers: readonly string[],
  said?: Readonly<Record<string, string>>,
): void {
  if (!numbers.includes(kind))
    throw new CompileError(`play ${as}: ${kind} is no number on its cell`);
  const value = d.clueKinds.get(kind)?.value;
  const [lo, hi] = value?.k === "call" && value.fn === "range" ? value.args : [];
  if (lo?.k !== "num" || hi?.k !== "num")
    throw new CompileError(
      `play ${as}: ${kind}'s values are no range(a, b) of numbers`,
    );
  const words: readonly string[] = DRAWN_WORDS[as];
  for (let v = lo.v; v <= hi.v; v++)
    if (!words.includes(said?.[v] ?? ""))
      throw new CompileError(
        `play ${as}: ${kind}'s value ${v} is not said as a ${as.slice(0, -1)}, ${words.join(", ")}`,
      );
}

/** The alphabet `letters: true` is: capitals from A. */
const FROM_A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * The clue kinds whose values are letters (`letters`), each with its
 * alphabet, drawn, printed, said and written so: a number on its cell of
 * `range(0, n)`, n within the alphabet, on a board with no other number and
 * none of numbers, since a hint says every number term as a letter; `null`
 * where there is none.
 */
export function letteredOf(
  json: DescriptionJson,
  d: Description,
): Record<string, string> | null {
  const lettered = Object.entries(json.clues ?? {}).flatMap(([k, { letters }]) =>
    letters === undefined ? [] : [[k, letters === true ? FROM_A : letters] as const],
  );
  if (lettered.length === 0) return null;
  const numbers = numberKinds(json, d);
  for (const [kind, letters] of lettered) {
    const value = numbers.find(([k]) => k === kind)?.[1].value;
    if (value === undefined)
      throw new CompileError(`clue ${kind}: letters, and no number on its cell`);
    if (new Set(letters).size !== letters.length)
      throw new CompileError(`clue ${kind}: letters ${letters}, which repeat one`);
    const [lo, hi] = value?.k === "call" && value.fn === "range" ? value.args : [];
    if (lo?.k !== "num" || lo.v !== 0 || (hi?.k === "num" && hi.v >= letters.length))
      throw new CompileError(
        `clue ${kind}: letters, of no range(0, n) up to ${letters.at(-1)}`,
      );
  }
  if (numbers.length > 1)
    throw new CompileError(
      `clue ${lettered[0][0]}: letters, beside another number a hint would say as one`,
    );
  if (json.play?.numbers !== undefined)
    throw new CompileError(`clue ${lettered[0][0]}: letters, on a board of numbers`);
  return Object.fromEntries(lettered);
}

/** The clue kinds that are each a number and an arrow (`arrowed`), as numbers
 * on their cells from 0, neither letters nor said; `null` where there is
 * none. */
export function arrowedOf(json: DescriptionJson, d: Description): string[] | null {
  const kinds = Object.entries(json.clues ?? {}).filter(([, c]) => c.arrowed === true);
  if (kinds.length === 0) return null;
  const numbers = numberKinds(json, d);
  for (const [kind, { letters, said }] of kinds) {
    const value = numbers.find(([k]) => k === kind)?.[1].value;
    const lo = value?.k === "call" && value.fn === "range" ? value.args[0] : null;
    if (lo?.k !== "num" || lo.v !== 0 || letters !== undefined || said !== undefined)
      throw new CompileError(
        `clue ${kind}: arrowed, and no number on its cell of range(0, n) said as one`,
      );
  }
  return kinds.map(([kind]) => kind);
}
