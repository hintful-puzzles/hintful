/**
 * An answer on the edges that is one loop (`deal.sample`'s `loop`), grown by
 * `generate/loopgen.ts` round the faces: on a grid of squares, those where
 * four cells meet; on a tiling, the grid's own. With `toward`, the growth on
 * squares leans to loops holding more of the sites it counts, as upstream
 * pearl.c `pearl_loopgen_bias` leans to the loop's black pearls.
 */

import {
  type Grid,
  type GridEdge,
  type GridFace,
  gridNewSquare,
} from "../../board/grid/index.ts";
import {
  FACE_BLACK,
  FACE_WHITE,
  generateLoop,
  type LoopgenBias,
} from "../../generate/loopgen.ts";
import type { RandomState } from "../../random/index.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { LoopSample } from "../sample.ts";

/** How many sites the answer `g` holds at cell `at` (a compiled module's
 * `loopSites`). */
export type LoopSites = (g: Int16Array, sp: GridSpace, at: number) => number;

/** A cache of site counts holds 2 to this many patterns. */
const SLOT_BITS = 16;

/** The sites of a cell by its pattern, which neither side nor loop changes,
 * so a deal's later loops find what its earlier ones counted: a slot a key,
 * whose next key evicts it, and an eviction only counts again. As a `Map` it
 * was a third of the sampling (2026-12-14). */
interface SiteCache {
  keys: Int32Array;
  counts: Int32Array;
}

const caches = new WeakMap<LoopSites, WeakMap<GridSpace, SiteCache>>();

function cacheOf(sites: LoopSites, sp: GridSpace): SiteCache {
  let bySpace = caches.get(sites);
  if (bySpace === undefined) {
    bySpace = new WeakMap();
    caches.set(sites, bySpace);
  }
  let cache = bySpace.get(sp);
  if (cache === undefined) {
    cache = {
      keys: new Int32Array(1 << SLOT_BITS),
      counts: new Int32Array(1 << SLOT_BITS),
    };
    bySpace.set(sp, cache);
  }
  return cache;
}

/** The grid as the bias reads it. The generator asks for a score at every
 * face it considers, so it is read once into flat arrays: per edge its board
 * edge and its two faces (-1 outside them); per board edge the cells that read
 * it, each with the bit it is in that cell's pattern, from `readStart` on. */
function flatGrid(sp: GridSpace) {
  const g = gridNewSquare(sp.w - 1, sp.h - 1);
  const cellOf = (d: { x: number; y: number }) =>
    (d.y / g.tileSize) * sp.w + d.x / g.tileSize;
  const spaceEdge = Int32Array.from(g.edges, (e) =>
    sp.edgeOf(cellOf(e.dot1), cellOf(e.dot2)),
  );
  const face1 = Int32Array.from(g.edges, (e) => e.face1?.index ?? -1);
  const face2 = Int32Array.from(g.edges, (e) => e.face2?.index ?? -1);
  const faceEdges = g.faces.map((f) => f.edges.flatMap((e) => (e ? [e.index] : [])));
  const everyEdge = [...g.edges.keys()];
  const readers: number[][] = sp.edges.map(() => []);
  for (const cell of sp.cells) {
    const read = new Set([cell, ...sp.adj4[cell]].flatMap((c) => sp.adj4Edges[c]));
    let bit = 1;
    for (const e of read) {
      readers[e].push(cell, bit);
      bit <<= 1;
    }
  }
  const readStart = new Int32Array(sp.edges.length + 1);
  for (const [e, list] of readers.entries())
    readStart[e + 1] = readStart[e] + list.length;
  const readList = Int32Array.from(readers.flat());
  return { spaceEdge, face1, face2, faceEdges, everyEdge, readStart, readList };
}

/** One side of the growing loop: the edges it would draw, and the sites they
 * make. */
interface BiasSide {
  readonly color: number;
  readonly values: Int16Array;
}

function newSide(color: number, sp: GridSpace, rest: number) {
  return {
    color,
    values: new Int16Array(sp.edges.length).fill(rest),
    pattern: new Int32Array(sp.cells.length),
    count: new Int32Array(sp.cells.length),
  };
}

/** What a turn of one face changes: its edges, and each cell that reads one of
 * them, once, with the bits that turn in its pattern. `turnEdges` brings a
 * side's edges of `edgesOf` to `board` with `face` colored `color`, and returns
 * the count turned, listed in `turned`, and of the cells that read them,
 * listed in `cells` with their bits in `flips`. */
function edgeTurner(
  sample: LoopSample,
  sp: GridSpace,
  grid: ReturnType<typeof flatGrid>,
) {
  const { value } = sample.loop;
  const { rest } = sample;
  const { face1, face2, spaceEdge, readStart, readList } = grid;
  const turned = new Int32Array(sp.edges.length);
  const flips = new Int32Array(sp.cells.length);
  const cells = new Int32Array(sp.cells.length);
  const turnEdges = (
    side: BiasSide,
    board: Int8Array,
    face: number,
    color: number,
    edgesOf: readonly number[],
  ): { turns: number; n: number } => {
    const { values } = side;
    let turns = 0;
    let n = 0;
    for (const i of edgesOf) {
      const f1 = face1[i];
      const f2 = face2[i];
      const c1 = f1 < 0 ? FACE_BLACK : f1 === face ? color : board[f1];
      const c2 = f2 < 0 ? FACE_BLACK : f2 === face ? color : board[f2];
      const v = (c1 === side.color) !== (c2 === side.color) ? value : rest;
      const edge = spaceEdge[i];
      if (values[edge] === v) continue;
      values[edge] = v;
      turned[turns++] = edge;
      for (let k = readStart[edge]; k < readStart[edge + 1]; k += 2) {
        const cell = readList[k];
        if (flips[cell] === 0) cells[n++] = cell;
        flips[cell] |= readList[k + 1];
      }
    }
    return { turns, n };
  };
  return { turnEdges, turned, flips, cells };
}

/** The sites round cell `c` of a side whose lines read `values`, counted once
 * for each way `pattern` they lie round it. */
function siteCounter(sites: LoopSites, sp: GridSpace) {
  const { keys, counts } = cacheOf(sites, sp);
  return (values: Int16Array, c: number, pattern: number): number => {
    // A pattern has 16 bits: the four edges of a square and three more of
    // each square beside it. One added, so that no key is an empty slot's 0.
    const key = c * 0x10000 + pattern + 1;
    const slot = Math.imul(key, 0x9e3779b1) >>> (32 - SLOT_BITS);
    if (keys[slot] !== key) {
      keys[slot] = key;
      counts[slot] = sites(values, sp, c);
    }
    return counts[slot];
  };
}

/** A turner of one side, which brings it up to `board` with `face` colored
 * `color`, over `edgesOf`, and returns the change in its score; `keep` holds
 * the side to it, and without it the side is left as it was. */
function sideTurner(
  sample: LoopSample,
  sp: GridSpace,
  sites: LoopSites,
  grid: ReturnType<typeof flatGrid>,
) {
  const { value } = sample.loop;
  const { rest } = sample;
  const { turnEdges, turned, flips, cells } = edgeTurner(sample, sp, grid);
  const sitesAt = siteCounter(sites, sp);
  return (
    side: ReturnType<typeof newSide>,
    board: Int8Array,
    face: number,
    color: number,
    edgesOf: readonly number[],
    keep: boolean,
  ): number => {
    const { values, pattern, count } = side;
    const { turns, n } = turnEdges(side, board, face, color, edgesOf);
    let change = 0;
    for (let k = 0; k < n; k++) {
      const c = cells[k];
      // Every edge that turned is a different bit, and binary: `|` gathered
      // what `^` now turns.
      const now = pattern[c] ^ flips[c];
      flips[c] = 0;
      const at = sitesAt(values, c, now);
      change += at - count[c];
      if (keep) {
        pattern[c] = now;
        count[c] = at;
      }
    }
    if (!keep)
      for (let k = 0; k < turns; k++) {
        const e = turned[k];
        values[e] = values[e] === value ? rest : value;
      }
    return change;
  };
}

/**
 * The loop generator's bias: the sites on the boundary of the white faces and
 * on that of the black ones, both of which the growth may end as.
 *
 * **A cell's sites are counted once for each way the lines round it lie.**
 * The generator asks of every candidate face, over and over, so it meets the
 * same neighborhoods many times, and asking the clues of each was most of a
 * deal's time. A site may therefore read its cell's edges and those of the
 * cells beside it, and nothing farther: one that did would be scored from an
 * earlier look, which steers the loop worse and deals no wrong clue.
 */
export function loopBias(
  sample: LoopSample,
  sp: GridSpace,
  sites: LoopSites,
): LoopgenBias {
  const grid = flatGrid(sp);
  const { faceEdges, everyEdge } = grid;
  const sides = [FACE_WHITE, FACE_BLACK].map((color) =>
    newSide(color, sp, sample.rest),
  );
  const turn = sideTurner(sample, sp, sites, grid);
  let score = 0;
  let read = false;

  return {
    colored(board, face) {
      for (const side of sides)
        score += turn(
          side,
          board,
          face,
          board[face],
          read ? faceEdges[face] : everyEdge,
          true,
        );
      read = true;
    },
    score(board, face, color) {
      let would = score;
      for (const side of sides) {
        // A side the face neither leaves nor joins reads the same lines.
        if ((board[face] === side.color) !== (color === side.color))
          would += turn(side, board, face, color, faceEdges[face], false);
      }
      return would;
    },
  };
}

/** A loop grown at random round some faces of `g`, as the edges it is drawn
 * on: those between a face inside it and one outside, the exterior outside. */
function grownLoop(
  g: Grid,
  rs: RandomState,
  bias?: LoopgenBias,
): (e: GridEdge) => boolean {
  const board = new Int8Array(g.numFaces);
  generateLoop(g, board, rs, bias);
  const color = (f: GridFace | null) => (f === null ? FACE_BLACK : board[f.index]);
  return (e) => color(e.face1) !== color(e.face2);
}

/** The answer on a grid of squares: `sample.loop.value` on each edge of a
 * loop grown at random through the cells, `sample.rest` on every other. */
export function sampleLoop(
  sample: LoopSample,
  sp: GridSpace,
  rs: RandomState,
  sites?: LoopSites,
): Int16Array {
  if (sp.w < 2 || sp.h < 2 || sp.cells.length !== sp.w * sp.h)
    throw new Error("deal sample loop: a grid of at least 2 by 2, with no holes");
  const g = gridNewSquare(sp.w - 1, sp.h - 1);
  const bias =
    sample.loop.toward === undefined || sites === undefined
      ? undefined
      : loopBias(sample, sp, sites);
  const on = grownLoop(g, rs, bias);
  const values = new Int16Array(sp.edges.length);
  const cellOf = (d: { x: number; y: number }) =>
    (d.y / g.tileSize) * sp.w + d.x / g.tileSize;
  for (const e of g.edges)
    values[sp.edgeOf(cellOf(e.dot1), cellOf(e.dot2))] = on(e)
      ? sample.loop.value
      : sample.rest;
  return values;
}

/** The answer on a tiling, whose space numbers its edges as the grid does:
 * the loop grown round the grid's own faces. */
export function sampleTiledLoop(
  sample: LoopSample,
  g: Grid,
  rs: RandomState,
): Int16Array {
  const on = grownLoop(g, rs);
  return Int16Array.from(g.edges, (e) => (on(e) ? sample.loop.value : sample.rest));
}
