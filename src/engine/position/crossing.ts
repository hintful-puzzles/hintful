/** What crosses the squares of a board on its way: the squares it is on, how
 * long it takes, where it is over each, and the run a drag aims. */

import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";
import { drawRectOutline } from "../render/draw.ts";
import { connect, type Outline } from "../render/path-arrow.ts";

/** Seconds a piece takes to cross one square, before the root of the
 * distance: a long slide is faster per square than a short one. */
const SQUARE_TIME = 0.1;

/** How long a piece takes across `squares`. */
export const crossingTime = (squares: number): number =>
  Math.sqrt(squares) * SQUARE_TIME;

/** The squares a piece is on from one square to another, in order, both
 * ends included. */
export type Path = readonly number[];

/** The squares along the line from `from` to `to` where it is a ray, else
 * the two ends. */
export function lineOf(w: number, from: number, to: number): Path {
  const dx = (to % w) - (from % w);
  const dy = Math.floor(to / w) - Math.floor(from / w);
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return [from, to];
  return Array.from(
    { length: n + 1 },
    (_, k) => from + k * (Math.sign(dy) * w + Math.sign(dx)),
  );
}

/** Where `p`, a traveling token or the piece it pushes, is from square
 * (`x`, `y`) in pixels, while it overlaps that square; `null` when it does
 * not. */
export function overlapOn(
  p: Point | null,
  x: number,
  y: number,
  ts: number,
): Point | null {
  if (p === null) return null;
  return Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1
    ? { x: Math.round((p.x - x) * ts), y: Math.round((p.y - y) * ts) }
    : null;
}

/** An overlap's part of a tile's key, 0 for none. */
export function overlapKey(p: Point | null, ts: number): number {
  return p === null ? 0 : ((p.x + ts) << 12) | (p.y + ts) | (1 << 24);
}

/** A run a drag aims, as each square it crosses draws it: the arrow from the
 * piece dragged to the middle of the square it ends on, and whether this is
 * that square, which shows an outline where the piece will be. */
export interface DrawnRun {
  readonly from: Outline;
  readonly to: Point;
  readonly ends: boolean;
}

/** The pixels `r` out from `(cx, cy)` on every side, as a box. */
function squareRound(cx: number, cy: number, r: number): Rect {
  return { x: cx - r, y: cy - r, w: 2 * r + 1, h: 2 * r + 1 };
}

/** What one square shows of `run`, in `color`. */
export function drawRun(
  dr: GameDrawing,
  ts: number,
  { from, to, ends }: DrawnRun,
  color: number,
): void {
  // Three nested squares, a line that reads, where the piece will stand:
  // a run of one square has an arrow too short to see under a finger.
  const landing = (k: number) => squareRound(to.x, to.y, Math.floor((ts * 2) / 7) + k);
  connect(dr, ts, from, { rect: landing(2) }, color);
  if (ends) for (let k = 0; k < 3; k++) drawRectOutline(dr, landing(k), color);
}
