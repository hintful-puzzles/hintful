/**
 * A dealt board as the checker reads one: the clues, partitions, sizes and
 * marks the compiled code is handed, as constants in the checker's `Board`, so
 * that its reading of a formula on that board is a truth and not a query.
 *
 * The one thing left unknown is the answer where no value is placed: a
 * conclusion is a claim about the answer, and is compared as one.
 */
import {
  type ClueKind,
  cellMarkOf,
  type Description,
  relationMarkOf,
} from "../../src/describe/description.ts";
import { parse } from "../../src/describe/expr.ts";
import type { Clues, FieldClue } from "../../src/engine/fill/board.ts";
import type { ListClues } from "../../src/engine/solve/describe-runtime/clues.ts";
import type {
  ClueList,
  GridSpace,
  Partition,
  Squares,
} from "../../src/engine/solve/describe-runtime.ts";
import {
  type Board,
  type Bx,
  type ClueSym,
  type Ctx,
  checkedEdgeMark,
  evaluate,
  type Nx,
  type V,
} from "./describe-check.ts";
import type { I } from "./pzl.ts";

/** The marks of a position, as the compiled code reads them. */
export interface Position {
  grid: ArrayLike<number>;
  /** Whether cell `c` may still hold `d`. */
  has(c: number, d: number): boolean;
  /** How many cells, or edges where the answer is on them, hold a value. */
  held: number;
  edgeCands: Int32Array;
  marked: Int32Array;
  pairOf(e: number, f: number): number;
}

/** A board's clues, as the compiled module's `Dealt` holds them, and the
 * space they are on. */
export interface DealtBoard {
  readonly d: Description;
  readonly sp: GridSpace;
  readonly clues: Clues;
  /** The largest value the answer's domain holds on this board. */
  readonly top: number;
}

/** A constant stands where the checker's types hold an unknown: every read of
 * the answer and the marks goes through helpers that take either. */
const constant = (x: number | boolean): I => x as unknown as I;

/** The sizes the board's params give beyond the grid's. */
function sizesOf({ d, clues }: DealtBoard): Map<string, Nx> {
  const sizes = new Map<string, Nx>();
  for (const name of Object.keys(d.json.sizes)) {
    const v = clues[name];
    if (typeof v === "number") sizes.set(name, v);
  }
  return sizes;
}

/** The partitions the board is dealt, every part of each present. */
function regionsOf({ d, clues }: DealtBoard): Board["regions"] {
  const regions = new Map(
    Object.entries(d.json.space.regions ?? {})
      .filter(([name]) => !d.json.space.units.includes(name))
      .map(([name]) => {
        const cells = (clues[name] as Partition).cells.map((c) => [...c]);
        return [name, { parts: cells, present: cells.map(() => constant(true)) }];
      }),
  );
  return regions as unknown as Board["regions"];
}

function relationsOf({ d, sp, clues }: DealtBoard): Board["relations"] {
  return new Map(
    Object.entries(d.json.space.relations ?? {}).map(([name, from]) => {
      const of = d.json.space.parts?.of;
      if (from !== "sides" || of === undefined)
        throw new Error(`relation ${name}: only a partition's sides are read`);
      const { sides } = clues[of] as Squares;
      return [name, sp.cells.map((a) => sp.cells.map((b) => sides[a].includes(b)))];
    }),
  );
}

/** The mark on the edges, the angles or the cells' own values. */
function edgeMarkOn({ d, sp }: DealtBoard, marks: Position | null): Board["edgeMark"] {
  const mark = checkedEdgeMark(d);
  if (mark === null) return null;
  // What the mark sits on, as the checker counts its places.
  const marked =
    mark.sort === "angle"
      ? sp.angles.length
      : mark.sort === "cell"
        ? sp.cells.length
        : sp.edgeEnds.length / 2;
  return {
    name: mark.name,
    sort: mark.sort,
    of: parse(mark.of),
    notation: parse(mark.values),
    cand: Array.from({ length: marked }, (_, e) =>
      Array.from(
        { length: 32 },
        (_, n): Bx => ((marks?.edgeCands[e] ?? 0) >> n) % 2 !== 0,
      ),
    ),
    meaning: Array.from({ length: marked }, () => null),
  };
}

/** The pairs of edges known alike or opposite (`pairOf`'s mask of the values
 * 1 and 2). */
function pairsOn({ d, sp }: DealtBoard, marks: Position | null): Board["relation"] {
  const name = relationMarkOf(d.json);
  if (name === null) return null;
  const edges = sp.edgeEnds.length / 2;
  const pairs = (want: number, itself: boolean): Bx[][] =>
    Array.from({ length: edges }, (_, e) =>
      Array.from({ length: edges }, (_, f) =>
        e === f ? itself : marks !== null && marks.pairOf(e, f) === 1 << want,
      ),
    );
  return { name, alike: pairs(1, true), opposite: pairs(2, false) };
}

/**
 * The checker's board on `dealt`, its answer `answer(c)`: a number, or an
 * unknown. The marks are `marks`', or none where the board is read only as an
 * answer.
 */
export function concreteBoard(
  dealt: DealtBoard,
  held: number,
  answer: (c: number) => Nx,
  marks: Position | null,
): Board {
  const { d, sp, top } = dealt;
  const places = Array.from({ length: held }, (_, c) => c);
  const board: Board = {
    sp,
    order: sp.w,
    top,
    // Every fill is listed, so that it folds to a truth.
    listedFills: 1 << 16,
    ans: places.map((c) => answer(c) as I),
    known: places.map((c) => constant(marks !== null && marks.grid[c] !== 0) as never),
    cand: places.map((c) =>
      Array.from(
        { length: top + 1 },
        (_, n): Bx => n > 0 && marks !== null && marks.has(c, n),
      ),
    ),
    clues: new Map(),
    regions: regionsOf(dealt),
    relations: relationsOf(dealt),
    regionCells: 0,
    clueDomain: [],
    sizes: sizesOf(dealt),
    edgeMark: edgeMarkOn(dealt, marks),
    cellMark: null,
    relation: pairsOn(dealt, marks),
  };
  dealClues(d, board, dealt.clues);
  if (marks !== null) nameClues(d, board, marks);
  return board;
}

/** A clue at the board's records, each with its fields. */
function records(c: ClueKind, dealt: FieldClue): ClueSym[] {
  return Array.from({ length: dealt.n }, (_, k) => ({
    at: -1,
    present: true,
    v: num(-1),
    fields: new Map(
      [...c.fields].map(([name, f]) => [
        name,
        field((dealt[name] as readonly unknown[])[k], f),
      ]),
    ),
  }));
}

/** Each clue the board is dealt, of each kind, present and in the list's
 * order, which is the index both readings name a clue by. */
function dealClues(d: Description, board: Board, dealt: Clues): void {
  const ctx: Ctx = { board, d, mode: "rule", concluding: false, supposed: [] };
  for (const [kind, c] of d.clueKinds) {
    const list = dealt[kind];
    if (list === undefined) throw new Error(`the board deals no ${kind}`);
    if (c.value === null) {
      board.clues.set(kind, records(c, list as FieldClue));
      continue;
    }
    const { at } = list as ClueList;
    // Whether the kind's values are elements, as the checker deals them.
    const here = new Map([["at", { k: "elem", sort: c.at, alts: [[0, true]] } as V]]);
    const elements =
      at.length > 0 && !c.list && evaluate(c.value, here, ctx).k === "eset";
    const value = (k: number): V => {
      if (c.list) {
        const items = Array.from((list as ListClues).lists[k]);
        return { k: "list", len: items.length, items };
      }
      const v = (list as ClueList).v[k];
      return elements ? { k: "elem", sort: "cell", alts: [[v, true]] } : num(v);
    };
    board.clues.set(
      kind,
      Array.from(at, (e, k) => ({ at: e, present: true, v: value(k) })),
    );
  }
}

/** The mark naming a clue, as the marks hold it, once the clues are dealt. */
function nameClues(d: Description, board: Board, marks: Position): void {
  const names = cellMarkOf(d.json);
  if (names === null) return;
  const count = (board.clues.get(names.kind) ?? []).length;
  board.cellMark = {
    name: names.name,
    kind: names.kind,
    means: parse(names.means),
    names: board.sp.cells.map((c) =>
      Array.from({ length: count }, (_, i): Bx => marks.marked[c] === i),
    ),
    meaning: new Map(),
  };
}

const num = (v: number): V => ({ k: "num", v });

/** A record's field as the checker holds one: a list, a number, or a number
 * an element. */
function field(x: unknown, of: { list?: boolean; at: unknown }) {
  if (of.list) {
    const items = Array.from(x as ArrayLike<number>);
    return { k: "list", len: items.length, items } as const;
  }
  return of.at === null ? (x as number) : Array.from(x as ArrayLike<number>);
}
