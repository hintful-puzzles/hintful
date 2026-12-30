/**
 * How many points a good line moves to leave no two lines of a board of points
 * crossing. It works back from a drawing with none, putting points where the
 * board has them for as long as the others can make room, since a point that
 * stays is a move saved. On a small board a beam (`solve/beam.ts`) that drops
 * points from the start is now and then a move shorter.
 */

import type { Point } from "../contract/types.ts";
import {
  type BeamSearch,
  beamLength,
  keyOfWords,
  type Reached,
} from "../solve/beam.ts";
import { units } from "./geometry.ts";
import { closestOrientation, solvedLayout } from "./layout.ts";
import type { Untangling } from "./untangle.ts";

/** The spots tried along each side, the boards kept, and the spots kept for
 * each point. */
const SPOTS = 16;
const WIDTH = 8;
const SPOTS_KEPT = 3;
/** How near another point a spot may be, in the board's units. */
const CLEAR = 0.3;
/** The most points a board has for its beam, which was never the shorter on six
 * boards of 15 points, and finished none of 20. */
const MOST_POINTS = 12;

interface Drawn {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly crossings: number;
}

/** Which side of the line through p and q the point r is on. */
const side = (
  px: number,
  py: number,
  qx: number,
  qy: number,
  rx: number,
  ry: number,
): number => (qx - px) * (ry - py) - (qy - py) * (rx - px);

/** How many lines cross those of point `v` with it at (`x`, `y`), counted no
 * further than `most`. A touch is a crossing. */
function crossed(
  lines: Untangling["lines"],
  { x: xs, y: ys }: Pick<Drawn, "x" | "y">,
  v: number,
  x: number,
  y: number,
  most: number,
): number {
  let n = 0;
  for (const l of lines) {
    if (l.a !== v && l.b !== v) continue;
    const u = l.a === v ? l.b : l.a;
    const [ux, uy] = [xs[u], ys[u]];
    for (const { a, b } of lines) {
      if (a === v || b === v || a === u || b === u) continue;
      const [ax, ay, bx, by] = [xs[a], ys[a], xs[b], ys[b]];
      if (side(x, y, ux, uy, ax, ay) * side(x, y, ux, uy, bx, by) > 0) continue;
      if (side(ax, ay, bx, by, x, y) * side(ax, ay, bx, by, ux, uy) > 0) continue;
      if (++n > most) return n;
    }
  }
  return n;
}

/** The distance from (`x`, `y`) to the nearest point but `v`. */
const roomAt = ({ x: xs, y: ys }: Drawn, v: number, x: number, y: number): number =>
  xs.reduce(
    (near, px, u) => (u === v ? near : Math.min(near, Math.hypot(px - x, ys[u] - y))),
    Infinity,
  );

/** The spots tried on a board `w` wide, each off the middle of its cell, so that
 * few are in line with others. */
const spotsOn = (w: number): Point[] =>
  Array.from({ length: SPOTS * SPOTS }, (_, i) => ({
    x: (((i % SPOTS) + 0.53) * w) / SPOTS,
    y: ((Math.floor(i / SPOTS) + 0.47) * w) / SPOTS,
  }));

/** The best of `spots` to drop point `v` on, which has `now` crossings: those
 * that leave the fewest, the roomiest first among equals. */
function bestDrops(
  lines: Untangling["lines"],
  from: Drawn,
  v: number,
  now: number,
  spots: readonly Point[],
): (Point & { readonly after: number })[] {
  const best: (Point & { after: number; room: number })[] = [];
  for (const { x, y } of spots) {
    const most = best.length < SPOTS_KEPT ? now : best[SPOTS_KEPT - 1].after;
    const after = crossed(lines, from, v, x, y, most);
    if (after > most) continue;
    const room = roomAt(from, v, x, y);
    if (room < CLEAR) continue;
    best.push({ x, y, after, room });
    best.sort((a, b) => a.after - b.after || b.room - a.room);
    best.length = Math.min(best.length, SPOTS_KEPT);
  }
  return best;
}

const keyAt = ({ x, y }: Pick<Drawn, "x" | "y">): number =>
  keyOfWords([...x, ...y].map((c) => Math.round(c * 4096)));

function beamOf({ n, w, lines, pts }: Untangling): BeamSearch<Drawn> {
  const at = pts.map(units);
  const start = {
    x: Float64Array.from(at, (p) => p.x),
    y: Float64Array.from(at, (p) => p.y),
  };
  const crossingsOf = (from: Pick<Drawn, "x" | "y">, v: number): number =>
    crossed(lines, from, v, from.x[v], from.y[v], Infinity);
  const spots = spotsOn(w);
  const dropsOf = (from: Drawn, v: number): Reached<Drawn>[] => {
    const now = crossingsOf(from, v);
    if (now === 0) return [];
    return bestDrops(lines, from, v, now, spots).map((to) => {
      const crossings = from.crossings - now + to.after;
      const board = { x: from.x.with(v, to.x), y: from.y.with(v, to.y), crossings };
      return { key: keyAt(board), left: crossings, board: () => board };
    });
  };
  // Each crossing is counted by the two ends of its two lines.
  const crossings = pts.reduce((sum, _, v) => sum + crossingsOf(start, v), 0) / 4;
  return {
    start: { board: { ...start, crossings }, key: keyAt(start) },
    next: (from) => pts.flatMap((_, v) => dropsOf(from, v)),
    width: WIDTH,
    most: n,
  };
}

/** The rounds of drops that may follow a point put back, and the times each
 * point is tried. */
const REPAIRS = 6;
const PASSES = 2;

/** Drops the points that may move, `free`, on spots with fewer crossings until
 * none is left, or `null` where that ends with some. */
function repaired(
  lines: Untangling["lines"],
  from: Pick<Drawn, "x" | "y">,
  free: ReadonlySet<number>,
  spots: readonly Point[],
): Pick<Drawn, "x" | "y"> | null {
  let at = { x: from.x.slice(), y: from.y.slice(), crossings: 0 };
  for (let round = 0; round <= REPAIRS; round++) {
    const crossings = Array.from(at.x, (_, v) =>
      crossed(lines, at, v, at.x[v], at.y[v], Infinity),
    );
    if (crossings.every((n) => n === 0)) return at;
    let best: { v: number; to: Point; saved: number } | null = null;
    for (const v of free) {
      if (crossings[v] === 0) continue;
      const [to] = bestDrops(lines, at, v, crossings[v] - 1, spots);
      const saved = to === undefined ? 0 : crossings[v] - to.after;
      if (to !== undefined && saved > (best?.saved ?? 0)) best = { v, to, saved };
    }
    if (best === null) return null;
    const { v, to } = best;
    at = { x: at.x.with(v, to.x), y: at.y.with(v, to.y), crossings: 0 };
  }
  return null;
}

/** How many points move where as many as can stay: from a drawing with no
 * crossings, each point in turn is put back where the board has it, the points
 * that move anyway are dropped elsewhere to suit, and it stays where that
 * leaves no crossing. */
function stayingLength({ n, w, lines, pts }: Untangling, aux?: string): number | null {
  const places = solvedLayout(n, w, lines, aux);
  if (places === null) return null;
  const [was, solved] = [pts.map(units), closestOrientation(places, pts, w).map(units)];
  const spots = spotsOn(w);
  let at: Pick<Drawn, "x" | "y"> = {
    x: Float64Array.from(solved, (p) => p.x),
    y: Float64Array.from(solved, (p) => p.y),
  };
  const free = new Set(pts.keys());
  const far = (v: number): number =>
    Math.hypot(was[v].x - solved[v].x, was[v].y - solved[v].y);
  for (let pass = 0; pass < PASSES; pass++)
    for (const v of [...free].sort((a, b) => far(a) - far(b) || a - b)) {
      free.delete(v);
      const back = { x: at.x.with(v, was[v].x), y: at.y.with(v, was[v].y) };
      const without = repaired(lines, back, free, spots);
      if (without === null) free.add(v);
      else at = without;
    }
  return free.size;
}

/** The moves of the shortest line found, or `null` where the lines have no
 * drawing without crossings. */
export function dropsLength(board: Untangling, aux?: string): number | null {
  const staying = stayingLength(board, aux);
  const dropping = board.n > MOST_POINTS ? null : beamLength(beamOf(board));
  if (staying === null || dropping === null) return staying ?? dropping;
  return Math.min(staying, dropping);
}
