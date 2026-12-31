/**
 * Lines laid across the pegs of a rectangle, some over others, read as a graph
 * (a description's `space: { tiling: lines }`): the lines are its cells, each
 * two that share a peg are joined by an edge, and the pegs are its faces. What
 * the picture fixes of two lines that need share no peg is a relation of its
 * own: which lies over the other, and which side of one the other is on.
 */

import { segmentsCross, turn } from "../../board/plane.ts";
import { type GridSpace, offGrid } from "../../board/space/space.ts";
import type { Point } from "../../contract/types.ts";
import { throughWhere } from "./lines.ts";

/** The lines of a board, each by the pegs at its ends, the lesser first, and
 * the lines that cross over it. A peg is `y * w + x` on a board `w` wide. A
 * type and not an interface, which a clue at the board's fields would refuse. */
export type LaidLines = {
  readonly n: number;
  readonly a: readonly number[];
  readonly b: readonly number[];
  readonly above: readonly (readonly number[])[];
};

/** The peg `i` of a board `w` pegs wide. */
export const pegPoint = (w: number, i: number): Point => ({
  x: i % w,
  y: Math.floor(i / w),
});

/** Whether lines `i` and `j` cross between their ends. */
export function linesCross(w: number, l: LaidLines, i: number, j: number): boolean {
  const [p, q, r, s] = [l.a[i], l.b[i], l.a[j], l.b[j]].map((k) => pegPoint(w, k));
  return segmentsCross(p, q, r, s);
}

/** Which side of line `i` all of line `j` lies on: 1 its right as it is drawn
 * from its first peg to its second, -1 its left, 0 where it is on both or
 * runs along it. */
function sideOf(w: number, l: LaidLines, i: number, j: number): number {
  const [p, q, r, s] = [l.a[i], l.b[i], l.a[j], l.b[j]].map((k) => pegPoint(w, k));
  const [u, v] = [Math.sign(turn(p, q, r)), Math.sign(turn(p, q, s))];
  return u * v < 0 ? 0 : Math.sign(u + v);
}

const spaces = new WeakMap<LaidLines, GridSpace>();

/** Each two of the lines `faceCells` lists at a peg, joined by an edge: in the
 * order of the pegs, and at a peg in the order of the lines. */
function pairsAt(n: number, faceCells: readonly (readonly number[])[]) {
  const ends: number[] = [];
  const edgeFaces: number[][] = [];
  const cellEdges = Array.from({ length: n }, (): number[] => []);
  const edgeAdj = Array.from({ length: n }, (): number[] => []);
  const between = new Int32Array(n * n).fill(-1);
  const faceEdges = faceCells.map((lines, p) => {
    const first = edgeFaces.length;
    for (const [k, c] of lines.entries())
      for (const d of lines.slice(k + 1)) {
        const e = edgeFaces.length;
        ends.push(c, d);
        edgeFaces.push([p]);
        for (const [x, y] of [
          [c, d],
          [d, c],
        ]) {
          cellEdges[x].push(e);
          edgeAdj[x].push(y);
          between[x * n + y] = e;
        }
      }
    return Array.from({ length: edgeFaces.length - first }, (_, k) => first + k);
  });
  return {
    edgeEnds: Int32Array.from(ends),
    edgeFaces,
    cellEdges,
    edgeAdj,
    between,
    faceEdges,
  };
}

/** The space of the lines `l` on a board `w` by `h` pegs, kept for the life of
 * `l`. It has none of a tiling's angles. */
export function laidSpace(l: LaidLines, w: number, h: number): GridSpace {
  const known = spaces.get(l);
  if (known !== undefined) return known;
  const { n } = l;
  const grid = offGrid(n);
  const { cells } = grid;
  const faces = Array.from({ length: w * h }, (_, p) => p);
  const faceCells = faces.map((p) => cells.filter((c) => l.a[c] === p || l.b[c] === p));
  const { between, ...pairs } = pairsAt(n, faceCells);
  const side = (way: number) =>
    cells.map((c) => cells.filter((d) => d !== c && sideOf(w, l, c, d) === way));
  const sp: GridSpace = {
    ...grid,
    ...pairs,
    edges: pairs.edgeFaces.map((_, e) => e),
    crossing: new Int32Array(pairs.edgeFaces.length).fill(-1),
    edgeOf: (c, d) => (c < 0 || d < 0 ? -1 : between[c * n + d]),
    faces,
    faceCells,
    faceAngles: [],
    faceWayOut: [],
    angles: [],
    angleEdges: [],
    angleCell: new Int32Array(0),
    cellAngles: [],
    above: l.above,
    leftOf: side(-1),
    rightOf: side(1),
  };
  spaces.set(l, sp);
  return sp;
}

/**
 * `upward(c, E)`: every line that lies over `c` or over a line `E` joins to
 * it, those `E` joins to each of them, every line over one of those, and so
 * on up; in the lines' order. `c` is among them exactly where the lines
 * joined by `E` go round in a circle through it, each on top of the next.
 */
export function upward(
  sp: GridSpace,
  c: number,
  E: readonly number[],
): readonly number[] {
  const joined = new Uint8Array(sp.edges.length);
  for (const e of E) joined[e] = 1;
  return upwardWhere(sp, c, (e) => joined[e] === 1);
}

/** {@link upward} over the edges `crosses` holds of, asked only of the edges
 * the walk meets. */
export function upwardWhere(
  sp: GridSpace,
  c: number,
  crosses: (e: number) => boolean,
): readonly number[] {
  if (c < 0) return [];
  const met = new Uint8Array(sp.cells.length);
  const up: number[] = [];
  const lift = (x: number): void => {
    for (const d of sp.above[x]) {
      if (met[d]) continue;
      for (const y of throughWhere(sp, d, crosses)) {
        met[y] = 1;
        up.push(y);
      }
    }
  };
  for (const x of throughWhere(sp, c, crosses)) lift(x);
  // `up` grows as it is read.
  for (const x of up) lift(x);
  return up.sort((x, y) => x - y);
}
