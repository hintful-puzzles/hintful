/**
 * A rope's line as it lies: at each bend a loop, as tight as a rope bends and
 * no tighter, and where two such lines cross. The rules and the drawing both
 * read it, so a hook the rules hold is one the board shows.
 */

import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { type Crossing, type HookedBoard, lineOf } from "./board.ts";
import { crossedAt } from "./geometry.ts";

/** A peg's radius, in holes. */
export const PEG_RADIUS = 0.22;

/** An empty hole's radius, in holes. */
export const HOLE_RADIUS = 1 / 6;

/** Half a rope's width with its edge. */
export const ROPE_HALF = 0.06;

/** How tight a rope bends: the radius of the loop it makes round a bend. A
 * rope drawn to a point there crossed the one it is hooked on twice in one
 * spot. */
const LOOP = 0.15;

/** A drawn rope: its points, and for each stretch from one to the next, the
 * segment of the rope's line it is of. */
export interface DrawnRope {
  readonly at: readonly Point[];
  readonly of: readonly number[];
}

/** Each rope as drawn, `null` for one off the board. */
export const drawnRopes = (board: HookedBoard): (DrawnRope | null)[] =>
  board.ropes.map((r, a) => (r === null ? null : rounded(lineOf(board, a))));

/** Where the line from `p` touches the circle of radius `r` round `c`, on its
 * side `side`: 1 where the circle lies left of the way there. */
function touches(p: Point, c: Point, r: number, side: 1 | -1): Point {
  const [dx, dy] = [c.x - p.x, c.y - p.y];
  const d2 = dx ** 2 + dy ** 2;
  const along = Math.sqrt(Math.max(0, d2 - r ** 2));
  const [cos, sin] = [along / Math.sqrt(d2), (-side * r) / Math.sqrt(d2)];
  const k = along / Math.sqrt(d2);
  return { x: p.x + (dx * cos - dy * sin) * k, y: p.y + (dx * sin + dy * cos) * k };
}

/** The loop a rope makes at the bend `v` on its way from `p` to `q`, through
 * the bend itself. */
function loopAt(p: Point, v: Point, q: Point): Point[] {
  const way = (o: Point) => {
    const n = Math.hypot(o.x - v.x, o.y - v.y);
    return { x: (o.x - v.x) / n, y: (o.y - v.y) / n, n };
  };
  const [a, b] = [way(p), way(q)];
  const n = Math.hypot(a.x + b.x, a.y + b.y);
  if (n < 1e-3) return [v];
  const r = Math.min(LOOP, a.n / 3, b.n / 3);
  const c = { x: v.x + ((a.x + b.x) / n) * r, y: v.y + ((a.y + b.y) / n) * r };
  // The circle lies on the side the rope turns to.
  const side = a.x * b.y - a.y * b.x > 0 ? -1 : 1;
  const [s, t] = [touches(p, c, r, side), touches(q, c, r, side === 1 ? -1 : 1)];
  const [from, to] = [s, t].map((o) => Math.atan2(o.y - c.y, o.x - c.x));
  const full = 2 * Math.PI;
  const turn = side * ((((side * (to - from)) % full) + full) % full);
  const steps = Math.max(2, Math.ceil(Math.abs(turn) / 0.25));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = from + (turn * i) / steps;
    return { x: c.x + r * Math.cos(at), y: c.y + r * Math.sin(at) };
  });
}

/** `line` with a loop at each bend. */
export function rounded(line: readonly Point[]): DrawnRope {
  const at: Point[] = [line[0]];
  const of: number[] = [];
  for (let i = 1; i + 1 < line.length; i++) {
    const loop = loopAt(line[i - 1], line[i], line[i + 1]);
    loop.forEach((p, k) => {
      at.push(p);
      of.push(k <= loop.length / 2 ? i - 1 : i);
    });
  }
  at.push(line[line.length - 1]);
  of.push(line.length - 2);
  return { at, of };
}

/** Where two drawn lines cross, each as its place along both: the stretch and
 * how far along it, as one number. */
export function meetings(s: readonly Point[], t: readonly Point[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < s.length; i++)
    for (let j = 0; j + 1 < t.length; j++) {
      const u = crossedAt(s[i], s[i + 1], t[j], t[j + 1]);
      if (u === null) continue;
      out.push([
        i + u,
        j +
          need(crossedAt(t[j], t[j + 1], s[i], s[i + 1]), "where two stretches cross"),
      ]);
    }
  return out;
}

/** Whether rope `a` lies over rope `b`, not a lower one, where segments `i` of
 * the one and `j` of the other cross as drawn: as the board says there, or
 * where rounding took the crossing round a bend, at the nearest. */
export function overAt(
  crossings: readonly Crossing[],
  a: number,
  i: number,
  b: number,
  j: number,
): boolean {
  let best: Crossing | null = null;
  let least = Infinity;
  for (const c of crossings) {
    if (c.a !== a || c.b !== b) continue;
    const off = Math.abs(c.i - i) + Math.abs(c.j - j);
    if (off < least) [best, least] = [c, off];
  }
  return best?.over ?? true;
}
