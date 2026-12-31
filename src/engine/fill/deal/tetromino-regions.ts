/**
 * Tetrominoes laid on a rectangle, all joined, no two of one shape side by
 * side and no two by two covered, and a region grown round each: a board
 * whose regions are its only clue, for `mend-division.ts` to mend.
 *
 * The pieces first and then the regions, each cell given where it leaves the
 * fewest ways to lay a piece, is sen-ltd/lits' order (MIT).
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { need } from "../../contract/need.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import {
  type GridSpace,
  tetrominoCells,
  tetrominoesIn,
  tetrominoShape,
} from "../../solve/describe-runtime.ts";

/** Pieces laid, and the region of each. */
export interface TetrominoRegions {
  /** The place of each piece, by its region's number. */
  readonly pieces: readonly number[];
  /** Each cell's region, -1 where it has none yet. */
  readonly region: Int32Array;
}

/** No piece laid, and no cell given. */
export const nothingLaid = (sp: GridSpace): TetrominoRegions => ({
  pieces: [],
  region: new Int32Array(sp.cells.length).fill(-1),
});

/** The layings the densest is taken of: denser pieces leave smaller regions,
 * and a region's room for other answers grows with its size. */
const LAYINGS = 20;

/** Every place on the board that covers no two by two. */
const placesOf = (sp: GridSpace): number[] =>
  tetrominoesIn(sp, sp.cells).filter(
    (p) => !closesSquare(sp, tetrominoCells(sp, p), () => false),
  );

/** Whether `cells`, with those `held`, cover a two by two. */
const closesSquare = (
  sp: GridSpace,
  cells: readonly number[],
  held: (c: number) => boolean,
): boolean =>
  cells.some((c) =>
    sp.cellCorners[c].some((k) =>
      sp.cornerCells[k].every((d) => cells.includes(d) || held(d)),
    ),
  );

/** Whether the cells `on` are one group. */
function joined(sp: GridSpace, on: ReadonlySet<number>): boolean {
  const [first] = on;
  const reached = new Set([first]);
  for (const c of reached) for (const d of sp.adj4[c]) if (on.has(d)) reached.add(d);
  return reached.size === on.size;
}

/** Pieces laid beside `kept`'s until no more fit, each touching one before
 * it, on the cells with no region. */
function layOnce(
  sp: GridSpace,
  places: readonly number[],
  kept: TetrominoRegions,
  rs: RandomState,
): number[] {
  const pieces: number[] = [];
  const owner = new Int32Array(sp.cells.length).fill(-1);
  const held = (c: number) => owner[c] !== -1;
  const lay = (p: number) => {
    for (const c of tetrominoCells(sp, p)) owner[c] = pieces.length;
    pieces.push(p);
  };
  for (const p of kept.pieces) lay(p);
  const beside = (p: number, is: (c: number) => boolean) =>
    tetrominoCells(sp, p).some((c) => sp.adj4[c].some(is));
  const fits = (p: number) => {
    const cells = tetrominoCells(sp, p);
    const shape = tetrominoShape(sp, p);
    return (
      cells.every((c) => !held(c) && kept.region[c] === -1) &&
      !beside(p, (c) => held(c) && tetrominoShape(sp, pieces[owner[c]]) === shape) &&
      !closesSquare(sp, cells, held)
    );
  };
  // What does not fit now never will.
  let open = places.filter(fits);
  while (open.length > 0) {
    shuffle(open, rs);
    const touching = open.filter((p) => pieces.length === 0 || beside(p, held));
    if (touching.length === 0) break;
    // A shape first: the straight ones fit in the fewest places, and taken
    // from all alike are seldom laid.
    const shapes = [...new Set(touching.map((p) => tetrominoShape(sp, p)))];
    const shape = shapes[randomUpto(rs, shapes.length)];
    lay(
      need(
        touching.find((p) => tetrominoShape(sp, p) === shape),
        "a place of the shape drawn",
      ),
    );
    open = open.filter(fits);
  }
  return pieces;
}

/** The densest of {@link LAYINGS} layings beside the pieces and regions of
 * `kept`, each piece's own cells its region's; `null` where none joins them
 * all. */
export function layTetrominoes(
  sp: GridSpace,
  kept: TetrominoRegions,
  rs: RandomState,
): TetrominoRegions | null {
  const places = placesOf(sp);
  let best: readonly number[] = [];
  for (let i = 0; i < LAYINGS; i++) {
    const pieces = layOnce(sp, places, kept, rs);
    if (
      pieces.length > best.length &&
      joined(sp, new Set(pieces.flatMap((p) => tetrominoCells(sp, p))))
    )
      best = pieces;
  }
  if (best.length === 0) return drawRejected("tetrominoes: no laying joins them all");
  const region = kept.region.slice();
  best.forEach((p, r) => {
    for (const c of tetrominoCells(sp, p)) region[c] = r;
  });
  return { pieces: best, region };
}

/** A cell with no region, and one beside it that it may be given. */
type Way = readonly [cell: number, to: number];

/** The ways to give a cell of `region` that has none a region beside it that
 * add the fewest places to lay a piece, a small region sooner than a large
 * one. `over` is the places over each cell, and `size` each region's cells. */
function leastWays(
  sp: GridSpace,
  region: Int32Array,
  over: readonly (readonly number[])[],
  size: readonly number[],
): Way[] {
  let least = Number.POSITIVE_INFINITY;
  let ways: Way[] = [];
  const near = (c: number) =>
    [...new Set(sp.adj4[c].map((d) => region[d]))].filter((r) => r !== -1);
  for (const c of sp.cells.filter((x) => region[x] === -1))
    for (const r of near(c)) {
      const within = (p: number) =>
        tetrominoCells(sp, p).every((d) => d === c || region[d] === r);
      const cost = 4 * over[c].filter(within).length + size[r];
      if (cost < least) ways = [];
      if (cost <= least) ways.push([c, r]);
      least = Math.min(least, cost);
    }
  return ways;
}

/** Gives every cell of `region` that has none a region beside it, the one of
 * {@link leastWays} each time. */
export function growTetrominoRegions(
  sp: GridSpace,
  region: Int32Array,
  rs: RandomState,
): void {
  const over = sp.cells.map((): number[] => []);
  for (const p of placesOf(sp)) for (const c of tetrominoCells(sp, p)) over[c].push(p);
  const size: number[] = [];
  for (const r of region) if (r !== -1) size[r] = (size[r] ?? 0) + 1;
  while (region.includes(-1)) {
    const ways = leastWays(sp, region, over, size);
    const [cell, to] = ways[randomUpto(rs, ways.length)];
    region[cell] = to;
    size[to]++;
  }
}
