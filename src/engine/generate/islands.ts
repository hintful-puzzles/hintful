/**
 * Islands grown out from one another over a square grid, joined by straight
 * lines that cross nothing, as upstream bridges.c's `new_game_desc` grows
 * them: from an island picked at random, one way picked at random, a new
 * island is placed as far as it can go or some way short of that, or, where
 * loops are allowed, a line joins the island already there.
 */

import { type RandomState, randomUpto } from "../random/index.ts";

export interface IslandsSpec {
  /** The share of the squares that are islands, as a percentage: at least
   * three islands, and fewer than the share where the grid runs out of room. */
  readonly share: number;
  /** The chance, as a percentage, that a new island goes as far as it can,
   * and, with `loops`, that a line joins an island already there. */
  readonly expansion: number;
  /** The most lines one join carries. */
  readonly most: number;
  readonly loops: boolean;
}

/** A join of `n` lines between the islands on squares `a` and `b`. */
export interface IslandJoin {
  readonly a: number;
  readonly b: number;
  readonly n: number;
}

export interface GrownIslands {
  /** The islands' squares, in reading order. */
  readonly islands: readonly number[];
  readonly joins: readonly IslandJoin[];
}

/** The growth steps in a row that place no island before it stops. */
const MAX_BAD_STEPS = 50;

/** The grid as it is grown: its islands, and the squares a line crosses. */
interface Ground {
  readonly w: number;
  readonly h: number;
  readonly island: Uint8Array;
  readonly lined: Uint8Array;
}

const inGrid = ({ w, h }: Ground, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < w && y < h;

/** Where a line from the island at `(fx, fy)` toward `(dx, dy)` ends: an
 * island already there, or a square for a new one; `null` where neither can
 * be. */
function lineEnd(
  ground: Ground,
  spec: IslandsSpec,
  rs: RandomState,
  [fx, fy]: readonly [number, number],
  [dx, dy]: readonly [number, number],
): { cell: number; fresh: boolean } | null {
  const { w, island, lined } = ground;
  const isIsland = (x: number, y: number) =>
    inGrid(ground, x, y) && island[y * w + x] === 1;
  let x = fx + dx;
  let y = fy + dy;
  if (lined[y * w + x]) return null;
  // How far a new island may go, and the island the way runs into.
  let far = 0;
  let met: number | null = null;
  for (let k = 1; ; k++, x += dx, y += dy) {
    if (!inGrid(ground, x, y) || lined[y * w + x]) {
      far = k - 1;
      break;
    }
    if (island[y * w + x]) {
      met = y * w + x;
      far = k - 2;
      break;
    }
  }
  if (spec.loops && met !== null && randomUpto(rs, 100) < spec.expansion)
    return { cell: met, fresh: false };
  // A line crosses a square at least.
  if (far < 2) return null;
  const k = randomUpto(rs, 100) < spec.expansion ? far : 2 + randomUpto(rs, far - 1);
  const nx = fx + k * dx;
  const ny = fy + k * dy;
  if (isIsland(nx + dy, ny + dx) || isIsland(nx - dy, ny - dx)) return null;
  return { cell: ny * w + nx, fresh: true };
}

/** A grid of islands for `spec`, or `null` where the growth ends with one
 * island alone or an edge of the grid with none. */
export function growIslands(
  w: number,
  h: number,
  spec: IslandsSpec,
  rs: RandomState,
): GrownIslands | null {
  const target = Math.max(Math.floor((spec.share * w * h) / 100), 3);
  const island = new Uint8Array(w * h);
  const lined = new Uint8Array(w * h);
  const placed: number[] = [];
  const joins: IslandJoin[] = [];
  const ground: Ground = { w, h, island, lined };
  const put = (c: number) => {
    island[c] = 1;
    placed.push(c);
  };
  put(randomUpto(rs, h) * w + randomUpto(rs, w));

  let bad = 0;
  while (placed.length < target && bad <= MAX_BAD_STEPS) {
    const from = placed[randomUpto(rs, placed.length)];
    const fx = from % w;
    const fy = Math.floor(from / w);
    const ways = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ].filter(([dx, dy]) => inGrid(ground, fx + dx, fy + dy));
    const [dx, dy] = ways[randomUpto(rs, ways.length)];
    const to = lineEnd(ground, spec, rs, [fx, fy], [dx, dy]);
    if (to === null) {
      bad++;
      continue;
    }
    const n = 1 + randomUpto(rs, spec.most);
    const step = dy * w + dx;
    for (let c = from + step; c !== to.cell; c += step) lined[c] = 1;
    if (to.fresh) {
      put(to.cell);
      bad = 0;
    }
    joins.push(
      from < to.cell ? { a: from, b: to.cell, n } : { a: to.cell, b: from, n },
    );
  }

  const edged = [
    placed.some((c) => c < w),
    placed.some((c) => c >= (h - 1) * w),
    placed.some((c) => c % w === 0),
    placed.some((c) => c % w === w - 1),
  ];
  if (placed.length < 2 || !edged.every(Boolean)) return null;
  return { islands: placed.sort((a, b) => a - b), joins };
}
