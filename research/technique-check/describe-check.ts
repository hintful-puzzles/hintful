/**
 * A description's techniques checked sound against its own rules, read from
 * the description itself: the formulas are evaluated symbolically on a small
 * board, the marks and the answer as z3 variables, and a technique is sound
 * when no binding's premise holds while its conclusion fails, on any answer
 * the rules allow and any marks consistent with it.
 *
 * - **The marks**: each cell's candidates and whether it is placed, as z3
 *   booleans; consistent marks keep the answer's value among a cell's
 *   candidates, and a placed cell has just it.
 * - **The clues**: every clue the board could be dealt, each present or not
 *   (or, for a kind every place carries, with its value unknown), so one
 *   check covers every layout of the size.
 * - **A technique's reading**: `value(c)` is the placed value or `none`, as
 *   the compiled code reads it; `strike(c, d)` and `place(c, d)` are facts
 *   about the answer; a conclusion that is false claims the premise cannot
 *   hold.
 *
 * Bindings are enumerated with their guards; the first `split` binders are
 * concrete in the query, one query each, and the rest are one disjunction.
 */

import { getHeapStatistics } from "node:v8";
import { BUILTINS, type BuiltinName } from "../../src/describe/builtins.ts";
import {
  type ClueKind,
  cellMarkOf,
  type Description,
  type DescriptionJson,
  edgeMarkOf,
  type LibraryJson,
  loadDescription,
  type MarkSort,
  matchedSidesOf,
  relationMarkOf,
  type Technique,
  techniqueOf,
  UNPLACED,
  type VariationJson,
  variationWord,
  withVariations,
} from "../../src/describe/description.ts";
import {
  type Binder,
  commonTerms,
  type Expr,
  isName,
  nameOf,
  parse,
  parseBinders,
} from "../../src/describe/expr.ts";
import { treesOf } from "../../src/describe/load.ts";
import { type GridType, gridNew } from "../../src/engine/board/grid/index.ts";
import { PENTOMINO_LETTERS } from "../../src/engine/board/pentominoes.ts";
import { descValue } from "../../src/engine/contract/desc-error.ts";
import { readLines } from "../../src/engine/fill/bands/segment.ts";
import { readDesc } from "../../src/engine/game-id/desc-reader.ts";
import {
  compass,
  describedSpace,
  type GridSpace,
  laidSpace,
  latinSpace,
  opp,
  pentominoCells,
  pentominoesOver,
  pentominoInner,
  pentominoRim,
  perElement,
  perPlace,
  perValue,
  ray,
  rectCells,
  rectHeight,
  rectInner,
  rectRim,
  rectsOf,
  rectWidth,
  runsOf,
  type SightAt,
  sightAhead,
  sightEntry,
  sightTurn,
  slash,
  step,
  straight,
  tetrominoCells,
  tetrominoesIn,
  tetrominoShape,
  tilingSpace,
  traceBeam,
  within,
} from "../../src/engine/solve/describe-runtime.ts";
import { say } from "../progress.ts";
import { asZ3, type B, fresh, type I, Z3 } from "./pzl.ts";

export type Bx = B | boolean;
export type Nx = I | number;
/** An element's possible identities, each under its guard; `-1` is none. */
type Alt = readonly [number, Bx];

export type V =
  | { k: "bool"; v: Bx }
  | { k: "num"; v: Nx }
  | { k: "elem"; sort: string; alts: readonly Alt[] }
  | { k: "vset"; mem: readonly Bx[] }
  | { k: "eset"; sort: string; mem: readonly Alt[] }
  | { k: "subsets"; of: V }
  | { k: "clues"; kind: string }
  /** One assignment of a filling, its values by cell. */
  | { k: "fill"; vals: ReadonlyMap<number, Nx> }
  /** A list of numbers: its length, and its members as far as the longest it
   * can be, each read only below the length. */
  | { k: "list"; len: Nx; items: readonly Nx[] };

/** Whether a board clue's field is a list, not a number or one an element. */
const isListV = (f: unknown): f is Extract<V, { k: "list" }> =>
  typeof f === "object" && f !== null && "k" in f && f.k === "list";

/** A board clue's field `fn`: a number, a list, or where it is one a cell,
 * the one at `x`. */
function fieldOf(clue: ClueSym, fn: string, x: V | null): V {
  const f = clue.fields?.get(fn);
  if (f === undefined) throw new Error(`no field ${fn}`);
  if (isListV(f)) return f;
  if (!Array.isArray(f)) return { k: "num", v: f as Nx };
  return lift(x as V, fn, (c) => ({ k: "num", v: (f as readonly Nx[])[c] }));
}

/** `nth(v0, i)`: a set's or a list's member at `i`, none past either end. */
function nthOf(v0: V, i: Nx, fn: string): V {
  if (v0.k === "list") return listMember(v0, i);
  // In a set the marks decide, a member is the ith where it is in the
  // set and i of the members before it are.
  if (v0.k === "eset" && v0.mem.some(([, g]) => g !== true)) {
    const at: Alt[] = v0.mem.map(([id, g], j) => {
      const before = sumOf(v0.mem.slice(0, j).map(([, h]) => ite(h, 1, 0)));
      return [id, and(g, cmp("=", before, i))] as const;
    });
    at.push([-1, not(or(...at.map(([, g]) => g)))]);
    return { k: "elem", sort: v0.sort, alts: at.filter(([, g]) => g !== false) };
  }
  // A set built from nothing is a set of values, and has no ith member.
  if (v0.k === "vset" && v0.mem.every((g) => g === false))
    return { k: "elem", sort: "?", alts: [[-1, true]] };
  const L = known(v0, fn);
  const at: Alt[] = L.map((id, j) => [id, cmp("=", i, j)] as const);
  at.push([-1, not(or(...at.map(([, g]) => g)))]);
  return {
    k: "elem",
    sort: v0.k === "eset" ? v0.sort : "?",
    alts: at.filter(([, g]) => g !== false),
  };
}

/** A list's member at `i`, read below its length, and -1 past it. */
function listMember(l: Extract<V, { k: "list" }>, i: Nx): V {
  let acc: Nx = -1;
  for (let j = l.items.length - 1; j >= 0; j--)
    acc = ite(and(cmp("=", i, j), cmp(">", l.len, j)), l.items[j], acc);
  return { k: "num", v: acc };
}

// --- truths and numbers that simplify their constants -----------------------

export function and(...xs: Bx[]): Bx {
  const r: B[] = [];
  for (const x of xs) {
    if (x === false) return false;
    if (x !== true) r.push(x);
  }
  return r.length === 0 ? true : r.length === 1 ? r[0] : Z3.And(...r);
}
export function or(...xs: Bx[]): Bx {
  const r: B[] = [];
  for (const x of xs) {
    if (x === true) return true;
    if (x !== false) r.push(x);
  }
  return r.length === 0 ? false : r.length === 1 ? r[0] : Z3.Or(...r);
}
export const not = (x: Bx): Bx => (typeof x === "boolean" ? !x : Z3.Not(x));
export const implies = (a: Bx, b: Bx): Bx => or(not(a), b);
function iff(a: Bx, b: Bx): Bx {
  if (typeof a === "boolean") return a ? b : not(b);
  if (typeof b === "boolean") return b ? a : not(a);
  return a.eq(b);
}
function ite(c: Bx, a: Nx, b: Nx): Nx {
  if (c === true) return a;
  if (c === false) return b;
  if (typeof a === "number" && typeof b === "number" && a === b) return a;
  return Z3.If(c, asZ3(a), asZ3(b));
}
export function cmp(op: string, a: Nx, b: Nx): Bx {
  if (typeof a === "number" && typeof b === "number")
    switch (op) {
      case "=":
        return a === b;
      case "!=":
        return a !== b;
      case "<":
        return a < b;
      case "<=":
        return a <= b;
      case ">":
        return a > b;
      case ">=":
        return a >= b;
    }
  const x = asZ3(a);
  const y = asZ3(b);
  switch (op) {
    case "=":
      return x.eq(y);
    case "!=":
      return x.neq(y);
    case "<":
      return x.lt(y);
    case "<=":
      return x.le(y);
    case ">":
      return x.gt(y);
    case ">=":
      return x.ge(y);
  }
  throw new Error(`no comparison ${op}`);
}
function arith(op: string, a: Nx, b: Nx): Nx {
  if (typeof a === "number" && typeof b === "number")
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
    }
  const x = asZ3(a);
  const y = asZ3(b);
  switch (op) {
    case "+":
      return x.add(y);
    case "-":
      return x.sub(y);
    case "*":
      return x.mul(y);
  }
  throw new Error(`no arithmetic ${op} here`);
}
/** `a mod b` as the compiled code's `%` reads it, its sign the left side's:
 * z3's own is never negative. */
function remainder(a: Nx, b: Nx): Nx {
  if (typeof a === "number" && typeof b === "number") return a % b;
  const x = asZ3(a);
  const y = asZ3(b);
  return Z3.If(x.lt(0), x.neg().mod(y).neg(), x.mod(y));
}
const sumOf = (xs: Nx[]): Nx => xs.reduce<Nx>((s, x) => arith("+", s, x), 0);

// --- a small board ------------------------------------------------------------

/** `blocks(rw, rh)`: an `n × n` board, `n = rw·rh`, cut into `rw × rh`
 * rectangles, as cell indices in reading order. */
function blocks(rw: number, rh: number): number[][] {
  const n = rw * rh;
  const out: number[][] = [];
  for (let by = 0; by < rw; by++)
    for (let bx = 0; bx < rh; bx++) {
      const part: number[] = [];
      for (let y = by * rh; y < (by + 1) * rh; y++)
        for (let x = bx * rw; x < (bx + 1) * rw; x++) part.push(y * n + x);
      out.push(part);
    }
  return out;
}

/** A clue the board may be dealt: where it sits, whether it is there, and
 * its value. */
export interface ClueSym {
  at: number;
  present: Bx;
  v: V;
  /** A clue at the board's fields, by name: a number, one an element by
   * element, or a list. */
  fields?: ReadonlyMap<string, ClueField>;
}

/** A board clue's field: a number, one an element by element, or a list. */
type ClueField = Nx | readonly Nx[] | Extract<V, { k: "list" }>;

/** The clues at the board each kind of them is checked with, each present
 * or not: two, so a technique comparing two is checked as one reading one. A
 * kind whose records are lists, each a line's reading (Crossing's numbers),
 * is checked with one a line, or a board whose every line reads one has no
 * answer. */
const BOARD_CLUES = 2;

/** A partition the board may be dealt: every connected region it could have
 * up to {@link REGION_CELLS} cells, each a part or not. */
interface PartitionSym {
  parts: number[][];
  present: readonly Bx[];
}

export interface Board {
  sp: GridSpace;
  order: number;
  /** The largest number a value set holds: values and row indices alike. */
  top: number;
  /** The most assignments of a filling listed one by one, past which it is
   * quantified over, where not {@link LISTED_FILLS}. */
  listedFills?: number;
  ans: I[];
  known: B[];
  cand: Bx[][];
  clues: Map<string, ClueSym[]>;
  regions: Map<string, PartitionSym>;
  /** Each relation the board deals, by name: whether `b` is in `name(a)`, by
   * `a` and `b`. */
  relations: ReadonlyMap<string, readonly (readonly Bx[])[]>;
  /** Constraints on the clue variables themselves (a value's range), and on
   * which regions a partition has. */
  clueDomain: Bx[];
  /** The description's sizes the board was built at, where they are not its
   * order alone. */
  sizes: ReadonlyMap<string, Nx>;
  /** The most cells a dealt partition's region has ({@link regionCells}). */
  regionCells: number;
  /** The mark on the edges, a tiling's angles, or the cells of an answer on
   * the edges, where the description has one that means something of the
   * answer: its name, what it sits on, each element's candidates, and what
   * each one's mark means, as the answer reads it (`edgeMeaning`). */
  edgeMark: {
    name: string;
    sort: MarkSort;
    of: Expr;
    notation: Expr;
    cand: Bx[][];
    meaning: (Nx | null)[];
  } | null;
  /** The mark on the cells naming a clue, where the description has one
   * (Galaxies' arrow to a dot): its name, the kind it names, what a cell
   * naming a clue means of the answer, whether each cell names each clue
   * (by cell, then clue index), and each meaning as it is read. Made once
   * the clues are dealt. */
  cellMark: {
    name: string;
    kind: string;
    means: Expr;
    names: Bx[][];
    meaning: Map<number, Bx>;
  } | null;
  /** The relation over the edges, where the description keeps one (Loopy's
   * pairs): its name, and whether each two edges are known alike, or known
   * opposite, by edge and edge, one unknown a pair. An edge is alike itself. */
  relation: {
    name: string;
    alike: readonly (readonly Bx[])[];
    opposite: readonly (readonly Bx[])[];
  } | null;
}

/**
 * The tilings a board of a tiling (Loopy's) is checked on, by order: the
 * type and size `gridNew` builds. Order 3 holds a dot of four edges and a
 * face of four (the square's), a dot of three (each), a face of three and of
 * six; order 4 the same larger, with dots of five and six and faces of five.
 */
const TILINGS: Readonly<
  Record<number, readonly (readonly [GridType, number, number])[]>
> = {
  3: [
    ["square", 2, 2],
    ["triangular", 2, 1],
    ["honeycomb", 2, 1],
  ],
  4: [
    ["square", 3, 2],
    ["triangular", 2, 2],
    ["cairo", 2, 2],
  ],
};

/**
 * The boards of lines laid across pegs a description of them is checked on
 * (`space.tiling: lines`), by order: pegs across and down, and the lines and
 * crossings as an ID writes them. Dealt boards (2026-12-24) whose pegs take
 * four lines and six, on which every kind of step is made, and one at each
 * order with more answers than one.
 */
const LAID: Readonly<Record<number, readonly (readonly [number, number, string])[]>> = {
  3: [
    [4, 4, "0-11,0-14,3-7,3-8,7-8,7-12,7-14,8-12,8-14,11-14_uouououo"],
    [4, 4, "2-3,2-13,3-4,3-7,3-8,3-13,3-14,4-13,7-8,13-14_uuuuuoo"],
    [4, 4, "0-7,0-9,2-7,2-9,4-8,4-9,7-9,7-14,8-9,9-14_o"],
  ],
  4: [
    [4, 4, "1-8,1-14,3-4,3-8,3-13,3-14,4-8,8-12,8-13,8-14,12-13,13-14_uuuou"],
    [4, 4, "1-6,1-7,1-10,1-12,5-10,5-11,6-10,6-11,6-15,7-10,10-11,10-12,11-15_uoouuuu"],
    [4, 4, "2-4,2-7,2-11,2-13,4-8,4-11,4-13,7-8,7-11,7-12,8-12,8-13,11-13_uuuuuuuuuo"],
  ],
};

/** The space of the `i`th of {@link LAID} at `order`. */
function laidOf(order: number, i: number): GridSpace {
  const at = LAID[order]?.[i];
  if (at === undefined) throw new Error(`no lines ${i} at order ${order}`);
  const [w, h, desc] = at;
  const key = `lines ${desc}`;
  const kept = tilingGrids.get(key);
  if (kept !== undefined) return kept;
  const sp = laidSpace(descValue(readDesc(desc, (r) => readLines(r, w, h))), w, h);
  tilingGrids.set(key, sp);
  return sp;
}

/** The size naming which of {@link LAID} a board of lines is. */
const LAID_SIZE = "lines";

/** The size naming which of {@link TILINGS} a board of a tiling is. */
const TILING_SIZE = "tiling";

const tilingGrids = new Map<string, GridSpace>();

/** The space of the `i`th of {@link TILINGS} at `order`, built once. */
function tilingOf(order: number, i: number): GridSpace {
  const at = TILINGS[order]?.[i];
  if (at === undefined) throw new Error(`no tiling ${i} at order ${order}`);
  const key = at.join(" ");
  const kept = tilingGrids.get(key);
  if (kept !== undefined) return kept;
  const sp = tilingSpace(gridNew(at[0], at[1], at[2], null));
  tilingGrids.set(key, sp);
  return sp;
}

/** Of the boards `sizings` gives, one for each way the sizes that `d`'s rules or
 * `stated` (the technique and its plants) name can stand: a size that neither
 * names makes boards alike in all that is asked (Pentominoes' `cut`, which three
 * of its techniques read). A size the board itself is built by is always read. */
export function sizingsRead(
  d: Description,
  order: number,
  stated: unknown,
): Map<string, number>[] {
  const all = sizings(d, order);
  if (d.json.space.tiling !== undefined) return all;
  const { answer, define, shape, rules, clues, marks, space } = d.json;
  const said = JSON.stringify([
    answer,
    define,
    shape,
    rules,
    clues,
    marks,
    space,
    stated,
  ]);
  const read = new Set(said.match(/\w+/g));
  const kept = new Map<string, Map<string, number>>();
  for (const sizes of all) {
    const key = JSON.stringify([...sizes].filter(([n]) => read.has(n)));
    if (!kept.has(key)) kept.set(key, sizes);
  }
  return [...kept.values()];
}

/** How a size of a board reads in a result line: a tiling by its type and
 * size, any other as `name=value`. */
export function sizeLabel(order: number, name: string, v: number): string {
  if (name !== TILING_SIZE) return `${name}=${v}`;
  const at = TILINGS[order]?.[v];
  return at === undefined ? `${name}=${v}` : `${at[0]} ${at[1]}x${at[2]}`;
}

/**
 * The most cells a region of a dealt partition is checked with, by order. A
 * Keen cage holds up to six, but every region of four on a 4×4 board took
 * the checker past a 4 GB heap (2026-10-31), so a technique that reads one
 * region is checked on every shape up to these sizes and no larger.
 */
const REGION_CELLS: Readonly<Record<number, number>> = { 3: 4, 4: 3 };

/**
 * The most cells a region of a dealt partition is checked with in `d`'s
 * world at `order`: {@link REGION_CELLS}, or where no board with regions that
 * small has an answer, one more. Tectonic's every 2×2 block holds four
 * numbers, so only an area of four holds a 4, and with areas of three no
 * board has an answer (2026-11-01: each of Seismic's techniques took about
 * 30 s and 0.5 GB with areas of four on a 4×4).
 */
export async function regionCells(
  d: Description,
  order: number,
  sizes: ReadonlyMap<string, number> = new Map(),
): Promise<number> {
  if (inTetrominoes(d)) return TETROMINO_REGION.most;
  const base = REGION_CELLS[order] ?? 2;
  return (await hasAnswer(d, order, sizes, base)) ? base : base + 1;
}

/** The cells a region round a tetromino is checked with: the piece's four, up
 * to all but another's on the least board that has an answer, four by three. */
const TETROMINO_REGION = { least: 4, most: 8 };

/** Whether every group the cells outside `part` fall into, side by side, has
 * room for a region of `least` cells: where one has not, no partition holds
 * the part. */
function leavesRoom(sp: GridSpace, part: readonly number[], least: number): boolean {
  const left = new Set(sp.cells.filter((c) => !part.includes(c)));
  for (const c of left) {
    left.delete(c);
    const group = [c];
    for (const x of group)
      for (const y of sp.adj4[x]) if (left.delete(y)) group.push(y);
    if (group.length < least) return false;
  }
  return true;
}

/** Every connected set of up to `most` cells of the grid, each in reading
 * order, smaller first. */
function connectedRegions(sp: GridSpace, most: number): number[][] {
  const seen = new Set<string>();
  let layer: number[][] = sp.cells.map((c) => [c]);
  const out: number[][] = [];
  for (let size = 1; size <= most && layer.length > 0; size++) {
    out.push(...layer);
    const next: number[][] = [];
    for (const r of layer)
      for (const c of r)
        for (const n of sp.adj4[c]) {
          if (r.includes(n)) continue;
          const grown = [...r, n].sort((a, b) => a - b);
          const key = grown.join(",");
          if (seen.has(key)) continue;
          seen.add(key);
          next.push(grown);
        }
    layer = next;
  }
  return out;
}

let boardCount = 0;

/** Whether `how` cuts blocks of two sizes, `blocks(a, b)`. */
const isBlocks = (how: Expr): boolean =>
  how.k === "call" &&
  how.fn === "blocks" &&
  how.args.length === 2 &&
  how.args.every((a) => a.k === "name" || a.k === "num");

/** The partition among `d`'s units, by name and how it is made. */
function unitRegion(d?: Description): [string, Expr] | null {
  const space = d?.json.space;
  return (
    Object.entries(space?.regions ?? {}).find(([n]) => space?.units.includes(n)) ?? null
  );
}

/**
 * Why no board of `d`, a variation of `file`, is built, or `null`. Boxes a
 * board deals are built as one tiling, the blocks a `blocks(a, b)` of the
 * order would cut: every 4x4 jigsaw up to symmetry would multiply Solo's
 * 44-minute check twentyfold. A ruleset that deals what every other board
 * cuts by a formula (Solo's Jigsaw) is not built, since those blocks are
 * the other boards' already.
 */
export function unbuilt(d: Description, file: DescriptionJson): string | null {
  const unit = unitRegion(d);
  if (unit === null || isBlocks(unit[1])) return null;
  const dealt = isName(unit[1], "dealt");
  if (dealt && isName(file.space.regions?.[unit[0]] ?? null, "dealt")) return null;
  return `its ${unit[0]} partition is ${dealt ? "dealt" : "a formula"}, and every other board's blocks stand in for it`;
}

/**
 * The grid of `d`'s board of `order`: a Latin square, or where a partition is
 * among its units, a Sudoku whose boxes are that partition's `blocks(a, b)`
 * at the sizes that make the order, the squarest boxes first, with its
 * diagonals where `d` has them.
 */
/** Whether the size `name` can only be 1, which makes the side it sizes a
 * line at every order, as a literal 1 does. */
const oneRow = (d: Description, name: string): boolean => d.json.sizes[name]?.max === 1;

/** The board of a tiling, or of lines laid across pegs, that `more` names. */
const tiledSpace = (
  tiling: unknown,
  order: number,
  more: ReadonlyMap<string, number>,
): GridSpace =>
  tiling === "lines"
    ? laidOf(order, more.get(LAID_SIZE) ?? 0)
    : tilingOf(order, more.get(TILING_SIZE) ?? 0);

/** The shape of the one of `places` that holds exactly the cells of `S`, -1
 * where none does. */
function shapeOfSet(
  sp: GridSpace,
  S: V,
  fn: string,
  places: readonly { readonly shape: number; readonly cells: readonly number[] }[],
): V {
  if (S.k === "vset" && S.mem.every((g) => g === false)) return { k: "num", v: -1 };
  if (S.k !== "eset") throw new TypeError(`${fn}: not a set`);
  const mem = sp.cells.map((c) => inEset(c, S));
  const held = new Map<number, Bx[]>();
  for (const { shape, cells } of places)
    held.set(shape, [
      ...(held.get(shape) ?? []),
      and(...mem.map((g, c) => (cells.includes(c) ? g : not(g)))),
    ]);
  let v: Nx = -1;
  for (const [shape, ways] of held) v = ite(or(...ways), shape, v);
  return { k: "num", v };
}

/** Whether a deal grows its regions round tetrominoes, whose least board with
 * an answer is four wide and three high. */
const inTetrominoes = (d: Description): boolean =>
  "tetrominoes" in (d.json.deal?.sample ?? {});

/** Whether the answer is a division into pentominoes, which tile no square of a
 * checked order: its board is five wide and the order high. */
function inPentominoes(d: Description): boolean {
  const sample = d.json.deal?.sample;
  return sample !== undefined && "walls" in sample && "pentominoes" in sample.walls;
}

function spaceOf(
  order: number,
  d?: Description,
  more: ReadonlyMap<string, number> = new Map(),
): { sp: GridSpace; sizes: ReadonlyMap<string, number> } {
  const space = d?.json.space;
  const unit = unitRegion(d);
  if (d === undefined || space === undefined)
    return { sp: latinSpace(order), sizes: new Map() };
  // A tiling or a board of lines is one of the order's, which its sizing names.
  if (space.tiling !== undefined)
    return { sp: tiledSpace(space.tiling, order, more), sizes: new Map() };
  // A board of parts (Map's regions) has as many cells as the square of the
  // order, their count a size left open up to it; their neighbors are any
  // relation on them.
  if (space.grid === undefined)
    return { sp: describedSpace(space.units, order * order, 1), sizes: new Map() };
  // A side the description fixes (Guess's one row) is its own; any other is
  // the order.
  const side = (s: Expr): number =>
    s.k === "num" ? s.v : oneRow(d, nameOf(s) ?? "") ? 1 : order;
  const wide = inPentominoes(d) ? 5 : inTetrominoes(d) ? 4 : side(space.grid.w);
  if (unit === null)
    return {
      sp: describedSpace(
        space.units,
        wide,
        side(space.grid.h),
        [],
        space.edges === "king" ? "king" : "square",
      ),
      sizes: new Map(),
    };
  const { names, fits } = blockFits(d, unit[1], order);
  if (fits.length === 0) throw new Error(`no board of order ${order}`);
  const [a, b] = fits[0];
  return {
    sp: describedSpace(space.units, order, order, blocks(a, b)),
    sizes: new Map(
      (
        [
          [names[0], a],
          [names[1], b],
        ] as const
      ).filter(([name]) => !/^\d+$/.test(name)),
    ),
  };
}

/**
 * The blocks `blocks(a, b)` cuts a board of `order` into, each side's width
 * and height, the squarest first; none where no sizes the rules allow tile
 * it. Each side is a number or a size the params give. A dealt partition
 * stands as the blocks of two sides of at least 2, as `unbuilt` says.
 */
function blockFits(
  d: Description,
  how: Expr,
  order: number,
): { names: readonly [string, string]; fits: (readonly [number, number])[] } {
  // The names are numbers, so no size is read off a dealt board's blocks.
  if (isName(how, "dealt"))
    return {
      names: ["0", "0"],
      fits: Array.from({ length: order }, (_, i) => i + 1)
        .filter((a) => a >= 2 && order % a === 0 && order / a >= 2)
        .map((a) => [a, order / a] as const)
        .sort((x, y) => Math.min(...y) - Math.min(...x)),
    };
  if (how.k !== "call" || !isBlocks(how))
    throw new Error("partition: only blocks(a, b) is checked");
  const m = how.args.map((a) => (a.k === "num" ? String(a.v) : (nameOf(a) ?? "")));
  const range = (name: string): number[] => {
    if (/^\d+$/.test(name)) return [Number(name)];
    const s = d.json.sizes[name];
    if (s === undefined) throw new Error(`blocks: no size ${name}`);
    const { min } = s;
    // A block's side is at most the order, whatever the rules allow.
    const max = Math.min(s.max ?? order, order);
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  };
  return {
    names: [m[0] as string, m[1] as string],
    fits: range(m[0])
      .flatMap((a) => range(m[1]).map((b) => [a, b] as const))
      .filter(([a, b]) => a * b === order)
      .sort((x, y) => Math.min(...y) - Math.min(...x)),
  };
}

/** The size the answer's domain ends at, where it is `range(a, s)` of a
 * size the grid does not give (Guess's colors), or `null`: a board's
 * values then reach it, past the order. */
function domainBound(d: Description): string | null {
  const e = d.domain;
  if (e.k !== "call" || e.fn !== "range") return null;
  const hi = e.args[1];
  const { grid } = d.json.space;
  return hi.k === "name" &&
    hi.name in d.json.sizes &&
    !isName(grid?.w ?? null, hi.name) &&
    !isName(grid?.h ?? null, hi.name)
    ? hi.name
    : null;
}

/** The number the answer's domain ends at where it is `range(a, k)` of a
 * number (Map's four colors), of sizes the board fixes (Bridges' `maxb +
 * 1`), of the board's squares (`|cells|`, `boardCells`), or of a region's size (Seismic's `|cells(area(c))|`, up to the
 * `regionCells` the board deals), which a board's values reach whatever its
 * order; `0` elsewhere. */
function domainEnd(
  d: Description,
  fixed: ReadonlyMap<string, number> = new Map(),
  regionCells = 0,
  boardCells = 0,
): number {
  // A domain stated as the values of a range that pass a test (Rome's goal,
  // a value no arrow is) ends where the range does.
  const e =
    d.domain.k === "agg" && d.domain.fn === "set" && d.domain.binders[0]?.kind === "in"
      ? d.domain.binders[0].of
      : d.domain;
  if (e.k !== "call" || e.fn !== "range") return 0;
  const value = (x: Expr): number | null => {
    if (x.k === "num") return x.v;
    if (x.k === "name") return fixed.get(x.name) ?? null;
    if (x.k === "size" && x.of.k === "name" && x.of.name === "cells") return boardCells;
    // A region's size is at most the most cells a dealt region holds.
    if (x.k === "size" && x.of.k === "call" && x.of.fn === "cells") return regionCells;
    if (x.k !== "bin" || !["+", "-", "*"].includes(x.op)) return null;
    const a = value(x.a);
    const b = value(x.b);
    if (a === null || b === null) return null;
    return x.op === "+" ? a + b : x.op === "-" ? a - b : a * b;
  };
  return value(e.args[1]) ?? 0;
}

/** The description's mark on an edge, an angle or a cell's own values, with
 * the set of values its notation is. */
export function checkedEdgeMark(d: Description | null) {
  if (d === null) return null;
  const mark = edgeMarkOf(d.json);
  if (mark === null) return null;
  const notation = d.json.marks?.[mark.name]?.notation;
  const set =
    notation === undefined || notation === null ? null : /^set of (.*)$/.exec(notation);
  if (set === null)
    throw new Error(`${mark.name}: only a mark that is a set of values is checked`);
  return { ...mark, values: set[1] };
}

/** How many places on `sp` a mark of `sort` sits on. */
export function markPlaces(sort: MarkSort, sp: Board["sp"]): number {
  const places: Record<MarkSort, number> = {
    edge: sp.edgeEnds.length / 2,
    angle: sp.angles.length,
    face: sp.faces.length,
    cell: sp.cells.length,
  };
  return places[sort];
}

/** An unknown for each value each place of `mark` may hold, on board `tag`. */
function boardEdgeMark(
  mark: NonNullable<ReturnType<typeof checkedEdgeMark>>,
  sp: Board["sp"],
  tag: string,
  top: number,
): Board["edgeMark"] {
  const marked = markPlaces(mark.sort, sp);
  return {
    name: mark.name,
    sort: mark.sort,
    of: mark.of,
    notation: parse(mark.values),
    // 0 among them: a corner's count of lines is 0 to 2. The notation
    // holds each to the values it names.
    cand: Array.from({ length: marked }, (_, e) =>
      Array.from(
        { length: Math.max(top, MARK_TOP) + 1 },
        (_, n): Bx => Z3.Bool.const(`${tag}_mark_${e}_${n}`),
      ),
    ),
    meaning: Array.from({ length: marked }, () => null),
  };
}

/** Each two edges known alike or opposite or neither, an unknown each a pair,
 * shared by its two orders; empty rows where no mark relates them. */
function relationUnknowns(tag: string, edgeCount: number, related: boolean) {
  const alike: Bx[][] = Array.from({ length: edgeCount }, () => []);
  const opposite: Bx[][] = Array.from({ length: edgeCount }, () => []);
  if (related)
    for (let e = 0; e < edgeCount; e++) {
      alike[e][e] = true;
      opposite[e][e] = false;
      for (let f = e + 1; f < edgeCount; f++) {
        alike[e][f] = alike[f][e] = Z3.Bool.const(`${tag}_alike_${e}_${f}`);
        opposite[e][f] = opposite[f][e] = Z3.Bool.const(`${tag}_opposite_${e}_${f}`);
      }
    }
  return { alike, opposite };
}

function makeBoard(
  order: number,
  d?: Description,
  more: ReadonlyMap<string, number> = new Map(),
  cells: number = REGION_CELLS[order] ?? 2,
): Board {
  const space = spaceOf(order, d, more);
  const { sp } = space;
  const fixed = new Map([...space.sizes, ...more]);
  const tag = `b${boardCount++}`;
  const n = sp.cells.length;
  // A tiling's order names its boards, and no number on it: its values are
  // its domain's, and its marks' are counted apart (`MARK_TOP`).
  const top = sp.tiling
    ? Math.max(2, d === undefined ? 0 : domainEnd(d))
    : Math.max(order, d === undefined ? 0 : domainEnd(d, fixed, cells, n));
  // A count wider than the board (Mines' mines) is one unknown, which is
  // every value it can take at once: its worlds' union.
  const sizes = new Map<string, Nx>(fixed);
  const clueDomain: Bx[] = [];
  if (d !== undefined)
    for (const name of openSizes(d, order)) {
      const v = Z3.Int.const(`${tag}_size_${name}`);
      sizes.set(name, v);
      const { min } = d.json.sizes[name];
      clueDomain.push(and(cmp(">=", v, min), cmp("<=", v, n)));
    }
  // The answer's values sit on its cells, or on its edges (Separate's).
  const held = d?.answerSort === "edge" ? sp.edges.length : n;
  const ans = Array.from({ length: held }, (_, c) => Z3.Int.const(`${tag}_ans_${c}`));
  const known = Array.from({ length: held }, (_, c) =>
    Z3.Bool.const(`${tag}_known_${c}`),
  );
  const cand = Array.from({ length: held }, (_, c) =>
    Array.from(
      { length: top + 1 },
      (_, d): Bx => (d === 0 ? false : Z3.Bool.const(`${tag}_cand_${c}_${d}`)),
    ),
  );
  // Every relation on the cells, each pair in it or not, a cell with itself
  // too: nothing the description says makes one symmetric.
  const relations = new Map(
    Object.keys(d?.json.space.relations ?? {}).map((name) => [
      name,
      sp.cells.map((a) =>
        sp.cells.map((b): Bx => Z3.Bool.const(`${tag}_${name}_${a}_${b}`)),
      ),
    ]),
  );
  const edgeCount = sp.edgeEnds.length / 2;
  const mark = checkedEdgeMark(d ?? null);
  const relName = d === undefined ? null : relationMarkOf(d.json);
  const { alike, opposite } = relationUnknowns(tag, edgeCount, relName !== null);
  return {
    sp,
    order,
    top,
    ans,
    known,
    cand,
    clues: new Map(),
    regions: new Map(),
    relations,
    regionCells: cells,
    clueDomain,
    sizes,
    edgeMark: mark === null ? null : boardEdgeMark(mark, sp, tag, top),
    cellMark: null,
    relation: relName === null ? null : { name: relName, alike, opposite },
  };
}

/** What cell `c` naming clue `i` means of the answer: the mark's `means`,
 * read in a rule. */
export function cellMeaning(ctx: Ctx, c: number, i: number): Bx {
  const mark = ctx.board.cellMark;
  if (mark === null) throw new Error("no mark naming a clue");
  const key = i * ctx.board.sp.cells.length + c;
  const known = mark.meaning.get(key);
  if (known !== undefined) return known;
  const v = bool(
    evaluate(
      mark.means,
      new Map([
        ["at", elem("cell", c)],
        ["v", elem(`clue ${mark.kind}`, i)],
      ]),
      { ...ctx, mode: "rule", concluding: false, supposed: [] },
    ),
    mark.name,
  );
  mark.meaning.set(key, v);
  return v;
}

/** The largest value an edge's mark is checked holding, where the board's
 * order is smaller. */
const MARK_TOP = 3;

/** What edge or angle `e`'s mark means of the answer: its `of`, read in a
 * rule. */
export function edgeMeaning(ctx: Ctx, e: number): Nx {
  const mark = ctx.board.edgeMark;
  if (mark === null) throw new Error("no mark on the edges");
  const known = mark.meaning[e];
  if (known !== null) return known;
  const v = num(
    evaluate(mark.of, new Map([["at", elem(mark.sort, e)]]), {
      ...ctx,
      mode: "rule",
      concluding: false,
      supposed: [],
    }),
    mark.name,
  );
  mark.meaning[e] = v;
  return v;
}

/** The sizes an `order` board does not fix whose range is wider than its
 * cells, so that no size of the board holds them all: each is checked as one
 * unknown, not a world a value. The answer's domain's bound is not one. */
function openSizes(d: Description, order: number): string[] {
  const { grid } = d.json.space;
  const { sp, sizes } = spaceOf(order, d);
  const bound = domainBound(d);
  return Object.entries(d.json.sizes)
    .filter(
      ([name, { max }]) =>
        name !== "order" &&
        name !== "w" &&
        name !== "h" &&
        !isName(grid?.w ?? null, name) &&
        !isName(grid?.h ?? null, name) &&
        name !== bound &&
        !sizes.has(name) &&
        (max === undefined || max > sp.cells.length),
    )
    .map(([name]) => name);
}

/** Every partition the description deals, symbolically, and the rule that
 * the regions present cover each cell once. */
function dealPartitions(d: Description, board: Board): void {
  for (const [name, how] of Object.entries(d.json.space.regions ?? {})) {
    // A partition among the units is the space's boxes.
    if (d.json.space.units.includes(name)) continue;
    if (!isName(how, "dealt"))
      throw new Error(`partition ${name}: only a dealt one is checked`);
    const { least } = TETROMINO_REGION;
    const parts = connectedRegions(board.sp, board.regionCells).filter(
      (part) =>
        !inTetrominoes(d) ||
        (part.length >= least && leavesRoom(board.sp, part, least)),
    );
    const present = parts.map((_, i) => Z3.Bool.const(`${name}_${i}_${boardCount}`));
    board.regions.set(name, { parts, present });
    for (const c of board.sp.cells) {
      const holding = present.filter((_, i) => parts[i].includes(c));
      board.clueDomain.push(or(...holding));
      for (let i = 0; i < holding.length; i++)
        for (let j = i + 1; j < holding.length; j++)
          board.clueDomain.push(not(and(holding[i], holding[j])));
    }
  }
}

/** The element sort a clue kind's place is: a partition's region, or a
 * sort of the grid's own. */
const placeSort = (board: Board, at: string): string =>
  board.regions.has(at) ? `region ${at}` : at;

// --- evaluation ---------------------------------------------------------------

export interface Ctx {
  board: Board;
  d: Description;
  /** A technique reads the marks; a rule reads the answer. */
  mode: "technique" | "rule";
  concluding: boolean;
  /** The `with`s the formula is inside, innermost first. */
  supposed: readonly Supposition[];
}

/** `with place(c, v)`: the cell, its alternatives under their guards (or a
 * set's members under theirs), and the value it is supposed to hold. */
interface Supposition {
  at: readonly Alt[];
  v: Nx;
}

type Env = ReadonlyMap<string, V>;

export const bool = (v: V, what: string): Bx => {
  if (v.k !== "bool") throw new TypeError(`${what}: not a truth`);
  return v.v;
};
const num = (v: V, what: string): Nx => {
  if (v.k !== "num") throw new TypeError(`${what}: not a number`);
  return v.v;
};
const alts = (v: V, what: string): readonly Alt[] => {
  // The first of an empty set of elements, which reads as the number -1.
  if (v.k === "num" && v.v === -1) return [[-1, true]];
  if (v.k !== "elem") throw new TypeError(`${what}: not an element`);
  return v.alts;
};
const elem = (sort: string, id: number): V => ({ k: "elem", sort, alts: [[id, true]] });
/** The values `step` reads as a direction. */
const DIRECTIONS = [1, 2, 3, 4] as const;
const allOf = (sort: string, ids: readonly number[]): V => ({
  k: "eset",
  sort,
  mem: ids.map((id) => [id, true] as const),
});

/** An ordered set's members where every one is certain, as a line or a
 * slot's sight is: what reading a position in it needs. */
function known(v: V, what: string): number[] {
  if (v.k !== "eset" || v.mem.some(([, g]) => g !== true))
    throw new TypeError(`${what}: not a set whose members are known (a ${v.k})`);
  return v.mem.map(([id]) => id);
}

/** A value per alternative of an element, joined under the alternatives'
 * guards, which are exclusive. */
function lift(v: V, what: string, f: (id: number) => V): V {
  const as = alts(v, what).filter(([, g]) => g !== false);
  const parts = as.map(([id, g]) => [g, f(id)] as const);
  return join(parts);
}

function join(parts: readonly (readonly [Bx, V])[]): V {
  if (parts.length === 0) throw new Error("nothing to join");
  if (parts.length === 1 && parts[0][0] === true) return parts[0][1];
  const first = parts[0][1];
  switch (first.k) {
    case "bool":
      return { k: "bool", v: or(...parts.map(([g, x]) => and(g, bool(x, "join")))) };
    case "num": {
      let acc: Nx = num(parts[parts.length - 1][1], "join");
      for (let i = parts.length - 2; i >= 0; i--)
        acc = ite(parts[i][0], num(parts[i][1], "join"), acc);
      return { k: "num", v: acc };
    }
    case "elem": {
      const out = new Map<number, Bx>();
      for (const [g, x] of parts)
        for (const [id, h] of alts(x, "join"))
          out.set(id, or(out.get(id) ?? false, and(g, h)));
      return { k: "elem", sort: first.sort, alts: [...out] };
    }
    case "vset": {
      const mem = first.mem.map((_, d) =>
        or(
          ...parts.map(([g, x]) =>
            and(g, x.k === "vset" ? (x.mem[d] ?? false) : false),
          ),
        ),
      );
      return { k: "vset", mem };
    }
    case "eset": {
      const out = new Map<number, Bx>();
      for (const [g, x] of parts)
        if (x.k === "eset")
          for (const [id, h] of x.mem) out.set(id, or(out.get(id) ?? false, and(g, h)));
      return { k: "eset", sort: first.sort, mem: [...out] };
    }
    case "list": {
      // No clue (a number -1) is a list of length -1, equal to no list dealt.
      const lists = parts.map(([g, x]) => {
        if (x.k === "num" && x.v === -1)
          return [
            g,
            { k: "list", len: -1, items: [] } as Extract<V, { k: "list" }>,
          ] as const;
        if (x.k !== "list") throw new Error(`cannot join a list with ${x.k}`);
        return [g, x] as const;
      });
      const longest = Math.max(...lists.map(([, x]) => x.items.length));
      const pick = (at: (x: Extract<V, { k: "list" }>) => Nx): Nx => {
        let acc = at(lists[lists.length - 1][1]);
        for (let i = lists.length - 2; i >= 0; i--)
          acc = ite(lists[i][0], at(lists[i][1]), acc);
        return acc;
      };
      return {
        k: "list",
        len: pick((x) => x.len),
        items: Array.from({ length: longest }, (_, i) => pick((x) => x.items[i] ?? 0)),
      };
    }
    default:
      throw new Error(`cannot join ${first.k}`);
  }
}

/** The element none, of any sort. */
const NONE: V = { k: "elem", sort: "none", alts: [[-1, true]] };

function vsetOf(board: Board, members: (d: number) => Bx, top = board.top): V {
  return {
    k: "vset",
    mem: Array.from({ length: top + 1 }, (_, d) => members(d)),
  };
}

/** The least and most a number can be, read off its form where it is built
 * of numerals, `ite`, sums and products (a count, `index`, `4 * index(i, U)
 * + index(j, U)`), and `null` where it reads anything else. */
function bounds(
  x: Nx,
  seen = new Map<number, readonly [number, number] | null>(),
): readonly [number, number] | null {
  if (typeof x === "number") return [x, x];
  if (Z3.isIntVal(x)) {
    const v = Number(x.value());
    return [v, v];
  }
  if (!Z3.isApp(x)) return null;
  // A term is a graph that shares its parts, and walked as a tree it is
  // exponential: each part is bounded once.
  const id = x.id();
  const known = seen.get(id);
  if (known !== undefined) return known;
  seen.set(id, null);
  const b = boundsOf(x, seen);
  seen.set(id, b);
  return b;
}

function boundsOf(
  x: Extract<Nx, object>,
  seen: Map<number, readonly [number, number] | null>,
): readonly [number, number] | null {
  const name = x.decl().name();
  const args = x.children() as Nx[];
  // An `ite`'s condition is no part of its value, and is never walked.
  const terms = name === "if" ? args.slice(1) : args;
  if (!["if", "+", "-", "*"].includes(String(name))) return null;
  const parts = terms.map((t) => bounds(t, seen));
  if (parts.some((p) => p === null)) return null;
  const ps = parts as (readonly [number, number])[];
  switch (name) {
    case "if":
      return [Math.min(ps[0][0], ps[1][0]), Math.max(ps[0][1], ps[1][1])];
    case "+":
      return ps.reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0] as readonly [
        number,
        number,
      ]);
    case "-":
      return ps.length === 1
        ? [-ps[0][1], -ps[0][0]]
        : ps.slice(1).reduce(([a, b], [c, d]) => [a - d, b - c], ps[0]);
    case "*":
      return ps.reduce(
        ([a, b], [c, d]) => {
          const xs = [a * c, a * d, b * c, b * d];
          return [Math.min(...xs), Math.max(...xs)];
        },
        [1, 1] as readonly [number, number],
      );
    default:
      return null;
  }
}

/**
 * Refuse a set of the numbers `xs` where one can be built past the board's
 * `top`: a value set holds `0` to `top`, and a member past it would be
 * dropped unseen, the technique judged on a reading that is not its own (a
 * pair of a square's four edges coded `4 * index(i, U) + index(j, U)`, up to
 * 11 on a board whose `top` is 3). A member that reads an unknown, an answer
 * or a clue, is not bounded here.
 */
function heldByTop(board: Board, xs: readonly Nx[]): number {
  let top = board.top;
  for (const x of xs) {
    // A number the board fixes widens the set to hold it.
    if (typeof x === "number") {
      top = Math.max(top, x);
      continue;
    }
    const b = bounds(x);
    if (b !== null && b[1] > board.top)
      throw new RangeError(
        `a set of numbers holds one up to ${b[1]}, past the ${board.top} the checker's sets hold: state it without the number`,
      );
  }
  return top;
}

/** The set of the numbers `xs`, each a member under its `guard`. */
function numberSet(
  board: Board,
  xs: readonly Nx[],
  guard: (i: number) => Bx = () => true,
): V {
  const top = heldByTop(board, xs);
  return vsetOf(
    board,
    (d) => or(...xs.map((x, i) => and(guard(i), cmp("=", x, d)))),
    top,
  );
}

/** The value of cell `c`: the answer in a rule, the placed value or none in a
 * technique. */
function cellValue(ctx: Ctx, c: number): Nx {
  const a = ctx.board.ans[c];
  if (ctx.mode === "rule") return a;
  let v: Nx = ite(ctx.board.known[c], a, -1);
  // The `with`s in force, the innermost read last so that it decides.
  for (let i = ctx.supposed.length - 1; i >= 0; i--)
    v = ite(supposedAt(ctx.supposed[i], c), ctx.supposed[i].v, v);
  return v;
}

/** The cells cell `c`'s value names by the answer's `to`, each under the
 * values naming it, and none under no value or one naming none. */
function namedBy(ctx: Ctx, c: number): Alt[] {
  const to = ctx.d.to;
  if (to === null) throw new TypeError("to and chain follow the answer's to");
  const v = cellValue(ctx, c);
  const parts: (readonly [number, Bx])[] = [];
  const held: Bx[] = [];
  for (let d = 1; d < ctx.board.cand[c].length; d++) {
    const g = cmp("=", v, d);
    if (g === false) continue;
    held.push(g);
    const env = new Map<string, V>([
      ["c", elem("cell", c)],
      ["d", { k: "num", v: d }],
    ]);
    for (const [at, h] of alts(evaluate(to, env, ctx), "to"))
      parts.push([at, and(g, h)]);
  }
  parts.push([-1, not(or(...held))]);
  return merged(parts);
}

const onwardCache = new WeakMap<Board, Map<string, Alt[][]>>();

/** The cells `onward(c, t)` may be for each `t` up to `most`, under the
 * values naming the links; made once a board, as a rule reads it of many
 * bindings. Under a supposition, made afresh. */
function onwardWalk(ctx: Ctx, c: number, most: number): Alt[][] {
  const cache =
    ctx.supposed.length > 0
      ? new Map<string, Alt[][]>()
      : (onwardCache.get(ctx.board) ??
        onwardCache.set(ctx.board, new Map()).get(ctx.board) ??
        new Map());
  const key = `${ctx.mode} ${c}`;
  const walk = cache.get(key) ?? [[[c, true]] as Alt[]];
  cache.set(key, walk);
  while (walk.length <= most) {
    const at: Alt[] = walk[walk.length - 1];
    walk.push(
      merged(
        at.flatMap(([id, g]) =>
          id < 0
            ? [[-1, g] as const]
            : namedBy(ctx, id).map(([to, h]) => [to, and(g, h)] as const),
        ),
      ),
    );
  }
  return walk;
}

/** Each cell's chain read as reach: a cell is in it where a member holds
 * the value naming it, as many steps as the board has cells. */
function chainReach(ctx: Ctx): (c: number) => Bx[] {
  const sp = ctx.board.sp;
  const named = sp.cells.map((p) => namedBy(ctx, p));
  const into = sp.cells.map((x) =>
    sp.cells.flatMap((p) => {
      const g = named[p].find(([at]) => at === x)?.[1] ?? false;
      return g === false ? [] : [[p, g] as const];
    }),
  );
  return (c) => {
    let reach: Bx[] = sp.cells.map((x) => x === c);
    for (let k = 1; k < sp.cells.length; k++) {
      const was = reach;
      reach = sp.cells.map((x) =>
        or(was[x], ...into[x].map(([p, g]) => and(was[p], g))),
      );
    }
    return reach;
  };
}

/** Whether cell `c` is placed, under the suppositions in force. */
function knownAt(ctx: Ctx, c: number): Bx {
  return or(ctx.board.known[c], ...ctx.supposed.map((s) => supposedAt(s, c)));
}

/** Whether value `d` is among cell `c`'s candidates, under the suppositions
 * in force: just the supposed value where `c` is a supposed cell. */
function candAt(ctx: Ctx, c: number, d: number): Bx {
  let g: Bx = ctx.board.cand[c][d] ?? false;
  for (let i = ctx.supposed.length - 1; i >= 0; i--) {
    const s = ctx.supposed[i];
    const at = supposedAt(s, c);
    g = or(and(at, cmp("=", s.v, d)), and(not(at), g));
  }
  return g;
}

/** Whether `s` supposes a value in cell `c`. */
const supposedAt = (s: Supposition, c: number): Bx =>
  s.at.find(([id]) => id === c)?.[1] ?? false;

/** A number under exclusive guards that cover every case. */
function joinNum(parts: readonly (readonly [Bx, number])[]): Nx {
  let acc: Nx = parts[parts.length - 1][1];
  for (let i = parts.length - 2; i >= 0; i--) acc = ite(parts[i][0], parts[i][1], acc);
  return acc;
}

/** Alternatives with one guard an id, the guards of a repeated id joined. */
function merged(parts: readonly (readonly [number, Bx])[]): Alt[] {
  const out = new Map<number, Bx>();
  for (const [id, g] of parts) out.set(id, or(out.get(id) ?? false, g));
  return [...out].filter(([, g]) => g !== false);
}

/** A cell the tracer asked about that the path so far has not settled. */
class Unsettled {
  constructor(readonly c: number) {}
}

const beamCache = new WeakMap<Board, Map<string, (readonly [Bx, number])[]>>();

/**
 * Every way the beam from slot `s` can go, as {@link traceBeam} says, each
 * under the guard of what the cells it asked about hold: in a rule, a ball
 * or not in the answer; in a technique, a ball placed, an empty square
 * placed, or nothing placed, which ends the path there. Cell `u`, where it is
 * not none, is taken to hold `d`. The tracer itself walks the paths, asked
 * again with each cell it stops at settled each way, so the check reads the
 * physics the runtime does.
 */
function beamPaths(ctx: Ctx, s: number, u: number, d: Nx): (readonly [Bx, number])[] {
  const { board } = ctx;
  if (ctx.supposed.length > 0) throw new TypeError("a beam is not read under with");
  const key = `${ctx.mode} ${s} ${u} ${d}`;
  const memo = typeof d === "number" ? beamCache.get(board)?.get(key) : undefined;
  if (memo !== undefined) return memo;
  const ways = (c: number): (readonly [Bx, boolean | null])[] => {
    if (c === u)
      return [
        [cmp("=", d, 1), true],
        [not(cmp("=", d, 1)), false],
      ];
    const ball = cmp("=", board.ans[c], 1);
    if (ctx.mode === "rule")
      return [
        [ball, true],
        [not(ball), false],
      ];
    const k = board.known[c];
    return [
      [and(k, ball), true],
      [and(k, not(ball)), false],
      [not(k), null],
    ];
  };
  const out: (readonly [Bx, number])[] = [];
  const settled = new Map<number, boolean | null>();
  const walk = (g: Bx): void => {
    if (g === false) return;
    let r: number;
    try {
      r = traceBeam(board.sp, s, (c) => {
        const v = settled.get(c);
        if (v === undefined) throw new Unsettled(c);
        return v;
      });
    } catch (e) {
      if (!(e instanceof Unsettled)) throw e;
      for (const [h, v] of ways(e.c)) {
        settled.set(e.c, v);
        walk(and(g, h));
      }
      settled.delete(e.c);
      return;
    }
    out.push([g, r]);
  };
  walk(true);
  if (typeof d === "number") {
    const m = beamCache.get(board) ?? new Map();
    beamCache.set(board, m);
    m.set(key, out);
  }
  return out;
}

/** What each of `sight(s, M)`'s kin reads of a sightline. */
const SIGHT_FIELDS: ReadonlyMap<string, "all" | "direct" | "bent" | "twice" | "exit"> =
  new Map([
    ["sight", "all"],
    ["sight_direct", "direct"],
    ["sight_bent", "bent"],
    ["sight_twice", "twice"],
    ["sight_exit", "exit"],
  ]);

/** `sight(s, M)` and its kin: a sightline bent by the mirrors a clue kind
 * deals, read off every way the mirrors it meets can lie; null for any
 * other call. */
function bentSight(fn: string, args: readonly Expr[], env: Env, ctx: Ctx): V | null {
  const bent = SIGHT_FIELDS.get(fn);
  if (bent === undefined || (fn === "sight" && args.length !== 2)) return null;
  const a = args[1];
  if (a.k !== "name") throw new TypeError(`${fn}(s, mirrors)`);
  return lift(evaluate(args[0], env, ctx), fn, (s) => {
    const guards = sightGuards(ctx.board, a.name, s);
    if (bent === "exit") return { k: "elem", sort: "slot", alts: [...guards.exit] };
    return { k: "eset", sort: "cell", mem: [...guards[bent]] };
  });
}

/** A sightline as the check reads it: whether each cell is in each of the
 * runtime's `SightSets`, and whether it comes out at each slot. */
export type SightGuards = {
  readonly [K in "all" | "direct" | "bent" | "twice"]: ReadonlyMap<number, Bx>;
} & { readonly exit: ReadonlyMap<number, Bx> };

const sightCache = new WeakMap<Board, Map<string, SightGuards>>();

/**
 * The sightline from slot `s`, each cell it may pass and slot it may come
 * out at under the guard of what the clues of kind `kind` deal at the cells
 * before: a mirror `\` (1), a mirror `/` (2), or none. Walked a step at a
 * time over every way it could be standing, each under its guard, with the
 * runtime's own steps and turns, so the check reads the geometry the game
 * does; and a step at a time, so that one way it stands is the only one
 * true of a board at each step, and no loop of ways holds itself up. A
 * walk of each way whole, mirror by mirror, made 298,240 at order 4. A cell
 * is passed at most once each way across, so it is passed twice after a
 * mirror where it is passed after one both across and up or down.
 */
function sightGuards(board: Board, kind: string, s: number): SightGuards {
  const key = `${kind} ${s}`;
  const memo = sightCache.get(board)?.get(key);
  if (memo !== undefined) return memo;
  const list = board.clues.get(kind) ?? [];
  const ways = (c: number): (readonly [Bx, number])[] => {
    const here = list.filter((k) => k.at === c);
    if (here.length === 0) return [[true, 0]];
    const v = (k: ClueSym): Nx => num(k.v, "a mirror");
    return [
      ...here.flatMap((k) =>
        [1, 2].map((m) => [and(k.present, cmp("=", v(k), m)), m] as const),
      ),
      [not(or(...here.map((k) => k.present))), 0],
    ];
  };
  const out = sightlineGuards(board.sp, s, ways);
  const memoOf = sightCache.get(board) ?? new Map();
  sightCache.set(board, memoOf);
  memoOf.set(key, out);
  return out;
}

/** {@link sightGuards} on `sp`, where `ways` says what each cell may hold,
 * each under its guard: 0 none, 1 a mirror `\`, 2 a mirror `/`. */
export function sightlineGuards(
  sp: GridSpace,
  s: number,
  ways: (c: number) => readonly (readonly [Bx, number])[],
): SightGuards {
  const add = (to: Map<number, Bx>, x: number, g: Bx): void => {
    if (g !== false) to.set(x, or(to.get(x) ?? false, g));
  };
  // By axis (across 0, up and down 1) and whether a mirror was passed.
  const passed = [0, 1].map(() => [0, 1].map(() => new Map<number, Bx>()));
  const exit = new Map<number, Bx>();
  type Way = { at: SightAt; bent: number; g: Bx };
  let now: Way[] = [{ at: sightEntry(sp, s), bent: 0, g: true }];
  // A sightline on a board passes each cell twice at most, and is out by
  // then; a way still standing after that holds of no board.
  for (let step = 0; now.length > 0 && step <= 2 * sp.cells.length; step++) {
    const next = new Map<string, Way>();
    for (const { at, bent, g } of now) {
      const ahead = sightAhead(sp, at);
      if (ahead.exit >= 0) {
        add(exit, ahead.exit, g);
        continue;
      }
      for (const [h, m] of ways(ahead.c)) {
        const gm = and(g, h);
        if (gm === false) continue;
        if (m === 0) add(passed[at.dir & 1][bent], ahead.c, gm);
        const dir = sightTurn(at.dir, m);
        const b = m === 0 ? bent : 1;
        const k = `${ahead.c} ${dir} ${b}`;
        const was = next.get(k);
        next.set(k, {
          at: { c: ahead.c, dir },
          bent: b,
          g: was === undefined ? gm : or(was.g, gm),
        });
      }
    }
    now = [...next.values()];
  }
  const either = (a: ReadonlyMap<number, Bx>, b: ReadonlyMap<number, Bx>) => {
    const out = new Map<number, Bx>();
    for (const c of sp.cells) {
      const g = or(a.get(c) ?? false, b.get(c) ?? false);
      if (g !== false) out.set(c, g);
    }
    return out;
  };
  const direct = either(passed[0][0], passed[1][0]);
  const bent = either(passed[0][1], passed[1][1]);
  const twice = new Map<number, Bx>();
  for (const c of sp.cells)
    add(twice, c, and(passed[0][1].get(c) ?? false, passed[1][1].get(c) ?? false));
  return { all: either(direct, bent), direct, bent, twice, exit };
}

/** `times(d)`: the repeated value's count, 1 for every other. */
function timesOf(ctx: Ctx, d: Nx): Nx {
  const r = ctx.d.repeat;
  if (r === null) return 1;
  const at = num(evaluate(r.value, new Map(), ctx), "repeat value");
  const times = num(evaluate(r.times, new Map(), ctx), "repeat times");
  return ite(cmp("=", d, at), times, 1);
}

/** The value a name stands for: a binding, a constant, the board's parts and
 * sizes, a region, or a definition of no parameters. */
function nameValue(name: string, env: Env, ctx: Ctx): V {
  const { board } = ctx;
  const { sp } = board;
  const bound = env.get(name);
  if (bound !== undefined) return bound;
  switch (name) {
    case "true":
      return { k: "bool", v: true };
    case "false":
      return { k: "bool", v: false };
    case "none":
      return { k: "elem", sort: "none", alts: [[-1, true]] };
    case "cells":
      return allOf("cell", sp.cells);
    case "rows":
      return allOf("line", sp.rows);
    case "cols":
      return allOf("line", sp.cols);
    case "lines":
      return allOf("line", sp.lines);
    case "units":
      return allOf("line", sp.units);
    case "diagonals":
      return allOf("line", sp.diagonals);
    case "slots":
      return allOf("slot", sp.slots);
    case "corners":
      return allOf("corner", sp.corners);
    case "points":
      return allOf("point", sp.points);
    case "centers":
      return allOf("center", sp.centers);
    case "edges":
      return allOf("edge", sp.edges);
    // A tiling's own; elsewhere `faces` may be a size (Cube's).
    case "faces":
      if (sp.tiling) return allOf("face", sp.faces);
      break;
    case "angles":
      if (sp.tiling) return allOf("angle", sp.angles);
      break;
    case "domain":
      return evaluate(ctx.d.domain, new Map(), ctx);
    case "order":
      return { k: "num", v: board.order };
    case "w":
      return { k: "num", v: sp.w };
    case "h":
      return { k: "num", v: sp.h };
  }
  const size = board.sizes.get(name);
  if (size !== undefined) return { k: "num", v: size };
  if (ctx.d.json.space.units.includes(name)) return allOf("line", sp.boxes);
  const part = board.regions.get(name);
  if (part !== undefined)
    return {
      k: "eset",
      sort: `region ${name}`,
      mem: part.present.flatMap((g, i) => (g === false ? [] : [[i, g] as const])),
    };
  const def = ctx.d.defs.get(name);
  if (def !== undefined && def.params.length === 0)
    return evaluate(def.body, new Map(), ctx);
  throw new ReferenceError(`unknown name ${name}`);
}

export function evaluate(e: Expr, env: Env, ctx: Ctx): V {
  const { board } = ctx;
  switch (e.k) {
    case "num":
      return { k: "num", v: e.v };
    case "name":
      return nameValue(e.name, env, ctx);
    case "set": {
      const vs = e.elems.map((x) => evaluate(x, env, ctx));
      if (vs.every((v) => v.k === "num")) {
        const xs = vs.map((v) => num(v, "{}"));
        return numberSet(board, xs);
      }
      const out = new Map<number, Bx>();
      for (const v of vs)
        for (const [id, g] of alts(v, "{}")) out.set(id, or(out.get(id) ?? false, g));
      return { k: "eset", sort: vs[0].k === "elem" ? vs[0].sort : "?", mem: [...out] };
    }
    case "size": {
      const s = evaluate(e.of, env, ctx);
      if (s.k === "vset") return { k: "num", v: sumOf(s.mem.map((g) => ite(g, 1, 0))) };
      if (s.k === "eset")
        return { k: "num", v: sumOf(s.mem.map(([, g]) => ite(g, 1, 0))) };
      // No list dealt (length -1) holds none.
      if (s.k === "list") return { k: "num", v: ite(cmp("<", s.len, 0), 0, s.len) };
      throw new TypeError("|…| of a non-set");
    }
    case "not":
      return { k: "bool", v: not(bool(evaluate(e.of, env, ctx), "not")) };
    case "neg":
      return { k: "num", v: arith("-", 0, num(evaluate(e.of, env, ctx), "-")) };
    case "bin":
      return binary(e, env, ctx);
    case "quant": {
      const forall = e.q === "forall";
      const quantified = quantifiedFill(e, env, ctx);
      if (quantified !== null) return { k: "bool", v: quantified };
      const parts: Bx[] = [];
      bindings(e.binders, 0, env, true, ctx, (inner, g) => {
        const body = bool(evaluate(e.body, inner, ctx), e.q);
        parts.push(forall ? implies(g, body) : and(g, body));
      });
      return { k: "bool", v: forall ? and(...parts) : or(...parts) };
    }
    case "agg":
      return aggregate(e, env, ctx);
    case "call":
      return call(e.fn, e.args, env, ctx);
    case "with":
      return supposing(e, env, ctx);
  }
}

/** `with place(c, v): p`: `p` read with the supposition in force. */
function supposing(e: Extract<Expr, { k: "with" }>, env: Env, ctx: Ctx): V {
  if (ctx.mode !== "technique") throw new TypeError("with in a rule");
  // A set supposes each member, so its members' guards are the cells'.
  const supposed = evaluate(e.cell, env, ctx);
  // A set of none, built from nothing, is one of values.
  const none = supposed.k === "vset" && supposed.mem.every((g) => g === false);
  const at = supposed.k === "eset" ? supposed.mem : none ? [] : alts(supposed, "with");
  const v = num(evaluate(e.value, env, ctx), "with");
  return evaluate(e.body, env, {
    ...ctx,
    concluding: false,
    supposed: [{ at, v }, ...ctx.supposed],
  });
}

function binary(e: Extract<Expr, { k: "bin" }>, env: Env, ctx: Ctx): V {
  const { op } = e;
  if (op === "and" || op === "or" || op === "implies") {
    const a = bool(evaluate(e.a, env, ctx), op);
    if ((op === "and" && a === false) || (op !== "and" && a === (op === "or")))
      return { k: "bool", v: op !== "and" };
    const b = bool(evaluate(e.b, env, ctx), op);
    return {
      k: "bool",
      v: op === "and" ? and(a, b) : op === "or" ? or(a, b) : implies(a, b),
    };
  }
  const [left, right] = [evaluate(e.a, env, ctx), evaluate(e.b, env, ctx)];
  const [a, b] = [likeBeside(left, right), likeBeside(right, left)];
  switch (op) {
    case "iff":
      return { k: "bool", v: iff(bool(a, op), bool(b, op)) };
    case "=":
    case "!=": {
      const eq = equal(a, b);
      return { k: "bool", v: op === "=" ? eq : not(eq) };
    }
    case "<":
    case "<=":
    case ">":
    case ">=":
      return { k: "bool", v: cmp(op, num(a, op), num(b, op)) };
    case "in":
    case "notin": {
      const m = member(a, b);
      return { k: "bool", v: op === "in" ? m : not(m) };
    }
    case "subset":
      return { k: "bool", v: subset(a, b) };
    case "+":
    case "-":
      return sum(op, a, b);
    case "*":
      return { k: "num", v: arith("*", num(a, op), num(b, op)) };
    case "mod":
      return { k: "num", v: remainder(num(a, op), num(b, op)) };
    case "/":
      return { k: "num", v: divide(num(a, op), num(b, op)) };
  }
}

/** Whether `v` is the set of nothing. A comprehension that binds nothing is an
 * empty set of values, whatever it would have held. */
const holdsNothing = (v: V): boolean =>
  v.k === "vset" && v.mem.every((g) => g === false);

/** `v`, or where it is the set of nothing beside a set of elements, the empty
 * set of those. */
const likeBeside = (v: V, beside: V): V =>
  beside.k === "eset" && holdsNothing(v)
    ? { k: "eset", sort: beside.sort, mem: [] }
    : v;

/** Whether set `a` is within set `b`, of one sort. */
function subset(a: V, b: V): Bx {
  if (a.k === "vset" && b.k === "vset")
    return and(...a.mem.map((g, d) => implies(g, b.mem[d] ?? false)));
  if (a.k === "eset" && b.k === "eset")
    return and(...a.mem.map(([id, g]) => implies(g, inEset(id, b))));
  throw new TypeError("subset of non-sets");
}

/** The sum or difference of two numbers or two sets. */
function sum(op: "+" | "-", a: V, b: V): V {
  if (a.k === "num") return { k: "num", v: arith(op, a.v, num(b, op)) };
  if (a.k === "vset" && b.k === "vset")
    return {
      k: "vset",
      mem: a.mem.map((g, d) =>
        op === "+" ? or(g, b.mem[d] ?? false) : and(g, not(b.mem[d] ?? false)),
      ),
    };
  if (a.k === "eset" && b.k === "eset") {
    const out = new Map<number, Bx>(
      a.mem.map(([id, g]) => [id, op === "+" ? g : and(g, not(inEset(id, b)))]),
    );
    if (op === "+")
      for (const [id, g] of b.mem) out.set(id, or(out.get(id) ?? false, g));
    return { k: "eset", sort: a.sort, mem: [...out] };
  }
  throw new TypeError(`${op} of mixed sorts`);
}

/** `x` over `y`, truncating as the compiled code divides, by a number the
 * board fixes (a line's length, Tracks' 2). */
function divide(
  x: ReturnType<typeof num>,
  y: ReturnType<typeof num>,
): ReturnType<typeof num> {
  if (typeof y !== "number")
    throw new Error("/ by a number the board does not fix is not checked yet");
  if (y === 0) throw new Error("/ by 0");
  if (typeof x === "number") return Math.trunc(x / y);
  // z3's division floors for a positive divisor, so the quotient of the
  // magnitude is taken and the sign put back.
  const m = Math.abs(y);
  const z = asZ3(x);
  const q = Z3.If(z.lt(0), z.neg().div(m).neg(), z.div(m));
  return y < 0 ? q.neg() : q;
}

const pairings = new WeakMap<Board, (a: number, b: number) => B>();
let pairingCount = 0;

/** The board's pairing of cells side by side, a cell `a` of `matched`'s
 * first set with `b` of its second: one unknown each, made at the first
 * read. */
function pairingOf(board: Board): (a: number, b: number) => B {
  let p = pairings.get(board);
  if (p === undefined) {
    const made = new Map<number, B>();
    const n = board.sp.cells.length;
    const tag = `pairing${pairingCount++}`;
    p = (a, b) => {
      const key = a * n + b;
      let v = made.get(key);
      if (v === undefined) {
        v = Z3.Bool.const(`${tag}_${a}_${b}`);
        made.set(key, v);
      }
      return v;
    };
    pairings.set(board, p);
  }
  return p;
}

/** Whether the cells, each a member under its guard in `mem`, are one group
 * side by side: each reached from the first member through members, in as
 * many steps as a path can take. */
function connectedOf(sp: GridSpace, mem: readonly Bx[]): Bx {
  let reach: Bx[] = mem.map((g, c) => and(g, ...mem.slice(0, c).map(not)));
  for (let k = 1; k < mem.length; k++) {
    const was = reach;
    reach = mem.map((g, c) => and(g, or(was[c], ...sp.adj4[c].map((p) => was[p]))));
  }
  return and(...mem.map((g, c) => implies(g, reach[c])));
}

const linkedCache = new WeakMap<Board, Map<string, V>>();

/**
 * A definition read at plain elements and numbers under no supposition, kept
 * for the board: a technique that calls one inside a loop over another's
 * members, as Rect's `line` reads `sole(q)` for every rectangle of `q`, would
 * otherwise build its formula again at every call, and the query outgrows
 * the heap before it is posed.
 */
const definitionCache = new WeakMap<Description, WeakMap<Board, Map<string, V>>>();

function definitionKey(fn: string, vs: readonly V[], ctx: Ctx): string | null {
  if (ctx.supposed.length > 0) return null;
  const parts = [ctx.mode, fn];
  for (const v of vs) {
    if (v.k === "num" && typeof v.v === "number") parts.push(`n${v.v}`);
    else if (v.k === "elem" && v.alts.length === 1 && v.alts[0][1] === true)
      parts.push(`${v.sort}:${v.alts[0][0]}`);
    else return null;
  }
  return parts.join(" ");
}

/**
 * `linked(k)` read as reach: a point is in it where a point it shares a
 * square with is, the square's diagonal joining the two, as many steps as
 * the board has points. A read under no supposition is kept for the board.
 */
function linkedOf(ctx: Ctx, k: number): V {
  const { board } = ctx;
  const { sp } = board;
  const key = `${ctx.mode} ${k}`;
  const cache = ctx.supposed.length === 0 ? linkedCache.get(board) : undefined;
  const kept = cache?.get(key);
  if (kept !== undefined) return kept;
  // Each point's diagonal neighbors, each under its square holding the
  // diagonal joining them.
  const joins: (readonly [number, Bx])[][] = sp.points.map(() => []);
  for (const c of sp.cells) {
    const v = cellValue(ctx, c);
    const [tl, tr, bl, br] = sp.cellPoints[c];
    for (const [p, q] of [
      [tl, br],
      [tr, bl],
    ]) {
      const g = cmp("=", v, slash(sp, c, p));
      joins[p].push([q, g]);
      joins[q].push([p, g]);
    }
  }
  let reach: Bx[] = sp.points.map((p) => p === k);
  for (let i = 1; i < sp.points.length; i++) {
    const was = reach;
    reach = sp.points.map((p) =>
      or(was[p], ...joins[p].map(([q, g]) => and(was[q], g))),
    );
  }
  const out: V = {
    k: "eset",
    sort: "point",
    mem: sp.points.map((p) => [p, reach[p]] as const).filter(([, g]) => g !== false),
  };
  if (ctx.supposed.length === 0) {
    const m = linkedCache.get(board) ?? new Map<string, V>();
    m.set(key, out);
    linkedCache.set(board, m);
  }
  return out;
}

function inEset(id: number, s: V): Bx {
  if (s.k !== "eset") throw new TypeError("not an element set");
  return or(...s.mem.filter(([x]) => x === id).map(([, g]) => g));
}

function member(x: V, s: V): Bx {
  if (x.k === "elem" && holdsNothing(s)) return false;
  if (s.k === "vset") {
    const n = num(x, "in");
    return or(...s.mem.map((g, d) => and(cmp("=", n, d), g)));
  }
  return or(...alts(x, "in").map(([id, g]) => and(g, inEset(id, s))));
}

function equal(a: V, b: V): Bx {
  if (a.k === "bool") return iff(a.v, bool(b, "="));
  if (a.k === "num") {
    if (b.k === "elem")
      return or(...b.alts.map(([id, g]) => and(g, cmp("=", a.v, id))));
    return cmp("=", a.v, num(b, "="));
  }
  if (a.k === "elem") {
    if (b.k === "num") return equal(b, a);
    return or(
      ...a.alts.flatMap(([x, g]) =>
        alts(b, "=")
          .filter(([y]) => y === x)
          .map(([, h]) => and(g, h)),
      ),
    );
  }
  if (a.k === "vset" && b.k === "vset")
    return and(...a.mem.map((g, d) => iff(g, b.mem[d] ?? false)));
  if (a.k === "eset" && b.k === "eset") {
    const ids = new Set([...a.mem.map(([id]) => id), ...b.mem.map(([id]) => id)]);
    return and(...[...ids].map((id) => iff(inEset(id, a), inEset(id, b))));
  }
  if (a.k === "list" && b.k === "list") {
    const longest = Math.max(a.items.length, b.items.length);
    return and(
      cmp("=", a.len, b.len),
      ...Array.from({ length: longest }, (_, i) =>
        implies(cmp(">", a.len, i), cmp("=", a.items[i] ?? 0, b.items[i] ?? 0)),
      ),
    );
  }
  throw new TypeError(`= of ${a.k} and ${b.k}`);
}

/**
 * The most assignments a fill is listed by. A fill's assignments are its
 * values to the power of its members, and a quantifier that ranges over more
 * is asked of z3 whole ({@link quantifiedFill}): Undead's sightline fills up to
 * nine squares with four values, 262,144 assignments a binding, which listed
 * ran the check out of memory.
 */
const LISTED_FILLS = 4096;

/**
 * `forall fill f of L from cand: …` or `exists …` with too many assignments
 * to list, as a z3 quantifier over a value for each square that may be in
 * `L`, held to the square's candidates where it is. Null where the quantifier
 * does not begin with a fill, or its fill is small enough to list.
 */
function quantifiedFill(
  e: Extract<Expr, { k: "quant" }>,
  env: Env,
  ctx: Ctx,
): Bx | null {
  const b = e.binders[0];
  if (b?.kind !== "fill") return null;
  if (b.from !== undefined && b.from !== "cand")
    throw new Error(`fill ${b.name} from ${b.from}`);
  const of = evaluate(b.of, env, ctx);
  if (of.k !== "eset") return null;
  const members = of.mem.filter(([, g]) => g !== false);
  const { top } = ctx.board;
  if (top ** members.length <= (ctx.board.listedFills ?? LISTED_FILLS)) return null;
  const [first, ...rest] = members.map(([c]) => Z3.Int.const(fresh(`${b.name}${c}`)));
  const vars: [I, ...I[]] = [first, ...rest];
  const vals = new Map<number, Nx>(members.map(([c], j) => [c, vars[j]]));
  const held = and(
    ...members.map(([c, g], j) =>
      implies(
        g,
        or(
          ...Array.from({ length: top }, (_, k) =>
            and(vars[j].eq(k + 1), b.from === "cand" ? candAt(ctx, c, k + 1) : true),
          ),
        ),
      ),
    ),
  );
  const inner = new Map(env);
  inner.set(b.name, { k: "fill", vals });
  const w =
    b.where === null ? true : bool(evaluate(b.where, inner, ctx), `where of ${b.name}`);
  const forall = e.q === "forall";
  const parts: Bx[] = [];
  bindings(e.binders, 1, inner, and(held, w), ctx, (at, g) => {
    const body = bool(evaluate(e.body, at, ctx), e.q);
    parts.push(forall ? implies(g, body) : and(g, body));
  });
  const whole = asZ3(forall ? and(...parts) : or(...parts));
  return forall ? Z3.ForAll(vars, whole) : Z3.Exists(vars, whole);
}

/**
 * Every assignment of a value to each member of `of`, each under its values
 * being candidates where it is drawn from the marks. A set the marks decide, as
 * the open squares of a line are, is filled over every square that may be in
 * it: a value given one that is not is never read, since whatever ranges over
 * the set reads it under its membership. A set built from nothing has no sort,
 * and is a set of values.
 */
function bindFill(b: Binder, of: V, ctx: Ctx, next: (v: V, g: Bx) => void): void {
  const empty = of.k === "vset" && of.mem.every((g) => g === false);
  if (of.k !== "eset" && !empty) throw new TypeError(`fill ${b.name}: not a set`);
  const cells =
    of.k === "eset" ? of.mem.flatMap(([id, g]) => (g === false ? [] : [id])) : [];
  const vals = new Map<number, number>();
  const assign = (j: number, g: Bx): void => {
    if (g === false) return;
    if (j === cells.length) {
      next({ k: "fill", vals: new Map(vals) }, g);
      return;
    }
    const c = cells[j];
    for (let d = 1; d <= ctx.board.top; d++) {
      vals.set(c, d);
      if (b.from !== undefined && b.from !== "cand")
        throw new Error(`fill ${b.name} from ${b.from}`);
      assign(j + 1, and(g, b.from === "cand" ? candAt(ctx, c, d) : true));
    }
    vals.delete(c);
  };
  assign(0, true);
}

/** Every binding of `bs` from `i`, each with the guard under which it is one. */
export function bindings(
  bs: readonly Binder[],
  i: number,
  env: Env,
  guard: Bx,
  ctx: Ctx,
  visit: (env: Env, guard: Bx) => void,
): void {
  if (guard === false) return;
  if (i === bs.length) {
    visit(env, guard);
    return;
  }
  const b = bs[i];
  const next = (v: V, g: Bx): void => {
    const inner = new Map(env);
    inner.set(b.name, v);
    const w =
      b.where === null
        ? true
        : bool(evaluate(b.where, inner, ctx), `where of ${b.name}`);
    bindings(bs, i + 1, inner, and(guard, g, w), ctx, visit);
  };
  if (b.kind === "let") {
    next(evaluate(b.of, env, ctx), true);
    return;
  }
  if (b.kind === "fill") {
    bindFill(b, evaluate(b.of, env, ctx), ctx, next);
    return;
  }
  // A range bound over is its numbers, each under its being between the
  // ends: as a set of values it would hold none past the board's top
  // (Undead's sightline binds a slot's place in the round, up to 15 on a
  // board whose top is 4). An end that reads the answer or a clue is not
  // bounded by its form, and is held to the board's values, as a set is.
  if (b.of.k === "call" && b.of.fn === "range") {
    const lo = num(evaluate(b.of.args[0], env, ctx), "range");
    const hi = num(evaluate(b.of.args[1], env, ctx), "range");
    const from = bounds(lo)?.[0] ?? 0;
    const to = bounds(hi)?.[1] ?? ctx.board.top;
    for (let d = from; d <= to; d++)
      next({ k: "num", v: d }, and(cmp(">=", d, lo), cmp("<=", d, hi)));
    return;
  }
  const s = evaluate(b.of, env, ctx);
  if (s.k === "clues") {
    (ctx.board.clues.get(s.kind) ?? []).forEach((k, i) => {
      next(elem(`clue ${s.kind}`, i), k.present);
    });
    return;
  }
  if (s.k === "vset") {
    s.mem.forEach((g, d) => {
      if (g !== false) next({ k: "num", v: d }, g);
    });
    return;
  }
  if (s.k === "eset") {
    for (const [id, g] of s.mem) if (g !== false) next(elem(s.sort, id), g);
    return;
  }
  if (s.k === "subsets") {
    // Counted in binary with the set's last member lowest, as compiled.
    const of = s.of;
    const support =
      of.k === "vset"
        ? of.mem.flatMap((g, d) => (g === false ? [] : [[d, g] as const]))
        : of.k === "eset"
          ? of.mem.filter(([, g]) => g !== false)
          : [];
    const n = support.length;
    for (let m = 0; m < 1 << n; m++) {
      const chosen = support.filter((_, j) => (m >> (n - 1 - j)) & 1);
      const g = and(...chosen.map(([, h]) => h));
      const ids = new Set(chosen.map(([x]) => x));
      const sub: V =
        of.k === "vset"
          ? vsetOf(ctx.board, (d) => ids.has(d))
          : {
              k: "eset",
              sort: of.k === "eset" ? of.sort : "?",
              mem: chosen.map(([x]) => [x, true] as const),
            };
      next(sub, g);
    }
    return;
  }
  throw new TypeError(`${b.name} in a ${s.k}`);
}

/** A clue element's clues: an element of sort `clue <kind>` is its index in
 * the kind's list. */
function clueOf(ctx: Ctx, v: V): { clue: ClueSym | null; g: Bx }[] {
  if (v.k !== "elem" || !v.sort.startsWith("clue ")) throw new TypeError("not a clue");
  const list = ctx.board.clues.get(v.sort.slice("clue ".length)) ?? [];
  return v.alts.map(([i, g]) => ({ clue: list[i] ?? null, g }));
}

/** `common(t, u over B)`: a binding's `t` is paired where no more of its
 * value come before it than `u` takes in all. */
function common(e: Extract<Expr, { k: "agg" }>, env: Env, ctx: Ctx): V {
  const [a, b] = commonTerms(e);
  const parts: { g: Bx; a: V; b: V }[] = [];
  bindings(e.binders, 0, env, true, ctx, (inner, g) => {
    parts.push({ g, a: evaluate(a, inner, ctx), b: evaluate(b, inner, ctx) });
  });
  const tally = (of: typeof parts, holds: (p: (typeof parts)[number]) => Bx): Nx =>
    sumOf(of.map((p) => ite(and(p.g, holds(p)), 1, 0)));
  return {
    k: "num",
    v: sumOf(
      parts.map((p, i) => {
        const before = tally(parts.slice(0, i + 1), (q) => equal(q.a, p.a));
        const taken = tally(parts, (q) => equal(q.b, p.a));
        return ite(and(p.g, cmp("<=", before, taken)), 1, 0);
      }),
    ),
  };
}

function aggregate(e: Extract<Expr, { k: "agg" }>, env: Env, ctx: Ctx): V {
  if (e.fn === "common") return common(e, env, ctx);
  const last = e.binders[e.binders.length - 1];
  const parts: { g: Bx; t: V }[] = [];
  bindings(e.binders, 0, env, true, ctx, (inner, g) => {
    const t =
      e.term === null ? (inner.get(last.name) as V) : evaluate(e.term, inner, ctx);
    parts.push({ g, t });
  });
  switch (e.fn) {
    case "count":
      return { k: "num", v: sumOf(parts.map((p) => ite(p.g, 1, 0))) };
    case "distinct": {
      const pairs: Bx[] = [];
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++)
          pairs.push(
            implies(and(parts[i].g, parts[j].g), not(equal(parts[i].t, parts[j].t))),
          );
      return { k: "bool", v: and(...pairs) };
    }
    case "sum":
      return { k: "num", v: sumOf(parts.map((p) => ite(p.g, num(p.t, "sum"), 0))) };
    case "prod":
      return {
        k: "num",
        v: parts.reduce<Nx>(
          (acc, p) => arith("*", acc, ite(p.g, num(p.t, "prod"), 1)),
          1,
        ),
      };
    case "min":
    case "max": {
      let acc: Nx = -1;
      for (const p of parts) {
        const t = num(p.t, e.fn);
        acc = ite(
          and(p.g, or(cmp("=", acc, -1), cmp(e.fn === "min" ? "<" : ">", t, acc))),
          t,
          acc,
        );
      }
      return { k: "num", v: acc };
    }
    case "the": {
      const only = (i: number): Bx =>
        and(parts[i].g, ...parts.filter((_, j) => j !== i).map((p) => not(p.g)));
      if (parts.length === 0) return { k: "elem", sort: "none", alts: [[-1, true]] };
      const first = parts[0].t;
      if (first.k === "num") {
        let acc: Nx = -1;
        parts.forEach((p, i) => {
          acc = ite(only(i), num(p.t, "the"), acc);
        });
        return { k: "num", v: acc };
      }
      const exactly = or(...parts.map((_, i) => only(i)));
      const out: Alt[] = parts.flatMap((p, i) =>
        alts(p.t, "the").map(([id, g]) => [id, and(only(i), g)] as const),
      );
      out.push([-1, not(exactly)]);
      return { k: "elem", sort: first.k === "elem" ? first.sort : "?", alts: out };
    }
    case "set": {
      if (parts.length === 0) return vsetOf(ctx.board, () => false);
      if (parts[0].t.k === "num") {
        const xs = parts.map((p) => num(p.t, "set"));
        return numberSet(ctx.board, xs, (i) => parts[i].g);
      }
      const out = new Map<number, Bx>();
      for (const p of parts)
        for (const [id, g] of alts(p.t, "set"))
          if (id >= 0) out.set(id, or(out.get(id) ?? false, and(p.g, g)));
      return {
        k: "eset",
        sort: parts[0].t.k === "elem" ? parts[0].t.sort : "?",
        mem: [...out],
      };
    }
    default:
      throw new Error(`${e.fn}(…) is not checked yet`);
  }
}

/** The set of edges `v` is, the empty set of values among them. */
function edgeSetArg(v: V, fn: string): Extract<V, { k: "eset" }> {
  const E = v.k === "vset" && v.mem.every((g) => g === false) ? allOf("edge", []) : v;
  if (E.k !== "eset") throw new TypeError(`${fn}: not a set of edges`);
  return E;
}

/** Whether each cell is reached from `from` in as many steps as the board has
 * cells, `open` saying whether an edge is stepped over. */
function reachedFrom(ctx: Ctx, from: number, open: (edge: number) => Bx): Bx[] {
  const { sp } = ctx.board;
  const across = sp.cells.map((x) =>
    sp.edgeAdj[x].map((p, k) => [p, open(sp.cellEdges[x][k])] as const),
  );
  let reach: Bx[] = sp.cells.map((x) => x === from);
  for (let k = 1; k < sp.cells.length; k++) {
    const was = reach;
    reach = sp.cells.map((x) =>
      or(was[x], ...across[x].map(([p, g]) => and(was[p], g))),
    );
    // A step that changes nothing is the last: on a board of constants, the
    // diameter of what is joined, not the whole board.
    if (reach.every((g, x) => g === was[x])) break;
  }
  return reach;
}

/** `through(c, E)`, read as reach: a cell is in it where a cell beside it is,
 * across an edge of the set. */
function through(fn: string, vs: readonly V[], ctx: Ctx): V {
  const E = edgeSetArg(vs[1], fn);
  return lift(vs[0], fn, (c) => (c < 0 ? allOf("cell", []) : joinedTo(ctx, c, E)));
}

/** `joined_faces(f, E)`, read as reach: a face is in it where a face across an
 * edge of the set is, in as many steps as there are faces. */
function joinedFaces(fn: string, vs: readonly V[], ctx: Ctx): V {
  const { sp } = ctx.board;
  const E = edgeSetArg(vs[1], fn);
  return lift(vs[0], fn, (f) => {
    if (f < 0) return allOf("face", []);
    let reach: Bx[] = sp.faces.map((x) => x === f);
    for (let step = 1; step < sp.faces.length; step++) {
      const was = reach;
      reach = sp.faces.map((x) =>
        or(
          was[x],
          ...sp.faceEdges[x].flatMap((e) =>
            sp.edgeFaces[e].flatMap((y) =>
              y === x ? [] : [and(was[y], inEset(e, E))],
            ),
          ),
        ),
      );
    }
    return {
      k: "eset",
      sort: "face",
      mem: sp.faces.map((x) => [x, reach[x]] as const).filter(([, g]) => g !== false),
    };
  });
}

/** The readings of a board of lines (`laidSpace`); `null` on any other, whose
 * description may define the name. */
function laidCall(
  fn: "above" | "left" | "right" | "upward",
  vs: readonly V[],
  ctx: Ctx,
): V | null {
  if (ctx.d.json.space.tiling !== "lines") return null;
  if (fn === "upward") return upwardOf(fn, vs, ctx);
  const { above, leftOf, rightOf } = ctx.board.sp;
  const table = { above, left: leftOf, right: rightOf }[fn];
  return looked(fn, vs[0], (c) => table[c], "cell", allOf("cell", []));
}

/** `upward(c, E)`, read as reach: a line is in it where it lies over a line
 * joined to `c`, or over a line of it, or is joined to a line of it. */
function upwardOf(fn: string, vs: readonly V[], ctx: Ctx): V {
  const { sp } = ctx.board;
  const E = edgeSetArg(vs[1], fn);
  return lift(vs[0], fn, (c) => {
    if (c < 0) return allOf("cell", []);
    const own = reachedFrom(ctx, c, (e) => inEset(e, E));
    const over = (from: readonly Bx[], x: number): Bx =>
      or(...sp.cells.map((y) => (sp.above[y].includes(x) ? from[y] : false)));
    let up: Bx[] = sp.cells.map((x) => over(own, x));
    for (let step = 1; step < sp.cells.length; step++) {
      const was = up;
      up = sp.cells.map((x) =>
        or(
          was[x],
          over(was, x),
          ...sp.edgeAdj[x].map((y, k) => and(was[y], inEset(sp.cellEdges[x][k], E))),
        ),
      );
      if (up.every((g, x) => g === was[x])) break;
    }
    return {
      k: "eset",
      sort: "cell",
      mem: sp.cells.map((x) => [x, up[x]] as const).filter(([, g]) => g !== false),
    };
  });
}

const joinedCache = new WeakMap<Board, Map<string, V>>();

/** The cells joined to `c` across the edges of `E`; kept by board where the
 * set is certain, as a rule asks of every pair of cells. */
function joinedTo(ctx: Ctx, c: number, E: Extract<V, { k: "eset" }>): V {
  const certain = E.mem.every(([, g]) => g === true);
  const key = certain ? `${c}:${E.mem.map(([id]) => id).join()}` : null;
  const kept = joinedCache.get(ctx.board) ?? new Map<string, V>();
  joinedCache.set(ctx.board, kept);
  const known = key === null ? undefined : kept.get(key);
  if (known !== undefined) return known;
  const reach = reachedFrom(ctx, c, (e) => inEset(e, E));
  const out: V = {
    k: "eset",
    sort: "cell",
    mem: ctx.board.sp.cells
      .map((x) => [x, reach[x]] as const)
      .filter(([, g]) => g !== false),
  };
  if (key !== null) kept.set(key, out);
  return out;
}

/** `cut_edges(E)`, read as what it answers for each member: its second cell
 * is not reached from its first across the other members. */
function cutEdges(fn: string, vs: readonly V[], ctx: Ctx): V {
  const { sp } = ctx.board;
  const E = edgeSetArg(vs[0], fn);
  const edges = sp.edgeEnds.length / 2;
  const inE: Bx[] = Array.from({ length: edges }, (_, x) => inEset(x, E));
  const mem: Alt[] = [];
  for (let e = 0; e < edges; e++) {
    if (inE[e] === false) continue;
    const reach = reachedFrom(ctx, sp.edgeEnds[2 * e], (y) =>
      y === e ? false : inE[y],
    );
    mem.push([e, and(inE[e], not(reach[sp.edgeEnds[2 * e + 1]]))] as const);
  }
  return { k: "eset", sort: "edge", mem: mem.filter(([, g]) => g !== false) };
}

/** `cut_cells(E, S)`, read as its definition: a cell `q` where a member of
 * `S` reaches another across `E`, and does not across the edges of `E` not at
 * `q`. */
function cutCells(fn: string, vs: readonly V[], ctx: Ctx): V {
  const { sp } = ctx.board;
  const E = edgeSetArg(vs[0], fn);
  const S = vs[1];
  if (S.k !== "eset" || S.sort !== "cell") throw new TypeError(`${fn}: a set of cells`);
  const inE = Array.from({ length: sp.edgeEnds.length / 2 }, (_, x) => inEset(x, E));
  const inS = sp.cells.map((c) => inEset(c, S));
  const whole = sp.cells.map((a) => reachedFrom(ctx, a, (e) => inE[e]));
  const mem = sp.cells.map((q): Alt => {
    const parted: Bx[] = [];
    for (const a of sp.cells) {
      if (a === q || inS[a] === false) continue;
      const without = reachedFrom(ctx, a, (e) =>
        sp.edgeEnds[2 * e] === q || sp.edgeEnds[2 * e + 1] === q ? false : inE[e],
      );
      for (let b = a + 1; b < sp.cells.length; b++)
        if (b !== q) parted.push(and(inS[a], inS[b], whole[a][b], not(without[b])));
    }
    return [q, or(...parted)];
  });
  return { k: "eset", sort: "cell", mem: mem.filter(([, g]) => g !== false) };
}

/**
 * The readings of a board of diagonals (Slant's): its points, which way a
 * diagonal runs through one, the points the diagonals join, the cells
 * joined across a set of edges, and the mark on the edges. `null` for any
 * other function.
 */
function diagonalCall(fn: string, vs: readonly V[], ctx: Ctx): V | null {
  const { board } = ctx;
  const { sp } = board;
  const mark = board.edgeMark;
  // The mark on an edge: its candidates, which only a technique reads.
  if (mark !== null && fn === mark.name) {
    if (ctx.mode === "rule") throw new TypeError(`${fn} in a rule`);
    return lift(vs[0], fn, (e) =>
      vsetOf(board, (n) => (e < 0 ? false : (mark.cand[e][n] ?? false))),
    );
  }
  // The mark on a cell naming a clue: which clue, or none, which only a
  // technique reads. A consistent board's cell names one at most.
  const named = board.cellMark;
  if (named !== null && fn === named.name) {
    if (ctx.mode === "rule") throw new TypeError(`${fn} in a rule`);
    return lift(vs[0], fn, (c): V => {
      if (c < 0) return elem(`clue ${named.kind}`, -1);
      const row = named.names[c];
      return {
        k: "elem",
        sort: `clue ${named.kind}`,
        alts: [...row.map((g, i) => [i, g] as const), [-1, and(...row.map(not))]],
      };
    });
  }
  switch (fn) {
    case "opp":
      return lift(vs[0], fn, (c) =>
        lift(vs[1], fn, (p) => elem("cell", c < 0 || p < 0 ? -1 : opp(sp, c, p))),
      );
    case "mark":
      // A cell named a clue is what the naming means of the answer.
      if (!ctx.concluding) throw new Error("mark outside a conclusion");
      return lift(vs[0], fn, (c) =>
        lift(vs[1], fn, (i) => ({
          k: "bool",
          v: c < 0 || i < 0 ? false : cellMeaning(ctx, c, i),
        })),
      );
    case "points":
      return lift(vs[0], fn, (c) => allOf("point", c < 0 ? [] : sp.cellPoints[c]));
    case "slash":
      return lift(vs[0], fn, (c) =>
        lift(vs[1], fn, (k) => ({
          k: "num",
          v: c < 0 || k < 0 ? -1 : slash(sp, c, k),
        })),
      );
    case "straight":
      return lift(vs[0], fn, (j) =>
        lift(vs[1], fn, (k) => allOf("point", straight(sp, j, k))),
      );
    case "linked":
      return lift(vs[0], fn, (k) => (k < 0 ? allOf("point", []) : linkedOf(ctx, k)));
    case "through":
      return through(fn, vs, ctx);
    case "cut_edges":
      return cutEdges(fn, vs, ctx);
  }
  return null;
}

/**
 * The readings of a tiling (`tilingSpace`, Loopy's): the edges round a dot,
 * a face or an angle, the angles round a dot or a face, a face's dots, the
 * faces beside an edge and an angle's dot, each in the order the runtime
 * lists them; and the relation over the edges, where the description keeps
 * one. `null` for any other function.
 */
function tilingCall(fn: string, vs: readonly V[], ctx: Ctx): V | null {
  const { board } = ctx;
  const { sp } = board;
  const rel = board.relation;
  if (rel !== null && (fn === rel.name || fn === "related" || fn === "relate")) {
    if (ctx.mode === "rule") throw new TypeError(`${fn} in a rule`);
    // `pair(e, f)`: 1 where they may be alike, 2 where they may be opposite.
    if (fn === rel.name)
      return lift(vs[0], fn, (e) =>
        lift(vs[1], fn, (f) =>
          vsetOf(board, (d) =>
            e < 0 || f < 0
              ? false
              : d === 1
                ? not(rel.opposite[e][f])
                : d === 2
                  ? not(rel.alike[e][f])
                  : false,
          ),
        ),
      );
    if (fn === "related")
      return lift(vs[0], fn, (e) => ({
        k: "eset",
        sort: "edge",
        mem:
          e < 0
            ? []
            : sp.edges
                .map(
                  (f) =>
                    [
                      f,
                      or(rel.alike[e][f] ?? false, rel.opposite[e][f] ?? false),
                    ] as const,
                )
                .filter(([, g]) => g !== false),
      }));
    // `relate(e, f, d)`: the fact that the answer relates them so.
    if (!ctx.concluding) throw new Error("relate outside a conclusion");
    const d = num(vs[2], fn);
    return lift(vs[0], fn, (e) =>
      lift(vs[1], fn, (f): V => {
        if (e < 0 || f < 0) return { k: "bool", v: false };
        const same = cmp("=", board.ans[e], board.ans[f]);
        return {
          k: "bool",
          v: or(and(cmp("=", d, 1), same), and(cmp("=", d, 2), not(same))),
        };
      }),
    );
  }
  if (!sp.tiling) return null;
  const sortOf = vs[0]?.k === "elem" ? vs[0].sort : null;
  const listed = (sort: string, of: readonly (readonly number[])[]): V =>
    lift(vs[0], fn, (x) => allOf(sort, x < 0 ? [] : of[x]));
  switch (fn) {
    case "edges":
      if (sortOf === "face") return listed("edge", sp.faceEdges);
      if (sortOf === "angle") return listed("edge", sp.angleEdges);
      return listed("edge", sp.cellEdges);
    case "angles":
      if (sortOf === "face") return listed("angle", sp.faceAngles);
      return listed("angle", sp.cellAngles);
    case "faces":
      return listed("face", sp.edgeFaces);
    case "apex":
      return lift(vs[0], fn, (a) => elem("cell", a < 0 ? -1 : sp.angleCell[a]));
  }
  return null;
}

/** `run_lengths(L, S)`: each way the line's squares can be in `S` or not,
 * under its guard, and the lengths that way makes; a line of a small board
 * has few. */
function runLengths(line: V, set: V, sp: GridSpace): V {
  const S =
    set.k === "vset" && set.mem.every((g) => g === false) ? allOf("cell", []) : set;
  if (S.k !== "eset") throw new TypeError("run_lengths: not a set");
  return lift(line, "run_lengths", (L) => {
    const cells = L < 0 ? [] : sp.lineCells[L];
    const held = cells.map((c) => inEset(c, S));
    const ways: (readonly [Bx, V])[] = [];
    for (let p = 0; p < 1 << cells.length; p++) {
      const g = and(...held.map((h, i) => ((p >> i) & 1 ? h : not(h))));
      if (g === false) continue;
      const lengths = [
        ...runsOf(
          cells,
          cells.filter((_, i) => (p >> i) & 1),
        ),
      ];
      ways.push([g, { k: "list", len: lengths.length, items: lengths }]);
    }
    return join(ways);
  });
}

/** A call: a name the description declares, else a built-in of
 * `builtins.ts`, else one of its definitions. */
function call(fn: string, args: readonly Expr[], env: Env, ctx: Ctx): V {
  if (fn === "clues") {
    const a = args[0];
    if (a.k !== "name") throw new TypeError("clues(kind)");
    return { k: "clues", kind: a.name };
  }
  const unevaluated =
    clueTerm(fn, args, env, ctx) ??
    bentSight(fn, args, env, ctx) ??
    (fn === "latin" ? latinTerm(args, env, ctx) : null);
  if (unevaluated !== null) return unevaluated;
  const filling = env.get(fn);
  if (filling?.k === "fill") {
    const x = evaluate(args[0], env, ctx);
    return lift(x, fn, (c) => ({ k: "num", v: filling.vals.get(c) ?? -1 }));
  }
  const vs = args.map((x) => evaluate(x, env, ctx));
  const declared = declaredTerm(fn, vs, ctx);
  if (declared !== null) return declared;
  if (BUILTINS.has(fn)) {
    const term = builtinTerm(fn as BuiltinName, vs, ctx);
    if (term !== null) return term;
  }
  return definitionTerm(fn, vs, ctx);
}

/** `clue(kind, x)` and a clue at the board's field; `null` for any other
 * call. */
function clueTerm(fn: string, args: readonly Expr[], env: Env, ctx: Ctx): V | null {
  const field = [...ctx.d.clueKinds.values()].find((c) => c.fields.has(fn));
  if (field !== undefined) {
    // A clue at the board's field, of the clue, and of a cell where it is
    // one a cell.
    const k = evaluate(args[0], env, ctx);
    const x = field.fields.get(fn)?.at === null ? null : evaluate(args[1], env, ctx);
    return join(
      clueOf(ctx, k).map(({ clue, g }) => {
        if (clue === null) return [g, { k: "num", v: -1 } as V] as const;
        return [g, fieldOf(clue, fn, x)] as const;
      }),
    );
  }
  if (fn !== "clue") return null;
  const a = args[0];
  if (a.k !== "name") throw new TypeError("clue(kind, x)");
  const x = evaluate(args[1], env, ctx);
  const list = ctx.board.clues.get(a.name) ?? [];
  // A clue per value sits at its element for the value read third.
  const per = args.length === 3 ? num(evaluate(args[2], env, ctx), "clue") : null;
  if (per !== null && typeof per !== "number")
    throw new TypeError("clue(kind, x, d): d is a value the binding gives");
  return lift(x, "clue", (e) => {
    const id = per === null ? e : perPlace(e, per);
    const here = list.filter((k) => k.at === id);
    if (here.length === 0) return { k: "num", v: -1 };
    return join([
      ...here.map((k) => [k.present, k.v] as const),
      [not(or(...here.map((k) => k.present))), { k: "num", v: -1 }],
    ]);
  });
}

/** Whether no two of `xs` are equal: a truth where each is a number. */
const distinct = (xs: readonly Nx[]): Bx =>
  xs.every((x) => typeof x === "number")
    ? new Set(xs).size === xs.length
    : Z3.Distinct(...xs.map(asZ3));

/** `latin(value, lines)`: the answer distinct in every line, or where a value
 * repeats, each value of the domain `times(d)` times in each. */
function latinTerm(args: readonly Expr[], env: Env, ctx: Ctx): V {
  const { board } = ctx;
  const lines = evaluate(args[1], env, ctx);
  if (lines.k !== "eset") throw new TypeError("latin(f, lines)");
  const dom = evaluate(ctx.d.domain, new Map(), ctx);
  if (dom.k !== "vset") throw new TypeError("latin: the domain is not a set of values");
  const each = (cells: readonly number[]): Bx =>
    ctx.d.repeat === null
      ? distinct(cells.map((c) => board.ans[c]))
      : and(
          ...dom.mem.map((g, n) =>
            implies(
              g,
              cmp(
                "=",
                sumOf(cells.map((c) => ite(cmp("=", board.ans[c], n), 1, 0))),
                timesOf(ctx, n),
              ),
            ),
          ),
        );
  return {
    k: "bool",
    v: and(...lines.mem.map(([L, g]) => implies(g, each(board.sp.lineCells[L])))),
  };
}

/** A read by a name the description declares: a mark, a relation or a
 * partition. `null` for any other name. */
function declaredTerm(fn: string, vs: readonly V[], ctx: Ctx): V | null {
  const { board } = ctx;
  const { sp } = board;
  // A mark or a relation the description declares, read by its name.
  if (
    fn === board.edgeMark?.name ||
    fn === board.cellMark?.name ||
    fn === board.relation?.name
  ) {
    const read = diagonalCall(fn, vs, ctx) ?? tilingCall(fn, vs, ctx);
    if (read !== null) return read;
  }
  // A partition named as a function: the part holding a cell, and of none,
  // none.
  if (ctx.d.json.space.units.includes(fn) && board.regions.get(fn) === undefined)
    return lift(vs[0], fn, (c) => (c < 0 ? NONE : elem("line", sp.boxOf[c])));
  // A relation the board deals: each cell in it where that pair is, and of
  // none, nothing.
  const related = board.relations.get(fn);
  if (related !== undefined)
    return lift(vs[0], fn, (a) =>
      a < 0
        ? allOf("cell", [])
        : {
            k: "eset",
            sort: "cell",
            mem: sp.cells.map((b) => [b, related[a][b]] as const),
          },
    );
  const holding = board.regions.get(fn);
  if (holding !== undefined)
    return lift(vs[0], fn, (c) => {
      if (c < 0) return NONE;
      const at = holding.parts.flatMap((p, i) =>
        p.includes(c) && holding.present[i] !== false
          ? [[i, holding.present[i]] as const]
          : [],
      );
      return { k: "elem", sort: `region ${fn}`, alts: at };
    });
  return null;
}

/** A lookup of one element in the space's table: an element or a set of
 * sort `to`. Of none it reads `ofNone`, or nothing where that is `null`. */
function looked(
  fn: string,
  v: V,
  table: (c: number) => number | readonly number[],
  to: string,
  ofNone: V | null,
): V {
  return lift(v, fn, (c) => {
    if (c < 0) {
      if (ofNone === null) throw new Error(`${fn} of none`);
      return ofNone;
    }
    const at = table(c);
    return typeof at === "number" ? elem(to, at) : allOf(to, at);
  });
}

/**
 * Each built-in of `builtins.ts` as z3 reads it, or `null` where this board
 * has none of that name. A built-in with no case does not typecheck. On a
 * board of constants a term is a constant too, which is what these readings
 * and the compiled ones are held to each other by.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: one case a built-in, checked exhaustive.
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: the same.
function builtinTerm(fn: BuiltinName, vs: readonly V[], ctx: Ctx): V | null {
  const { board } = ctx;
  const { sp } = board;
  // None, which an element may be under some guard, reads as nothing: no
  // value, no candidates, no fact about it holding.
  const cellFn = (f: (c: number) => V, ofNone: V | null = null): V =>
    lift(vs[0], fn, (c) => {
      if (c >= 0) return f(c);
      if (ofNone === null) throw new Error(`${fn} of none`);
      return ofNone;
    });
  switch (fn) {
    case "abs": {
      const a = num(vs[0], fn);
      if (typeof a === "number") return { k: "num", v: Math.abs(a) };
      return { k: "num", v: ite(cmp("<", a, 0), arith("-", 0, a), a) };
    }
    case "bits": {
      // Each of the board's values is a member where that bit of the number
      // is one, and none is where the number is below 0. An unknown number is
      // read by cases up to the board's word, every number whose bits reach
      // no further than `top`'s, since z3 left with `div` and `mod` on a
      // Subsets board could not find even one answer in 17 minutes
      // (2026-11-09); past the word, by arithmetic.
      const a = num(vs[0], fn);
      if (typeof a === "number")
        return vsetOf(board, (d) => a >= 0 && ((a >> d) & 1) === 1);
      const word = 2 ** Math.max(1, Math.ceil(Math.log2(board.top + 1)));
      const under = Array.from({ length: word }, (_, v) => v);
      return vsetOf(board, (d) =>
        or(
          ...under.filter((v) => ((v >> d) & 1) === 1).map((v) => cmp("=", a, v)),
          and(
            cmp(">=", a, word),
            asZ3(a)
              .div(2 ** d)
              .mod(2)
              .eq(1),
          ),
        ),
      );
    }
    case "range": {
      // Each member under its being between the ends, which may be unknown.
      const lo = num(vs[0], fn);
      const hi = num(vs[1], fn);
      return vsetOf(board, (d) => and(cmp(">=", d, lo), cmp("<=", d, hi)));
    }
    case "row":
      return looked(fn, vs[0], (c) => sp.rowOf[c], "line", NONE);
    case "col":
      return looked(fn, vs[0], (c) => sp.colOf[c], "line", NONE);
    case "peers":
      return looked(fn, vs[0], (c) => sp.peers[c], "cell", null);
    case "adj4":
      return looked(fn, vs[0], (c) => sp.adj4[c], "cell", allOf("cell", []));
    case "adj8":
      return looked(fn, vs[0], (c) => sp.adj8[c], "cell", allOf("cell", []));
    case "units_of":
      return looked(fn, vs[0], (c) => sp.unitsOf[c], "line", null);
    case "corners":
      return looked(fn, vs[0], (c) => sp.cellCorners[c], "corner", allOf("corner", []));
    case "sight":
      return looked(fn, vs[0], (s) => sp.sight[s], "cell", null);
    case "opposite":
      return looked(fn, vs[0], (s) => sp.opposite[s], "slot", null);
    case "x":
      return lift(vs[0], fn, (c) => ({ k: "num", v: c < 0 ? -1 : c % sp.w }));
    case "y":
      return lift(vs[0], fn, (c) => ({ k: "num", v: c < 0 ? -1 : (c / sp.w) | 0 }));
    case "mark":
    case "points":
    case "slash":
    case "straight":
    case "linked":
    case "through":
    case "cut_edges":
    case "opp":
      return diagonalCall(fn, vs, ctx);
    case "cut_cells":
      return cutCells(fn, vs, ctx);
    case "way_out":
      return lift(vs[0], fn, (f) => allOf("edge", f < 0 ? [] : sp.faceWayOut[f]));
    case "joined_faces":
      return joinedFaces(fn, vs, ctx);
    case "above":
    case "left":
    case "right":
    case "upward":
      return laidCall(fn, vs, ctx);
    case "edges":
    case "angles":
    case "faces":
    case "apex":
    case "related":
    case "relate":
      return tilingCall(fn, vs, ctx);
    case "on_grid": {
      const x = num(vs[0], fn);
      const y = num(vs[1], fn);
      return {
        k: "bool",
        v: and(cmp(">=", x, 0), cmp("<", x, sp.w), cmp(">=", y, 0), cmp("<", y, sp.h)),
      };
    }
    // What only a technique's words or a plan read.
    case "path":
    case "least_start":
    case "greatest_start":
      throw new Error(`${fn} is not checked`);
    case "cells": {
      const s = vs[0];
      const part =
        s.k === "elem" && s.sort.startsWith("region ")
          ? board.regions.get(s.sort.slice("region ".length))
          : undefined;
      if (part !== undefined)
        return lift(s, fn, (r) => allOf("cell", r < 0 ? [] : part.parts[r]));
      if (s.k === "elem" && s.sort === "face")
        return lift(s, fn, (f) => allOf("cell", f < 0 ? [] : sp.faceCells[f]));
      if (s.k === "elem" && s.sort === "corner")
        return lift(s, fn, (k) => allOf("cell", sp.cornerCells[k]));
      if (s.k === "elem" && s.sort === "point")
        return lift(s, fn, (k) => allOf("cell", k < 0 ? [] : sp.pointCells[k]));
      if (s.k === "elem" && s.sort === "center")
        return lift(s, fn, (k) => allOf("cell", k < 0 ? [] : sp.centerCells[k]));
      if (s.k === "elem" && s.sort === "pentomino")
        return lift(s, fn, (p) => allOf("cell", p < 0 ? [] : pentominoCells(sp, p)));
      if (s.k === "elem" && s.sort === "tetromino")
        return lift(s, fn, (p) => allOf("cell", p < 0 ? [] : tetrominoCells(sp, p)));
      if (s.k === "elem" && s.sort === "rect")
        return lift(s, fn, (r) => allOf("cell", r < 0 ? [] : rectCells(sp, r)));
      return lift(vs[0], fn, (L) => allOf("cell", L < 0 ? [] : sp.lineCells[L]));
    }
    case "pentominoes": {
      // Each place over the cell, where the number is its shape's.
      const n = num(vs[1], fn);
      return lift(vs[0], fn, (c) => ({
        k: "eset",
        sort: "pentomino",
        mem:
          c < 0
            ? []
            : [...PENTOMINO_LETTERS]
                .flatMap((_, shape) =>
                  pentominoesOver(sp, c, shape).map(
                    (p) => [p, cmp("=", n, shape)] as const,
                  ),
                )
                .filter(([, g]) => g !== false),
      }));
    }
    case "pentomino":
      return shapeOfSet(
        sp,
        vs[0],
        fn,
        [...PENTOMINO_LETTERS].flatMap((_, shape) =>
          [...new Set(sp.cells.flatMap((c) => pentominoesOver(sp, c, shape)))].map(
            (p) => ({ shape, cells: pentominoCells(sp, p) }),
          ),
        ),
      );
    case "tetrominoes_in": {
      // Each place on the grid, where the set holds its cells.
      const S = vs[0];
      if (S.k === "vset" && S.mem.every((g) => g === false))
        return { k: "eset", sort: "tetromino", mem: [] };
      if (S.k !== "eset") throw new TypeError(`${fn}: not a set`);
      return {
        k: "eset",
        sort: "tetromino",
        mem: tetrominoesIn(sp, sp.cells)
          .map(
            (p) => [p, and(...tetrominoCells(sp, p).map((c) => inEset(c, S)))] as const,
          )
          .filter(([, g]) => g !== false),
      };
    }
    case "tetromino": {
      const x = vs[0];
      if (x.k === "elem")
        return lift(x, fn, (p) => ({
          k: "num",
          v: p < 0 ? -1 : tetrominoShape(sp, p),
        }));
      return shapeOfSet(
        sp,
        x,
        fn,
        tetrominoesIn(sp, sp.cells).map((p) => ({
          shape: tetrominoShape(sp, p),
          cells: tetrominoCells(sp, p),
        })),
      );
    }
    case "rects": {
      // Each rectangle holding the cell where the number is its size, or 0.
      const n = num(vs[1], fn);
      return lift(vs[0], fn, (c) => ({
        k: "eset",
        sort: "rect",
        mem:
          c < 0
            ? []
            : rectsOf(sp, c, 0)
                .map(
                  (r) =>
                    [
                      r,
                      or(
                        cmp("=", n, 0),
                        cmp("=", n, rectWidth(sp, r) * rectHeight(sp, r)),
                      ),
                    ] as const,
                )
                .filter(([, g]) => g !== false),
      }));
    }
    case "width":
      return lift(vs[0], fn, (r) => ({ k: "num", v: r < 0 ? -1 : rectWidth(sp, r) }));
    case "height":
      return lift(vs[0], fn, (r) => ({ k: "num", v: r < 0 ? -1 : rectHeight(sp, r) }));
    case "inner":
      if (vs[0].k === "elem" && vs[0].sort === "pentomino")
        return lift(vs[0], fn, (p) =>
          allOf("edge", p < 0 ? [] : pentominoInner(sp, p)),
        );
      return lift(vs[0], fn, (r) => allOf("edge", r < 0 ? [] : rectInner(sp, r)));
    case "rim":
      if (vs[0].k === "elem" && vs[0].sort === "pentomino")
        return lift(vs[0], fn, (p) => allOf("edge", p < 0 ? [] : pentominoRim(sp, p)));
      return lift(vs[0], fn, (r) => allOf("edge", r < 0 ? [] : rectRim(sp, r)));
    case "within": {
      const r = num(vs[1], fn);
      if (typeof r !== "number") throw new Error("within: a distance the board fixes");
      return cellFn((c) => allOf("cell", within(sp, c, r)));
    }
    case "ray":
      // A cell with itself names no direction.
      return lift(vs[0], fn, (c) =>
        lift(vs[1], fn, (n) =>
          allOf("cell", c < 0 || n < 0 || c === n ? [] : ray(sp, c, n)),
        ),
      );
    case "step": {
      // Each direction under the value naming it, and none under every
      // other value.
      const d = num(vs[1], fn);
      return lift(vs[0], fn, (c) => {
        if (c < 0) return NONE;
        const named = DIRECTIONS.map((k) => cmp("=", d, k));
        return {
          k: "elem",
          sort: "cell",
          alts: merged([
            ...DIRECTIONS.map((k, i) => [step(sp, c, k), named[i]] as const),
            [-1, not(or(...named))],
          ]),
        };
      });
    }
    case "compass": {
      // Each direction and distance under the values naming them, and none
      // under every other.
      const a = num(vs[1], fn);
      const k = num(vs[2], fn);
      const far = Math.max(sp.w, sp.h);
      return lift(vs[0], fn, (c) => {
        if (c < 0) return NONE;
        const parts: (readonly [number, Bx])[] = [];
        for (let i = 1; i <= 8; i++)
          for (let n = 1; n < far; n++)
            parts.push([compass(sp, c, i, n), and(cmp("=", a, i), cmp("=", k, n))]);
        const named = parts.filter(([at]) => at >= 0);
        return {
          k: "elem",
          sort: "cell",
          alts: merged([...named, [-1, not(or(...named.map(([, g]) => g)))]]),
        };
      });
    }
    case "to":
      return lift(vs[0], fn, (c) =>
        c < 0 ? NONE : { k: "elem", sort: "cell", alts: namedBy(ctx, c) },
      );
    case "onward": {
      // The cell each count of links on reaches, under the values naming
      // the links, as far as the count can be; none once a link names none.
      const i = num(vs[1], fn);
      const most = bounds(i)?.[1] ?? 2 * sp.cells.length;
      return lift(vs[0], fn, (c) => {
        if (c < 0) return NONE;
        const walk = onwardWalk(ctx, c, most);
        const parts: Alt[] = [];
        for (let t = 0; t <= most; t++) {
          const now = cmp("=", i, t);
          for (const [id, g] of walk[t]) parts.push([id, and(now, g)]);
        }
        parts.push([-1, or(cmp("<", i, 0), cmp(">", i, most))]);
        return { k: "elem", sort: "cell", alts: merged(parts) };
      });
    }
    case "chain": {
      const reachOf = chainReach(ctx);
      return lift(vs[0], fn, (c) => {
        if (c < 0) return allOf("cell", []);
        const reach = reachOf(c);
        return {
          k: "eset",
          sort: "cell",
          mem: sp.cells
            .map((x) => [x, reach[x]] as const)
            .filter(([, g]) => g !== false),
        };
      });
    }
    case "last": {
      // The member of the chain whose value names none; none where every
      // member names one, a loop.
      const reachOf = chainReach(ctx);
      const ends = sp.cells.map(
        (x) => namedBy(ctx, x).find(([at]) => at === -1)?.[1] ?? false,
      );
      return lift(vs[0], fn, (c) => {
        if (c < 0) return { k: "elem", sort: "none", alts: [[-1, true]] };
        const reach = reachOf(c);
        const at = sp.cells.map((x) => and(reach[x], ends[x]));
        return {
          k: "elem",
          sort: "cell",
          alts: merged([
            ...sp.cells.map((x) => [x, at[x]] as const),
            [-1, not(or(...at))],
          ]),
        };
      });
    }
    case "beam": {
      // With a cell and a value, as if the cell held it; a cell that is none
      // supposes nothing.
      const as = vs.length === 3 ? alts(vs[1], fn) : ([[-1, true]] as const);
      const d = vs.length === 3 ? num(vs[2], fn) : 0;
      return lift(vs[0], fn, (s) =>
        join(
          as
            .filter(([, g]) => g !== false)
            .map(([u, g]) => [
              g,
              {
                k: "num",
                v: joinNum(
                  beamPaths(ctx, s, u, d).map(([p, r]) => [p, r < 0 ? -1 : r]),
                ),
              },
            ]),
        ),
      );
    }
    case "ahead":
      return lift(vs[0], fn, (s) => ({
        k: "elem",
        sort: "cell",
        alts: merged(beamPaths(ctx, s, -1, 0).map(([p, r]) => [r < 0 ? ~r : -1, p])),
      }));
    case "across":
      return lift(vs[0], fn, (k) =>
        lift(vs[1], fn, (c) => {
          const cs = sp.cornerCells[k];
          return elem("cell", cs[3 - cs.indexOf(c)]);
        }),
      );
    case "nth":
      return nthOf(vs[0], num(vs[1], fn), fn);
    case "index": {
      // In a set the marks decide, the members before one each count under
      // their guard, and an element not in it is at -1.
      const L = vs[1];
      if (L.k !== "eset") throw new TypeError(`${fn}: not a set`);
      return lift(vs[0], fn, (id) => {
        const i = L.mem.findIndex(([m]) => m === id);
        if (i < 0) return { k: "num", v: -1 };
        const before = sumOf(L.mem.slice(0, i).map(([, g]) => ite(g, 1, 0)));
        return { k: "num", v: ite(L.mem[i][1], before, -1) };
      });
    }
    case "stretch": {
      // A cell of L is in the stretch round c where every cell from c to it
      // is in S.
      // A comprehension that binds nothing is an empty set of values.
      const S =
        vs[2].k === "vset" && vs[2].mem.every((g) => g === false)
          ? allOf("cell", [])
          : vs[2];
      if (S.k !== "eset") throw new TypeError(`${fn}: not a set`);
      return lift(vs[0], fn, (L) =>
        lift(vs[1], fn, (c): V => {
          // A line that is none holds nothing.
          const cells = L < 0 ? [] : sp.lineCells[L];
          const i = cells.indexOf(c);
          const mem: Alt[] = cells.map((y, j) => {
            const span = j < i ? cells.slice(j, i + 1) : cells.slice(i, j + 1);
            return [y, i < 0 ? false : and(...span.map((x) => inEset(x, S)))] as const;
          });
          return { k: "eset", sort: "cell", mem: mem.filter(([, g]) => g !== false) };
        }),
      );
    }
    case "run_lengths":
      return runLengths(vs[0], vs[1], sp);
    case "connected":
    case "cuts": {
      const S =
        vs[0].k === "vset" && vs[0].mem.every((g) => g === false)
          ? allOf("cell", [])
          : vs[0];
      if (S.k !== "eset") throw new TypeError(`${fn}: not a set`);
      const mem = sp.cells.map((c) => inEset(c, S));
      if (fn === "connected") return { k: "bool", v: connectedOf(sp, mem) };
      const cut: Alt[] = sp.cells.map(
        (c) =>
          [
            c,
            and(
              mem[c],
              not(
                connectedOf(
                  sp,
                  mem.map((g, i) => (i === c ? false : g)),
                ),
              ),
            ),
          ] as const,
      );
      return { k: "eset", sort: "cell", mem: cut.filter(([, g]) => g !== false) };
    }
    case "matched": {
      // A rule: the pairing that witnesses it is unknowns of the board's own
      // (`pairingOf`), so it holds only where it is asserted, never under a
      // negation.
      if (ctx.mode !== "rule") throw new TypeError("matched outside a rule");
      const [A, B] = vs.map((s) =>
        s.k === "vset" && s.mem.every((g) => g === false) ? allOf("cell", []) : s,
      );
      if (A.k !== "eset" || B.k !== "eset") throw new TypeError("matched: not sets");
      const p = pairingOf(ctx.board);
      const out: Bx[] = [];
      const exactlyOne = (gs: Bx[]): Bx =>
        and(
          or(...gs),
          ...gs.flatMap((g, i) => gs.slice(0, i).map((h) => not(and(g, h)))),
        );
      for (const a of sp.cells) {
        const inA = inEset(a, A);
        const own = sp.adj4[a].map((b) => p(a, b));
        out.push(implies(inA, exactlyOne(own)));
        for (const b of sp.adj4[a]) out.push(implies(p(a, b), and(inA, inEset(b, B))));
      }
      for (const b of sp.cells)
        out.push(implies(inEset(b, B), exactlyOne(sp.adj4[b].map((a) => p(a, b)))));
      return { k: "bool", v: and(...out) };
    }
    case "paired": {
      // Whether two cells are a pair of the pairing `matched` asserts: what a
      // mark's `means` says of the answer's one pairing, as Check & Save
      // judges the marks together.
      if (matchedSidesOf(ctx.d.rules.map((r) => r.expr)) === null)
        throw new TypeError("paired: the rules assert no one `matched`");
      const p = pairingOf(ctx.board);
      return lift(vs[0], fn, (a) =>
        lift(vs[1], fn, (b) => ({
          k: "bool",
          v: a < 0 || b < 0 || !sp.adj4[a].includes(b) ? false : p(a, b),
        })),
      );
    }
    case "reaches": {
      // Read as reach from c over the members of S other than t, as many
      // steps as the board has cells, and counted.
      const S =
        vs[1].k === "vset" && vs[1].mem.every((g) => g === false)
          ? allOf("cell", [])
          : vs[1];
      if (S.k !== "eset") throw new TypeError(`${fn}: not a set`);
      return lift(vs[0], fn, (c) =>
        lift(vs[2], fn, (t): V => {
          if (c < 0) return { k: "num", v: 0 };
          const mem = sp.cells.map((x) => (x === t ? false : inEset(x, S)));
          let reach: Bx[] = sp.cells.map((x) => (x === c ? mem[x] : false));
          for (let k = 1; k < sp.cells.length; k++) {
            const was = reach;
            reach = sp.cells.map((x) =>
              or(was[x], and(mem[x], or(...sp.adj4[x].map((p) => was[p])))),
            );
          }
          return { k: "num", v: sumOf(reach.map((g) => ite(g, 1, 0))) };
        }),
      );
    }
    case "before": {
      // A set the marks decide keeps its order, so the members before one
      // are the earlier squares that may be in it, each under its guard.
      const L = vs[1];
      if (L.k !== "eset") throw new TypeError(`${fn}: not a set`);
      return lift(vs[0], fn, (id) => {
        const i = L.mem.findIndex(([m]) => m === id);
        return { k: "eset", sort: L.sort, mem: i < 0 ? [] : L.mem.slice(0, i) };
      });
    }
    case "cell": {
      // Off the grid is none, which a guard on the grid never reaches.
      const x = num(vs[0], fn);
      const y = num(vs[1], fn);
      const at: Alt[] = sp.cells.map(
        (c) => [c, and(cmp("=", x, c % sp.w), cmp("=", y, (c / sp.w) | 0))] as const,
      );
      at.push([-1, not(or(...at.map(([, g]) => g)))]);
      return { k: "elem", sort: "cell", alts: at.filter(([, g]) => g !== false) };
    }
    case "edge":
      return lift(vs[0], fn, (a) =>
        lift(vs[1], fn, (b) => elem("edge", sp.edgeOf(a, b))),
      );
    case "crossedBy":
      return lift(vs[0], fn, (e) => elem("edge", e < 0 ? -1 : sp.crossing[e]));
    case "ends":
      return lift(vs[0], fn, (e) =>
        allOf("cell", e < 0 ? [] : [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]),
      );
    case "end1":
    case "end2":
      // Of none (`first` of an empty set), none.
      return lift(vs[0], fn, (e) =>
        elem("cell", e < 0 ? -1 : sp.edgeEnds[2 * e + (fn === "end1" ? 0 : 1)]),
      );
    case "other":
      return lift(vs[0], fn, (e) =>
        lift(vs[1], fn, (c) =>
          elem(
            "cell",
            sp.edgeEnds[2 * e] === c ? sp.edgeEnds[2 * e + 1] : sp.edgeEnds[2 * e],
          ),
        ),
      );
    case "known":
      return cellFn((c) => ({ k: "bool", v: knownAt(ctx, c) }), {
        k: "bool",
        v: false,
      });
    case "value":
      return cellFn((c) => ({ k: "num", v: cellValue(ctx, c) }), { k: "num", v: -1 });
    case "cand":
      return cellFn(
        (c) => vsetOf(board, (d) => candAt(ctx, c, d)),
        vsetOf(board, () => false),
      );
    case "times":
      return { k: "num", v: timesOf(ctx, num(vs[0], fn)) };
    case "subsets":
      return { k: "subsets", of: vs[0] };
    case "first": {
      const s = vs[0];
      if (s.k === "vset") {
        const out: Alt[] = s.mem.map(
          (g, d) => [d, and(g, ...s.mem.slice(0, d).map(not))] as const,
        );
        let acc: Nx = -1;
        for (let i = out.length - 1; i >= 0; i--) acc = ite(out[i][1], out[i][0], acc);
        return { k: "num", v: acc };
      }
      if (s.k !== "eset") throw new TypeError("first of a non-set");
      const out: Alt[] = s.mem.map(
        ([id, g], i) =>
          [id, and(g, ...s.mem.slice(0, i).map(([, h]) => not(h)))] as const,
      );
      out.push([-1, and(...s.mem.map(([, g]) => not(g)))]);
      return { k: "elem", sort: s.sort, alts: out };
    }
    case "at":
    case "per":
    case "v": {
      const k = vs[0];
      const decl =
        k.k === "elem" ? ctx.d.clueKinds.get(k.sort.slice("clue ".length)) : undefined;
      const sort = decl === undefined ? "?" : placeSort(board, decl.at);
      // A clue per value sits at its element and the value both.
      const place = (at: number): number => (decl?.per ? perElement(at) : at);
      return join(
        clueOf(ctx, k).map(({ clue, g }) => {
          // No clue (an `nth` of an empty set) reads as none, -1, on the
          // branch its guard leaves.
          if (clue === null)
            return [
              g,
              fn === "at" ? elem(sort, -1) : ({ k: "num", v: -1 } as V),
            ] as const;
          if (fn === "v") return [g, clue.v] as const;
          if (fn === "at") return [g, elem(sort, place(clue.at))] as const;
          return [g, { k: "num", v: perValue(clue.at) } as V] as const;
        }),
      );
    }
    case "strike":
    case "place": {
      if (!ctx.concluding) throw new Error(`${fn} outside a conclusion`);
      const d = num(vs[1], fn);
      // A strike on an edge is a fact about what its mark means, where the
      // answer is not the edges', and so is a strike on an angle.
      if (
        vs[0].k === "elem" &&
        ((vs[0].sort === "edge" && ctx.d.answerSort !== "edge") ||
          vs[0].sort === "angle" ||
          vs[0].sort === "face" ||
          (vs[0].sort === "cell" &&
            ctx.d.answerSort !== "cell" &&
            board.edgeMark?.sort === "cell"))
      ) {
        if (fn === "place") throw new Error("place on an edge");
        return lift(vs[0], fn, (e) => ({
          k: "bool",
          v: e < 0 ? false : cmp("!=", edgeMeaning(ctx, e), d),
        }));
      }
      return cellFn(
        (c) => ({
          k: "bool",
          v: cmp(fn === "strike" ? "!=" : "=", board.ans[c], d),
        }),
        { k: "bool", v: false },
      );
    }
    default:
      return fn satisfies never;
  }
}

/** A call of a definition the description makes, kept by board. */
function definitionTerm(fn: string, vs: readonly V[], ctx: Ctx): V {
  const { board } = ctx;
  const def = ctx.d.defs.get(fn);
  if (def !== undefined) {
    const key = definitionKey(fn, vs, ctx);
    const byBoard = definitionCache.get(ctx.d) ?? new WeakMap<Board, Map<string, V>>();
    definitionCache.set(ctx.d, byBoard);
    const kept = key === null ? undefined : byBoard.get(board)?.get(key);
    if (kept !== undefined) return kept;
    const inner = new Map<string, V>();
    def.params.forEach((p, i) => {
      inner.set(p, vs[i]);
    });
    const out = evaluate(def.body, inner, ctx);
    if (key !== null) {
      const m = byBoard.get(board) ?? new Map<string, V>();
      m.set(key, out);
      byBoard.set(board, m);
    }
    return out;
  }
  throw new ReferenceError(`unknown function ${fn}`);
}

// --- a description's board, rules and marks -----------------------------------

/** {@link BOARD_CLUES} clues at the board of a kind, each present or not,
 * and each field's value unknown within its range: one a clue, or one an
 * element of the field's sort. */
function boardClues(kind: string, fields: ClueKind["fields"], ctx: Ctx): ClueSym[] {
  const { board } = ctx;
  const listed = [...fields.values()].some((f) => f.list);
  const length = listed ? Math.max(BOARD_CLUES, board.sp.lines.length) : BOARD_CLUES;
  return Array.from({ length }, (_, k): ClueSym => {
    const values = new Map<string, Nx | readonly Nx[] | Extract<V, { k: "list" }>>();
    for (const [name, f] of fields) {
      if (f.value.k !== "call" || f.value.fn !== "range")
        throw new Error(
          `clue ${kind} ${name}: a field is checked with a range of values`,
        );
      const [lo, hi] = f.value.args.map((a) =>
        num(evaluate(a, new Map(), ctx), "range"),
      );
      const one = (id: string): I => {
        const v = Z3.Int.const(`clue_${kind}_${k}_${name}${id}_${boardCount}`);
        board.clueDomain.push(and(cmp(">=", v, lo), cmp("<=", v, hi)));
        return v;
      };
      if (f.list) {
        // A list as long as the board's longest line, at most: a number's
        // digits fill a run of squares.
        const longest = Math.max(...board.sp.lineCells.map((l) => l.length));
        const len = Z3.Int.const(`clue_${kind}_${k}_${name}_len_${boardCount}`);
        board.clueDomain.push(and(cmp(">=", len, 0), cmp("<=", len, longest)));
        const items = Array.from({ length: longest }, (_, i) => one(`_${i}`));
        values.set(name, { k: "list", len, items });
      } else if (f.at === null) values.set(name, one(""));
      else {
        if (f.at !== "cell")
          throw new Error(`clue ${kind} ${name}: only a field a cell is checked yet`);
        values.set(
          name,
          board.sp.cells.map((c) => one(`_${c}`)),
        );
      }
    }
    return {
      at: -1,
      present: Z3.Bool.const(`clue_${kind}_${k}_${boardCount}`),
      v: { k: "num", v: -1 },
      fields: values,
    };
  });
}

/** Every clue of each kind the board could be dealt (`describe-check.ts`'s
 * header): an element per member of a kind whose value is an element set,
 * each present or not; one clue a place, its value unknown, for a kind whose
 * values are numbers. */
function dealSymbolically(d: Description, board: Board): void {
  const ctx: Ctx = { board, d, mode: "rule", concluding: false, supposed: [] };
  for (const [kind, c] of d.clueKinds) {
    if (c.value === null) {
      board.clues.set(kind, boardClues(kind, c.fields, ctx));
      continue;
    }
    const part = board.regions.get(c.at) ?? null;
    const places = placesOf(board, c.at, part);
    if (places === null)
      throw new Error(
        `clue ${kind}: only edge, slot, corner, cell, point, center, line, face and region clues are checked yet`,
      );
    const site: KindSite = {
      kind,
      c,
      value: c.value,
      places,
      part,
      complete: d.json.clues?.[kind]?.complete === true,
      ctx,
    };
    board.clues.set(
      kind,
      c.list ? listClues(site) : c.per ? perValueClues(site) : placeClues(site),
    );
  }
  // Each cell may name each clue of the kind its mark names, once they are
  // dealt.
  const mark = cellMarkOf(d.json);
  if (mark !== null) {
    const n = (board.clues.get(mark.kind) ?? []).length;
    const tag = `b${boardCount}`;
    board.cellMark = {
      name: mark.name,
      kind: mark.kind,
      means: mark.means,
      names: board.sp.cells.map((c) =>
        Array.from(
          { length: n },
          (_, i): Bx => Z3.Bool.const(`${tag}_names_${c}_${i}`),
        ),
      ),
      meaning: new Map(),
    };
  }
}

/** A kind of clue being dealt symbolically, at each of its places. */
interface KindSite {
  readonly kind: string;
  readonly c: ClueKind;
  readonly value: Expr;
  readonly places: number;
  /** The partition whose regions it sits at, where it sits at one. */
  readonly part: PartitionSym | null;
  readonly complete: boolean;
  readonly ctx: Ctx;
}

/** How many places a clue at `at` has, or `null` where none is checked. */
function placesOf(board: Board, at: string, part: PartitionSym | null): number | null {
  const { sp } = board;
  const counts = new Map([
    ["edge", sp.edgeEnds.length / 2],
    ["slot", sp.slots.length],
    ["corner", sp.corners.length],
    ["cell", sp.cells.length],
    ["point", sp.points.length],
    ["center", sp.centers.length],
    ["line", sp.lines.length],
    ["face", sp.faces.length],
  ]);
  return counts.get(at) ?? part?.parts.length ?? null;
}

/** The bounds a range of numbers clue reads at place `e`. */
function rangeAt({ c, value, ctx }: KindSite, e: number): Nx[] {
  if (value.k !== "call") throw new Error("a range");
  const here = new Map([["at", elem(placeSort(ctx.board, c.at), e)]]);
  return value.args.map((a) => num(evaluate(a, here, ctx), "range"));
}

/** A list at each place: as many members as a line of it could have runs,
 * each read below the list's length, each within the range. */
function listClues(site: KindSite): ClueSym[] {
  const { kind, c, value, places, complete, ctx } = site;
  const { board } = ctx;
  if (c.at !== "line" || value.k !== "call" || value.fn !== "range")
    throw new Error(`clue ${kind}: a list is checked at lines, with a range`);
  const list: ClueSym[] = [];
  for (let e = 0; e < places; e++) {
    const [lo, hi] = rangeAt(site, e);
    const longest = Math.ceil(board.sp.lineCells[e].length / 2);
    const len = Z3.Int.const(`clue_${kind}_${e}_len_${boardCount}`);
    const items = Array.from({ length: longest }, (_, i) =>
      Z3.Int.const(`clue_${kind}_${e}_${i}_${boardCount}`),
    );
    board.clueDomain.push(
      and(cmp(">=", len, 0), cmp("<=", len, longest)),
      ...items.map((x) => and(cmp(">=", x, lo), cmp("<=", x, hi))),
    );
    const present: Bx = complete
      ? true
      : Z3.Bool.const(`clue_${kind}_${e}_${boardCount}`);
    list.push({ at: e, present, v: { k: "list", len, items } });
  }
  return list;
}

/** One clue at each place for each value the domain may hold, or of those
 * its `per` lists, each present or not, its value within its range. */
function perValueClues(site: KindSite): ClueSym[] {
  const { kind, c, value, places, ctx } = site;
  if (value.k !== "call" || value.fn !== "range")
    throw new Error(`clue ${kind}: a clue per value is checked with a range`);
  const dom = domainOfAny(ctx.d, ctx);
  const list: ClueSym[] = [];
  for (let e = 0; e < places; e++) {
    const [lo, hi] = rangeAt(site, e);
    dom.forEach((g, n) => {
      if (g === false || (c.perOf !== null && !c.perOf.includes(n))) return;
      const v = Z3.Int.const(`clue_${kind}_${e}_${n}_v_${boardCount}`);
      const present = Z3.Bool.const(`clue_${kind}_${e}_${n}_${boardCount}`);
      ctx.board.clueDomain.push(
        and(cmp(">=", v, lo), cmp("<=", v, hi)),
        implies(present, g),
      );
      list.push({ at: perPlace(e, n), present, v: { k: "num", v } });
    });
  }
  return list;
}

/** One clue a place, of a kind whose values are a range of numbers, a set of
 * values or a set of elements. */
function placeClues(site: KindSite): ClueSym[] {
  const { kind, c, value, places, part, complete, ctx } = site;
  const list: ClueSym[] = [];
  for (let e = 0; e < places; e++) {
    // A range of numbers is read as its bounds, which a value set of the
    // board's own size could not hold: a cage's sum runs past the order.
    // A complete kind at a partition's regions is on every region dealt.
    if (value.k === "call" && value.fn === "range" && (!complete || part !== null)) {
      list.push(rangeClue(site, e));
      continue;
    }
    if (part !== null)
      throw new Error(
        `clue ${kind}: a region's clue is checked with a range of values`,
      );
    const here = new Map([["at", elem(placeSort(ctx.board, c.at), e)]]);
    list.push(...setClues(site, e, evaluate(value, here, ctx)));
  }
  return list;
}

/** A clue at place `e` whose value is a number within its range. */
function rangeClue(site: KindSite, e: number): ClueSym {
  const { kind, part, complete, ctx } = site;
  const [lo, hi] = rangeAt(site, e);
  const v = Z3.Int.const(`clue_${kind}_${e}_v_${boardCount}`);
  ctx.board.clueDomain.push(and(cmp(">=", v, lo), cmp("<=", v, hi)));
  if (complete && part !== null)
    return { at: e, present: part.present[e], v: { k: "num", v } };
  const present = Z3.Bool.const(`clue_${kind}_${e}_${boardCount}`);
  if (part !== null) ctx.board.clueDomain.push(implies(present, part.present[e]));
  return { at: e, present, v: { k: "num", v } };
}

/** The clues at place `e` whose values are `values`: one each element of an
 * element set, or one whose value is in a value set. */
function setClues({ kind, complete, ctx }: KindSite, e: number, values: V): ClueSym[] {
  if (values.k === "eset")
    return [...values.mem].map(([id]) => ({
      at: e,
      present: Z3.Bool.const(`clue_${kind}_${e}_${id}_${boardCount}`),
      v: elem("cell", id),
    }));
  if (values.k !== "vset") return [];
  const v = Z3.Int.const(`clue_${kind}_${e}_v_${boardCount}`);
  ctx.board.clueDomain.push(or(...values.mem.map((g, n) => and(g, v.eq(n)))));
  return [
    {
      at: e,
      present: complete ? true : Z3.Bool.const(`clue_${kind}_${e}_${boardCount}`),
      v: { k: "num", v },
    },
  ];
}

/** The answer's domain at cell `c`. A domain may be the cell's own
 * (Seismic's, its area's numbers), unless the board is measured in a `c`
 * (Solo's). */
export function domainAt(d: Description, ctx: Ctx, c: number): Bx[] {
  const at = "c" in d.json.sizes ? new Map() : new Map([["c", elem("cell", c)]]);
  const dom = evaluate(d.domain, at, ctx);
  if (dom.k !== "vset")
    throw new TypeError("the answer's domain is not a set of values");
  return [...dom.mem];
}

/** The values some cell's domain holds: what a clue per value is dealt at. */
function domainOfAny(d: Description, ctx: Ctx): Bx[] {
  const each = ctx.board.ans.map((_, c) => domainAt(d, ctx, c));
  return Array.from({ length: ctx.board.top + 1 }, (_, n) =>
    or(...each.map((mem) => mem[n] ?? false)),
  );
}

/** A consistent relation is true of the answer, and closed, as the runtime's
 * classes are: two edges each related to a third are related to each other,
 * alike where both are or neither. */
function relationWorld(board: Board, rel: NonNullable<Board["relation"]>): Bx[] {
  const out: Bx[] = [];
  const n = rel.alike.length;
  const known = (e: number, f: number): Bx => or(rel.alike[e][f], rel.opposite[e][f]);
  for (let e = 0; e < n; e++)
    for (let f = e + 1; f < n; f++) {
      out.push(not(and(rel.alike[e][f], rel.opposite[e][f])));
      out.push(implies(rel.alike[e][f], cmp("=", board.ans[e], board.ans[f])));
      out.push(implies(rel.opposite[e][f], cmp("!=", board.ans[e], board.ans[f])));
    }
  for (let e = 0; e < n; e++)
    for (let f = 0; f < n; f++)
      for (let g = e + 1; g < n; g++) {
        if (f === e || f === g) continue;
        const closed = and(
          known(e, g),
          iff(rel.opposite[e][g], not(iff(rel.opposite[e][f], rel.opposite[f][g]))),
        );
        out.push(implies(and(known(e, f), known(f, g)), closed));
      }
  return out;
}

const onEdges = (d: Description): boolean => d.json.answer.value.sort === "edge";

/** Whether a domain holds more than one value. An edge whose own holds one is
 * placed as the board is dealt (`fill/board.ts`' `fixed`): a wall round a square
 * off the board. */
const severalOf = (mem: readonly Bx[]): Bx =>
  or(...mem.flatMap((g, n) => mem.slice(n + 1).map((o) => and(g, o))));

/** The rules, the answer's domain, and marks consistent with the answer. */
function worldOf(d: Description, board: Board): Bx[] {
  const ctx: Ctx = { board, d, mode: "rule", concluding: false, supposed: [] };
  const out: Bx[] = [...board.clueDomain];
  board.ans.forEach((a, c) => {
    const mem = domainAt(d, ctx, c);
    out.push(or(...mem.map((g, n) => and(g, a.eq(n)))));
    // A mark is of a value of the domain, which may be fewer than the order.
    board.cand[c].forEach((g, n) => {
      if (n > 0) out.push(implies(g, mem[n] ?? false));
    });
    // Consistent marks: the answer is never struck, and a placed cell holds
    // just it.
    out.push(or(...board.cand[c].map((g, n) => and(g, a.eq(n)))));
    out.push(
      implies(
        board.known[c],
        and(...board.cand[c].map((g, n) => (n === 0 ? true : iff(g, a.eq(n))))),
      ),
    );
    out.push(or(!onEdges(d), board.known[c], severalOf(mem)));
  });
  // A consistent mark on an edge or an angle holds what its `of` reads of
  // the answer, and only values its notation names.
  const mark = board.edgeMark;
  if (mark !== null) {
    const dom = evaluate(mark.notation, new Map(), ctx);
    if (dom.k !== "vset") throw new TypeError(`${mark.name}: not a set of values`);
    mark.cand.forEach((cands, e) => {
      const means = edgeMeaning(ctx, e);
      out.push(or(...cands.map((g, n) => and(g, cmp("=", means, n)))));
      out.push(...cands.map((g, n) => implies(g, dom.mem[n] ?? false)));
    });
  }
  if (board.relation !== null) out.push(...relationWorld(board, board.relation));
  // A consistent mark naming a clue names one at most, which is there, and
  // means what the mark says of the answer.
  const named = board.cellMark;
  if (named !== null) {
    const list = board.clues.get(named.kind) ?? [];
    named.names.forEach((row, c) => {
      row.forEach((g, i) => {
        if (g === false) return;
        out.push(implies(g, and(list[i].present, cellMeaning(ctx, c, i))));
        for (let j = 0; j < i; j++) out.push(not(and(g, row[j])));
      });
    });
  }
  out.push(...truths(d, board).map(([, holds]) => holds));
  return out;
}

/** Each rule's truth on the board's answer, by its name, and each clue's
 * meaning, by its kind. */
export function truths(d: Description, board: Board): [name: string, holds: Bx][] {
  const ctx: Ctx = { board, d, mode: "rule", concluding: false, supposed: [] };
  const out: [string, Bx][] = d.rules.map((r) => [
    r.name,
    bool(evaluate(r.expr, new Map(), ctx), r.name),
  ]);
  for (const [kind, c] of d.clueKinds)
    (board.clues.get(kind) ?? []).forEach((k, i) => {
      // A clue at the board is `k` in its meaning.
      const own = new Map(
        c.value === null
          ? [["k", elem(`clue ${kind}`, i)]]
          : c.per
            ? [
                ["at", elem(placeSort(board, c.at), perElement(k.at))],
                ["per", { k: "num", v: perValue(k.at) } as V],
                ["v", k.v],
              ]
            : [
                ["at", elem(placeSort(board, c.at), k.at)],
                ["v", k.v],
              ],
      );
      const means = bool(evaluate(c.means, own, ctx), `clue ${kind}`);
      out.push([`clue ${kind}`, implies(k.present, means)]);
    });
  return out;
}

export interface Verdict {
  technique: string;
  order: number;
  verdict: "sound" | "unsound" | "unknown";
  queries: number;
  seconds: number;
  /** The first binding found unsound, by its names' concrete values. */
  at?: string;
  /** Set where the check's deadline passed before it reached a verdict. */
  outOfTime?: boolean;
  /** The board an unsound verdict was found on, where the run asked for it
   * and the solver that settled it kept one. */
  model?: string[];
}

/**
 * The clue kinds a board of `order` cannot hold one of under the rules. A
 * technique's reading of such a kind is checked on no board, however sound
 * its verdict: Mathrax's quotient needs two disjoint pairs of one ratio
 * around a corner, which no Latin square smaller than 6 has.
 */
export async function impossibleKinds(
  d: Description,
  order: number,
  sizes: ReadonlyMap<string, number> = new Map(),
  cells?: number,
): Promise<string[]> {
  const board = makeBoard(order, d, sizes, cells);
  dealPartitions(d, board);
  dealSymbolically(d, board);
  const solver = new Z3.Solver();
  for (const w of worldOf(d, board)) solver.add(asZ3(w));
  const out: string[] = [];
  for (const [kind, list] of board.clues) {
    const any = or(...list.map((k) => k.present));
    if (any === false) {
      out.push(kind);
      continue;
    }
    solver.push();
    solver.add(asZ3(any));
    if ((await solver.check()) === "unsat") out.push(kind);
    solver.pop();
  }
  return out;
}

/** The sizes that are a grid's sides by name, each other side `""`. */
const sideNames = (grid: DescriptionJson["space"]["grid"]): string[] =>
  grid === undefined ? [] : [grid.w, grid.h].map((e) => nameOf(e) ?? "");

/** The boards of a tiling: the order's, one a board, and only the square ones
 * where it is the grid of squares; or of lines, the order's pictures. */
const tiledSizings = (tiling: unknown, order: number): Map<string, number>[] =>
  tiling === "lines"
    ? (LAID[order] ?? []).map((_, i) => new Map([[LAID_SIZE, i]]))
    : (TILINGS[order] ?? []).flatMap(([type], i) =>
        tiling === "square" && type !== "square" ? [] : [new Map([[TILING_SIZE, i]])],
      );

/**
 * Each assignment of the sizes an `order` board does not fix (Salad's
 * `nums`, Seismic's `mode`), over their ranges, where a repeated value
 * appears at least once, which is where the rest of the domain fits the
 * board: one map a board, and one empty map where there are none.
 */
export function sizings(d: Description, order: number): Map<string, number>[] {
  const { tiling } = d.json.space;
  if (tiling !== undefined) return tiledSizings(tiling, order);
  // A board in blocks no allowed sizes tile (a 3x3 in blocks(2, 2)), or
  // dealt blocks no two sides of 2 or more stand in for, is no board.
  const unit = unitRegion(d);
  if (
    unit !== null &&
    (isBlocks(unit[1]) || isName(unit[1], "dealt")) &&
    blockFits(d, unit[1], order).fits.length === 0
  )
    return [];
  const { grid } = d.json.space;
  // A grid of one size is checked at that order alone: at another it is a
  // board the game never deals (Subsets' 3x3 places only nine of its sixteen
  // sets). A side that only starts past the order is still checked there,
  // which costs a small board nothing.
  for (const side of sideNames(grid)) {
    const s = side in d.json.sizes ? d.json.sizes[side] : undefined;
    if (s !== undefined && !oneRow(d, side) && s.min === s.max && order !== s.min)
      return [];
  }
  const fixed = new Set([
    "order",
    "w",
    "h",
    ...(grid === undefined ? [] : [grid.w, grid.h]),
    ...spaceOf(order, d).sizes.keys(),
  ]);
  // A size wider than the board is one unknown on it, not a world a value.
  const open = new Set(openSizes(d, order));
  const free = Object.entries(d.json.sizes).filter(
    ([n]) => !fixed.has(n) && !open.has(n),
  );
  const bound = domainBound(d);
  let out: Map<string, number>[] = [new Map()];
  for (const [name, { min, max: most }] of free) {
    // A domain past the order reaches one value further than the cells
    // (Guess at one more color than slots): further adds nothing new.
    const max = name === bound ? Math.min(most ?? order + 1, order + 1) : most;
    if (max === undefined)
      throw new Error(`size ${name}: no max to build worlds up to`);
    out = out.flatMap((m) =>
      Array.from({ length: max - min + 1 }, (_, i) => new Map([...m, [name, min + i]])),
    );
  }
  return out.filter((sizes) => {
    const ctx: Ctx = {
      board: makeBoard(order, d, sizes),
      d,
      mode: "rule",
      concluding: false,
      supposed: [],
    };
    if (d.repeat === null) return true;
    const times = num(evaluate(d.repeat.times, new Map(), ctx), "repeat times");
    return typeof times === "number" && times >= 1;
  });
}

/** Whether `d`'s rules allow any answer on an `order` board: where they do
 * not, every technique is sound there and says nothing. */
export async function hasAnswer(
  d: Description,
  order: number,
  sizes: ReadonlyMap<string, number> = new Map(),
  cells?: number,
): Promise<boolean> {
  const board = makeBoard(order, d, sizes, cells);
  dealPartitions(d, board);
  dealSymbolically(d, board);
  const solver = new Z3.Solver();
  for (const w of worldOf(d, board)) solver.add(asZ3(w));
  return (await solver.check()) === "sat";
}

/** How long the default solver is given a query before the bit-blasting
 * one is asked, and z3's own "no limit". */
const QUICK_MS = Number(process.env["CHECK_QUICK_MS"] ?? 60_000);
const NO_LIMIT = 4_294_967_295;

/** Thrown where a check's deadline passes while it builds its queries. */
class OutOfTime extends Error {}

/** Whether a query being built holds most of the JavaScript heap. One that
 * outgrows it aborts the process rather than throwing, losing the run, so
 * a check stops there as it does at its deadline. */
const outOfRoom = (): boolean => {
  const h = getHeapStatistics();
  return h.used_heap_size > 0.7 * h.heap_size_limit;
};

/** Milliseconds left before `deadline`, a `performance.now()` time, as a
 * z3 timeout no longer than `cap`; 0 where it has passed. */
function timeLeft(cap: number, deadline?: number): number {
  if (deadline === undefined) return cap;
  const left = Math.trunc(deadline - performance.now());
  return left <= 0 ? 0 : Math.min(cap, left);
}

/** A board the rules allow: its answer, a value for every place the answer
 * holds, and each clue dealt, by kind and place in the kind's list, its
 * presence and its number (`null` where that part is not a plain truth or
 * number, and is left unknown). */
export interface Sample {
  ans: readonly number[];
  clues: ReadonlyMap<string, readonly { present: boolean | null; v: number | null }[]>;
  /** Whether each part a dealt partition may have is dealt, by the partition. */
  regions: ReadonlyMap<string, readonly boolean[]>;
}

/** The size of a board a description is checked on: its order, its other
 * sizes by name, and its cells where the order does not give them. */
export interface BoardSize {
  readonly order: number;
  readonly sizes?: ReadonlyMap<string, number>;
  readonly cells?: number;
}

/** The board model `m` makes of `board`. */
function sampleOf(
  board: Board,
  m: ReturnType<InstanceType<typeof Z3.Solver>["model"]>,
): Sample {
  const int = (x: I): number => {
    const v = m.eval(x, true);
    return Z3.isIntVal(v) ? Number(v.value()) : 0;
  };
  const truth = (g: Bx): boolean =>
    typeof g === "boolean" ? g : Z3.isTrue(m.eval(g, true));
  return {
    ans: board.ans.map(int),
    clues: new Map(
      [...board.clues].map(([kind, list]) => [
        kind,
        list.map((c) => ({
          present: truth(c.present),
          v: c.v.k !== "num" ? null : typeof c.v.v === "number" ? c.v.v : int(c.v.v),
        })),
      ]),
    ),
    regions: new Map(
      [...board.regions].map(([name, { present }]) => [name, present.map(truth)]),
    ),
  };
}

/**
 * Up to `count` boards the rules allow on an `order` board, their answers all
 * different and none of `seen`'s, found before `deadline`. A check pinned to
 * them ({@link checkTechnique}'s `pin`) asks every position of the marks on
 * those boards alone. Their clues are dealt as constants, so a set the clues
 * decide is built of its members alone: Dominosa's subsets of the squares
 * showing a number were 2^30 unknowns on a board of order 4 and its JavaScript
 * heap ran out building the query (2026-11-07).
 */
export async function sampleAnswers(
  d: Description,
  size: BoardSize,
  count: number,
  deadline?: number,
  seen: readonly Sample[] = [],
): Promise<{ samples: Sample[]; every: boolean }> {
  const board = makeBoard(size.order, d, size.sizes ?? new Map(), size.cells);
  dealPartitions(d, board);
  dealSymbolically(d, board);
  const solver = new Z3.Solver();
  for (const w of worldOf(d, board)) solver.add(asZ3(w));
  const block = (a: readonly number[]) =>
    solver.add(Z3.Or(...board.ans.map((x, c) => x.neq(a[c]))));
  for (const s of seen) block(s.ans);
  const out: Sample[] = [];
  while (out.length < count) {
    const ms = timeLeft(NO_LIMIT, deadline);
    if (ms === 0) break;
    solver.set("timeout", ms);
    const r = await solver.check();
    // Only `unsat` says no answer is left; `unknown` says none was found.
    if (r === "unsat") return { samples: out, every: true };
    if (r === "unknown") break;
    const s = sampleOf(board, solver.model());
    out.push(s);
    block(s.ans);
  }
  return { samples: out, every: false };
}

/** The boards a technique not proved in time is asked on, a batch. */
const SAMPLES = 8;

/** The boards sampled on one size of one world, shared by every technique
 * asked there, so that a technique and its plants are asked on the same. */
export class SampledBoards {
  private readonly pool: Sample[] = [];
  private exhausted = false;

  constructor(
    private readonly d: Description,
    private readonly order: number,
    private readonly sizes: ReadonlyMap<string, number>,
    private readonly cells: number,
  ) {}

  /**
   * `t` asked on {@link SAMPLES} boards at a time, fresh ones drawn as each
   * batch passes, until a defect, the last answer or `by`. Out of time after
   * a batch with no defect is no defect found, `sound`; `every` says every
   * answer the board has was asked.
   */
  async ask(
    t: Technique,
    split: number,
    by: number,
    run: { shard?: { index: number; of: number }; model?: boolean } = {},
  ): Promise<{ v: Verdict; asked: number; every: boolean }> {
    const d = this.d;
    const order = this.order;
    const size = { order, sizes: this.sizes, cells: this.cells };
    const pool = this.pool;
    const t0 = performance.now();
    let asked = 0;
    let queries = 0;
    let v: Verdict = {
      technique: t.id,
      order,
      verdict: "sound",
      queries: 0,
      seconds: 0,
    };
    while (performance.now() < by) {
      if (asked === pool.length && !this.exhausted) {
        const more = await sampleAnswers(d, size, SAMPLES, by, pool);
        this.exhausted = more.every;
        pool.push(...more.samples);
      }
      // Every answer asked, or none found in the time left.
      if (asked === pool.length) break;
      const batch = pool.slice(asked, asked + SAMPLES);
      v = await checkTechnique(d, t, size, split, {
        ...run,
        deadline: by,
        pin: batch,
      });
      queries += v.queries;
      if (v.outOfTime) break;
      asked += batch.length;
      if (v.verdict !== "sound") break;
    }
    v = { ...v, queries, seconds: (performance.now() - t0) / 1000 };
    if (v.outOfTime) v = { ...v, verdict: "sound", outOfTime: undefined };
    return { v, asked, every: this.exhausted && asked === pool.length };
  }
}

/** A description under one set of its variations. */
export interface World {
  where: string;
  d: Description;
}

/**
 * The worlds a description's techniques are checked in: every modifier that
 * deals a partition or a clue always applied, since a partition into single
 * cells and clues that say nothing are among what it deals; each other
 * modifier on and off; and all of it on the description's own board and
 * each ruleset's, so that a ruleset's techniques and the plain game's are
 * each checked on the other's boards. A world the checker cannot build is
 * left out, and `note` says why.
 */
export function worldsOf(
  file: DescriptionJson,
  libraries: readonly LibraryJson[],
  note: (line: string) => void,
): World[] {
  const variations = Object.entries(file.variations ?? {});
  const modifiers = variations.filter(([, v]) => variationWord(v) === "modifier");
  const rulesets = variations
    .filter(([, v]) => variationWord(v) === "ruleset")
    .map(([n]) => [n]);
  const dealing = (v: VariationJson): boolean =>
    Object.values(v.add?.space?.regions ?? {}).some((r) => isName(r, "dealt")) ||
    Object.keys(v.add?.clues ?? {}).length > 0;
  const always = modifiers.filter(([, v]) => dealing(v)).map(([n]) => n);
  const toggled = modifiers.filter(([, v]) => !dealing(v)).map(([n]) => n);
  return [[], ...rulesets].flatMap((ruleset) =>
    Array.from({ length: 1 << toggled.length }, (_, mask) => {
      const on = [...ruleset, ...always, ...toggled.filter((_, i) => mask & (1 << i))];
      const where = [file.game, ...on.map((n) => `+${n}`)].join(" ");
      const d = loadDescription(withVariations(file, on), libraries);
      const why = unbuilt(d, file);
      if (why === null) return [{ where, d }];
      note(`--  ${where}: not checked, since ${why}`);
      return [];
    }).flat(),
  );
}

/** `board`'s clues and regions dealt as `s`'s constants, its answer left open. */
function pinDealt(board: Board, s: Sample): Bx[] {
  for (const [kind, list] of board.clues) {
    const dealt = s.clues.get(kind);
    if (dealt === undefined) continue;
    board.clues.set(
      kind,
      list.map((c, i) => ({
        ...c,
        present: dealt[i].present ?? c.present,
        v: c.v.k === "num" && dealt[i].v !== null ? { k: "num", v: dealt[i].v } : c.v,
      })),
    );
  }
  const held: Bx[] = [];
  for (const [name, part] of board.regions) {
    const present = s.regions.get(name);
    if (present === undefined) continue;
    part.present.forEach((g, i) => {
      held.push(present[i] ? g : not(g));
    });
    board.regions.set(name, { ...part, present });
  }
  return held;
}

/** `board`'s answer held to `s`'s, and its clues and regions dealt as `s`'s
 * constants. */
const pinBoard = (board: Board, s: Sample): Bx[] => [
  ...pinDealt(board, s),
  ...board.ans.map((x, c) => cmp("=", x, s.ans[c])),
];

/** The board and what `d`'s rules say of it, with the clues and regions of
 * `dealt` where one is given. */
function ruledBoard(d: Description, size: BoardSize, dealt?: Sample) {
  const board = makeBoard(size.order, d, size.sizes, size.cells);
  dealPartitions(d, board);
  dealSymbolically(d, board);
  const held = dealt === undefined ? [] : pinDealt(board, dealt);
  const solver = new Z3.Solver();
  for (const w of [...worldOf(d, board), ...held]) solver.add(asZ3(w));
  return { board, solver };
}

/**
 * A board `d`'s rules allow, its answer drawn a cell at a time in a random
 * order, each a value of `random`'s wherever one is still possible, and every
 * clue shown that all the others leave room for. `null` where the rules allow
 * no board, or none was found by `deadline`.
 */
export async function drawBoard(
  d: Description,
  size: BoardSize,
  random: () => number,
  deadline: number,
): Promise<Sample | null> {
  const { board, solver } = ruledBoard(d, size);
  const holds = async (): Promise<boolean> => {
    solver.set("timeout", Math.max(1, timeLeft(NO_LIMIT, deadline)));
    return (await solver.check()) === "sat";
  };
  if (!(await holds())) return null;
  let found = sampleOf(board, solver.model());
  const keep = async (wish: Bx): Promise<void> => {
    solver.push();
    solver.add(asZ3(wish));
    if (await holds()) found = sampleOf(board, solver.model());
    else solver.pop();
  };
  const order = board.ans.map((x) => ({ x, at: random() }));
  for (const { x } of order.sort((a, b) => a.at - b.at)) {
    const top = Math.max(1, ...found.ans);
    await keep(cmp("=", x, Math.floor(random() * (top + 1))));
  }
  for (const list of board.clues.values())
    for (const c of list) if (c.present !== true) await keep(c.present);
  return performance.now() < deadline ? found : null;
}

/** Whether the clues and regions of `s` leave its answer the only one; `null`
 * where that was not settled by `deadline`. */
export async function onlyAnswer(
  d: Description,
  size: BoardSize,
  s: Sample,
  deadline: number,
): Promise<boolean | null> {
  const { board, solver } = ruledBoard(d, size, s);
  solver.add(Z3.Or(...board.ans.map((x, c) => x.neq(s.ans[c]))));
  solver.set("timeout", Math.max(1, timeLeft(NO_LIMIT, deadline)));
  const r = await solver.check();
  return r === "unknown" ? null : r === "unsat";
}

/** Whether the rules allow `s`'s answer beside its clues and regions, which
 * they need not once a clue is hidden: a rule may count the clues. */
export async function allowsAnswer(
  d: Description,
  size: BoardSize,
  s: Sample,
  deadline: number,
): Promise<boolean> {
  const { board, solver } = ruledBoard(d, size, s);
  solver.add(...board.ans.map((x, c) => x.eq(s.ans[c])));
  solver.set("timeout", Math.max(1, timeLeft(NO_LIMIT, deadline)));
  return (await solver.check()) === "sat";
}

/** Check one technique sound against `d`'s rules on an `order` board. */
export async function checkTechnique(
  d: Description,
  t: Technique,
  size: BoardSize,
  split = 1,
  run: {
    /** Only every `of`th query, from the `index`th: one process's share. */
    shard?: { index: number; of: number };
    /** Called every 50 queries with how many are done of how many due, and
     * the first binders of the query starting. */
    progress?: (done: number, of: number, at: string) => void;
    /** A `performance.now()` time past which the check stops, its verdict
     * then `unknown` with `outOfTime` set. */
    deadline?: number;
    /** Boards to ask on alone ({@link sampleAnswers}), one at a time: a
     * counterexample on one is a counterexample, and `sound` then says only
     * that none was found on them. */
    pin?: readonly Sample[];
    /** Keep the board an unsound verdict was found on, as `model`. */
    model?: boolean;
  } = {},
): Promise<Verdict> {
  const t0 = performance.now();
  const { order } = size;
  try {
    if (run.pin === undefined) return await checkWithin(d, t, size, split, run, null);
    let queries = 0;
    for (const s of run.pin) {
      const v = await checkWithin(d, t, size, split, run, s);
      queries += v.queries;
      if (v.verdict !== "sound")
        return { ...v, queries, seconds: (performance.now() - t0) / 1000 };
    }
    return {
      technique: t.id,
      order,
      verdict: "sound",
      queries,
      seconds: (performance.now() - t0) / 1000,
    };
  } catch (e) {
    if (!(e instanceof OutOfTime)) throw e;
    return {
      technique: t.id,
      order,
      verdict: "unknown",
      queries: 0,
      seconds: 0,
      outOfTime: true,
    };
  }
}

/**
 * The answer to a query `bad`, already on `solver`: the default for
 * `QUICK_MS`, then bit-blasted, then the default again with no limit but the
 * deadline; and whether the bit-blasted solver settled it.
 *
 * A count of squares, a sum of terms each 0 or 1 (Mines' mine total read
 * alone), sends the default search splitting square by square past an hour,
 * and bit-blasted to SAT it is settled in seconds (2026-11-02). Each answers
 * soundly, so which settles a query is only a matter of time.
 */
function settler(
  solver: InstanceType<typeof Z3.Solver>,
  rules: readonly B[],
  deadline?: number,
) {
  const blasted = Z3.AndThen(
    "simplify",
    "lia2card",
    "pb2bv",
    "bit-blast",
    "sat",
  ).solver();
  for (const w of rules) blasted.add(w);
  const left = (limit: number): number => {
    const ms = timeLeft(limit, deadline);
    if (ms === 0) throw new OutOfTime();
    return ms;
  };
  return async (bad: Bx) => {
    solver.set("timeout", left(QUICK_MS));
    let r = await solver.check();
    let blastedSettled = false;
    if (r === "unknown") {
      const ms = left(NO_LIMIT);
      blasted.push();
      blasted.add(asZ3(bad));
      blasted.set("timeout", ms);
      r = await blasted.check();
      blastedSettled = r !== "unknown";
      blasted.pop();
    }
    if (r === "unknown") {
      solver.set("timeout", left(NO_LIMIT));
      r = await solver.check();
    }
    return { r, blastedSettled };
  };
}

/**
 * The board an unsound verdict was found on, where it is `wanted` or
 * `CHECK_MODEL=1`, which also prints it: the result line names it only by its
 * first binder. The bit-blasted solver keeps no model once popped, so a
 * verdict it settled has none to ask for.
 */
function unsoundModel(
  wanted: boolean,
  solver: InstanceType<typeof Z3.Solver>,
  board: Parameters<typeof modelLines>[1],
  at: string,
) {
  const printed = Boolean(process.env["CHECK_MODEL"]);
  if (!wanted && !printed) return undefined;
  const model = modelLines(solver, board, at);
  if (printed) say(model.join("\n"));
  return model;
}

/** Some binding of the binders past the first `split`, whose premise holds and
 * whose conclusion does not. */
function unsoundBindings(
  t: Technique,
  split: number,
  head: { readonly env: Env; readonly g: Bx },
  ctx: Ctx,
  stop: () => void,
): Bx {
  const parts: Bx[] = [];
  bindings(t.binders, split, head.env, head.g, ctx, (env, g) => {
    stop();
    const premise =
      t.premise === null ? true : bool(evaluate(t.premise, env, ctx), "premise");
    const concl = bool(
      evaluate(t.conclude, env, { ...ctx, concluding: true }),
      "conclusion",
    );
    parts.push(and(g, premise, not(concl)));
  });
  return or(...parts);
}

async function checkWithin(
  d: Description,
  t: Technique,
  { order, sizes = new Map(), cells }: BoardSize,
  split: number,
  run: {
    shard?: { index: number; of: number };
    progress?: (done: number, of: number, at: string) => void;
    deadline?: number;
    model?: boolean;
  },
  sample: Sample | null,
): Promise<Verdict> {
  const t0 = performance.now();
  const { deadline } = run;
  let calls = 0;
  const stop = (): void => {
    if (deadline !== undefined && performance.now() > deadline) throw new OutOfTime();
    // The heap's statistics cost more than the clock, so read every 1,000th.
    if (++calls % 1000 === 0 && outOfRoom()) throw new OutOfTime();
  };
  const board = makeBoard(order, d, sizes, cells);
  dealPartitions(d, board);
  dealSymbolically(d, board);
  const pinned = sample === null ? [] : pinBoard(board, sample);
  const world = [...worldOf(d, board), ...pinned];
  const ctx: Ctx = { board, d, mode: "technique", concluding: false, supposed: [] };
  const solver = new Z3.Solver();
  const rules = world.filter((w) => w !== true).map((w) => asZ3(w));
  for (const w of rules) solver.add(w);
  const settle = settler(solver, rules, deadline);
  // The first `split` binders concrete, one query each; the rest one
  // disjunction of every binding's premise without its conclusion, built as
  // its query runs, so that one group is held at a time.
  const all: { env: Env; g: Bx }[] = [];
  bindings(t.binders.slice(0, split), 0, new Map(), true, ctx, (env, g) => {
    stop();
    all.push({ env, g });
  });
  const { shard, progress } = run;
  const heads =
    shard === undefined ? all : all.filter((_, i) => i % shard.of === shard.index);
  let queries = 0;
  for (const [done, head] of heads.entries()) {
    const key = t.binders
      .slice(0, split)
      .map((b) => show(head.env.get(b.name) ?? null))
      .join(" ");
    if (done % 50 === 0) progress?.(done, heads.length, key);
    const bad = unsoundBindings(t, split, head, ctx, stop);
    if (bad === false) continue;
    queries++;
    // Split deeper, a run makes thousands of queries, and what the solver
    // keeps between pushes grew Mines' `count` past z3's 2 GB heap on a 4×4
    // board (2026-11-01); a reset solver starts each from the rules alone.
    if (split > 1) {
      solver.reset();
      for (const w of rules) solver.add(w);
    }
    solver.push();
    solver.add(asZ3(bad));
    const { r, blastedSettled } = await settle(bad);
    const model =
      r === "sat" && !blastedSettled
        ? unsoundModel(run.model === true, solver, board, `${t.id} at ${key}`)
        : undefined;
    solver.pop();
    if (r === "unknown") stop();
    if (r !== "unsat")
      return {
        technique: t.id,
        order,
        verdict: r === "sat" ? "unsound" : "unknown",
        queries,
        seconds: (performance.now() - t0) / 1000,
        at: key,
        model,
      };
  }
  return {
    technique: t.id,
    order,
    verdict: "sound",
    queries,
    seconds: (performance.now() - t0) / 1000,
  };
}

/** A counterexample: the answer on each cell or edge, which of them the
 * marks know, each clue dealt (where it sits and its value) and the sizes. */
function modelLines(
  solver: InstanceType<typeof Z3.Solver>,
  board: Board,
  what: string,
): string[] {
  const model = solver.model();
  const ev = (x: Nx | Bx): string =>
    typeof x === "number" || typeof x === "boolean"
      ? String(x)
      : String(model.eval(x, true));
  // A board clue sits nowhere, so what it says is only in its fields: a
  // number, one per cell, or a list of the length it was dealt.
  const field = (f: ClueField): string => {
    if (isListV(f))
      return `[${f.items
        .slice(0, Math.max(Number(ev(f.len)), 0))
        .map(ev)
        .join(" ")}]`;
    return Array.isArray(f)
      ? `[${(f as readonly Nx[]).map(ev).join(" ")}]`
      : ev(f as Nx);
  };
  const rows = [
    `model of ${what}`,
    `answer ${board.ans.map(ev).join(" ")}`,
    `known  ${board.known.map((k) => (ev(k) === "true" ? "K" : ".")).join(" ")}`,
    ...[...board.clues].map(
      ([kind, cs]) =>
        `clue ${kind}: ${cs
          .filter((c) => ev(c.present) === "true")
          .map((c) =>
            c.fields === undefined
              ? `${c.at}:${c.v.k === "num" ? ev(c.v.v) : c.v.k}`
              : `{${[...c.fields]
                  .map(([name, f]) => `${name}=${field(f)}`)
                  .join(", ")}}`,
          )
          .join(" ")}`,
    ),
    ...[...board.sizes].map(([n, v]) => `size ${n} = ${ev(v)}`),
    ...(board.cellMark === null
      ? []
      : [
          `${board.cellMark.name}   ${board.cellMark.names
            .map((row) => row.findIndex((g) => ev(g) === "true"))
            .map((i) => (i < 0 ? "." : String(i)))
            .join(" ")}`,
        ]),
  ];
  return rows;
}

function show(v: V | null): string {
  if (v === null) return "?";
  if (v.k === "num") return typeof v.v === "number" ? String(v.v) : "?";
  if (v.k === "elem") return v.alts.length === 1 ? `${v.sort} ${v.alts[0][0]}` : "?";
  return v.k;
}

/** A library's techniques as a description's: placed on a Latin square of
 * the library's own, whose only rule is that no value repeats in a line, or
 * with `repeat`, that its last value appears twice in each and the others
 * once. */
export function libraryDescription(
  lib: LibraryJson,
  repeat = false,
): {
  d: Description;
  techniques: Technique[];
} {
  const json = treesOf<DescriptionJson>({
    game: lib.library,
    produces: lib.library,
    sizes: { order: { min: 3, max: 16 } },
    space: { grid: { w: "order", h: "order" }, edges: true, units: ["rows", "cols"] },
    answer: {
      value: repeat
        ? {
            sort: "cell",
            domain: "range(1, order - 1)",
            repeat: { value: "order - 1", times: "2" },
          }
        : { sort: "cell", domain: "range(1, order)" },
    },
    shape: ["latin(value, lines)"],
    freedom: { kind: "fill" },
    tiers: ["any"],
  });
  const d = loadDescription(json);
  const techniques = Object.entries(lib.techniques).map(
    ([id, stated]): Technique => ({
      ...techniqueOf(id, stated),
      ...UNPLACED,
    }),
  );
  return { d, techniques };
}

/** `t` with its conclusion or a binder's set replaced, for a planted defect. */
export function planted(
  t: Technique,
  patch: { conclude?: string; for?: string },
): Technique {
  return {
    ...t,
    id: `${t.id} (planted)`,
    binders: patch.for === undefined ? t.binders : parseBinders(patch.for),
    conclude: patch.conclude === undefined ? t.conclude : parse(patch.conclude),
  };
}
