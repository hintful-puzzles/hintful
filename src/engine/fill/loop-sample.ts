/**
 * An answer on the edges of a square grid that is one loop through the cells
 * (`deal.sample`'s `loop`), grown by `generate/loopgen.ts` round the faces
 * where four cells meet. With `toward`, the growth leans to loops holding
 * more of the sites it counts, as upstream pearl.c `pearl_loopgen_bias`
 * leans to the loop's black pearls.
 */

import { gridNewSquare } from "../board/grid/index.ts";
import { FACE_BLACK, FACE_WHITE, generateLoop } from "../generate/loopgen.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { LoopSample } from "./sample.ts";

/** How many sites the answer `g` holds at cell `at` (a compiled module's
 * `loopSites`). */
export type LoopSites = (g: Int16Array, sp: GridSpace, at: number) => number;

/**
 * The loop generator's bias: the sites on the boundary of the white faces and
 * on that of the black ones, both of which the growth may end as. The first
 * call reads the whole board; a later one only the cells near the edges the
 * one face it names has turned, which the generator's contract (only that
 * face changed since the last call) allows. A site may read two squares from
 * its cell; one reading farther is scored stale, which steers the loop worse
 * and deals no wrong clue.
 */
export function loopBias(
  sample: LoopSample,
  sp: GridSpace,
  sites: LoopSites,
): (board: Int8Array, face: number) => number {
  const { value } = sample.loop;
  const { rest } = sample;
  const g = gridNewSquare(sp.w - 1, sp.h - 1);
  const cellOf = (d: { x: number; y: number }) =>
    (d.y / g.tileSize) * sp.w + d.x / g.tileSize;
  // The generator asks for a score at every face it considers, so the grid is
  // read once into flat arrays: per edge its board edge, its two faces (-1
  // outside them), and the cells a turned edge may change a site of, those
  // within a step of either of its ends.
  const spaceEdge = Int32Array.from(g.edges, (e) =>
    sp.edgeOf(cellOf(e.dot1), cellOf(e.dot2)),
  );
  const face1 = Int32Array.from(g.edges, (e) => e.face1?.index ?? -1);
  const face2 = Int32Array.from(g.edges, (e) => e.face2?.index ?? -1);
  const faceEdges = g.faces.map((f) => f.edges.flatMap((e) => (e ? [e.index] : [])));
  const everyEdge = [...g.edges.keys()];
  const near = g.edges.map((e) => {
    const out = new Set<number>();
    for (const c of [cellOf(e.dot1), cellOf(e.dot2)]) {
      out.add(c);
      for (const n of sp.adj4[c]) out.add(n);
    }
    return Int32Array.from(out);
  });
  const sides = [FACE_WHITE, FACE_BLACK].map((color) => ({
    color,
    values: new Int16Array(sp.edges.length).fill(rest),
    count: new Int32Array(sp.cells.length),
  }));
  // The cells to count again, each once.
  const stale = new Int32Array(sp.cells.length);
  const isStale = new Uint8Array(sp.cells.length);
  let stales = 0;
  let score = 0;
  let read = false;
  return (board, face) => {
    for (const { color, values, count } of sides) {
      for (const i of read ? faceEdges[face] : everyEdge) {
        const f1 = face1[i];
        const f2 = face2[i];
        const in1 = (f1 < 0 ? FACE_BLACK : board[f1]) === color;
        const in2 = (f2 < 0 ? FACE_BLACK : board[f2]) === color;
        const v = in1 !== in2 ? value : rest;
        if (values[spaceEdge[i]] === v) continue;
        values[spaceEdge[i]] = v;
        for (const c of near[i])
          if (isStale[c] === 0) {
            isStale[c] = 1;
            stale[stales++] = c;
          }
      }
      for (let k = 0; k < stales; k++) {
        const c = stale[k];
        isStale[c] = 0;
        const n = sites(values, sp, c);
        score += n - count[c];
        count[c] = n;
      }
      stales = 0;
    }
    read = true;
    return score;
  };
}

/** The answer: `sample.loop.value` on each edge of a loop grown at random,
 * `sample.rest` on every other. */
export function sampleLoop(
  sample: LoopSample,
  sp: GridSpace,
  rs: RandomState,
  sites?: LoopSites,
): Int16Array {
  if (sp.w < 2 || sp.h < 2 || sp.cells.length !== sp.w * sp.h)
    throw new Error("deal sample loop: a grid of at least 2 by 2, with no holes");
  const g = gridNewSquare(sp.w - 1, sp.h - 1);
  const board = new Int8Array(g.numFaces);
  const bias =
    sample.loop.toward === undefined || sites === undefined
      ? undefined
      : loopBias(sample, sp, sites);
  generateLoop(g, board, rs, bias);
  const color = (f: { index: number } | null) =>
    f === null ? FACE_BLACK : board[f.index];
  const values = new Int16Array(sp.edges.length);
  const cellOf = (d: { x: number; y: number }) =>
    (d.y / g.tileSize) * sp.w + d.x / g.tileSize;
  for (const e of g.edges)
    values[sp.edgeOf(cellOf(e.dot1), cellOf(e.dot2))] =
      color(e.face1) === color(e.face2) ? sample.rest : sample.loop.value;
  return values;
}
