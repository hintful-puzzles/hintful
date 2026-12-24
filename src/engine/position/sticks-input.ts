/**
 * Where a press on a board of sticks lands: on the topmost stick in the pile
 * within reach of the pointer, a reach wide enough for a finger on a thin
 * stick. A target is a stick's place, as `{ x: place, y: 0 }`, so a tap's
 * verbs and the marks between pieces read it as the cell of a list board.
 * The cursor steps by an arrow to the nearest stick that way.
 */

import type { TargetGeometry } from "../contract/target-verbs.ts";
import type { Point } from "../contract/types.ts";
import { stepToNearest } from "../input/nearest-step.ts";
import type { GridCursor } from "../input/pointer.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import {
  pointAlong,
  STICKS_SIDE,
  type Stick,
  stickDistance2,
  sticksOf,
} from "./sticks.ts";
import { type SticksDraw, shownAt, sticksLayout } from "./sticks-draw.ts";

/** The sticks of `s`, and which are still in the pile. */
function pileOf(
  draw: SticksDraw["sticks"],
  s: PositionState<Layers, unknown>,
): { readonly sticks: readonly Stick[]; readonly on: ArrayLike<number> } {
  return { sticks: sticksOf(s.position, draw.ends), on: s.position[draw.present] };
}

/** How near a press must come to a stick to take it, in pixels, at `ts` a
 * tile: past the stick's edge, as far as a fingertip's. */
const reachOf = (width: number, ts: number): number =>
  Math.max(width, Math.round(ts * 0.3));

/** The topmost stick within `reach` of `p`, every length in units, or -1. */
function topmostAt(
  sticks: readonly Stick[],
  on: ArrayLike<number>,
  p: Point,
  reach: number,
): number {
  for (let i = sticks.length - 1; i >= 0; i--)
    if (on[i] !== 0 && stickDistance2(p, sticks[i]) <= reach * reach) return i;
  return -1;
}

/** Where a press lands on stick `i`: clear of every crossing, or else the
 * point along it nearest that which a press within `reach` takes for it, so
 * that a hint's press lands on it. In units. */
function pressPoint(
  sticks: readonly Stick[],
  on: ArrayLike<number>,
  i: number,
  reach: number,
): Point {
  const shown = shownAt(sticks, on, i);
  const far = (p: Point) => (p.x - shown.x) ** 2 + (p.y - shown.y) ** 2;
  const along = Array.from({ length: 19 }, (_, k) =>
    pointAlong(sticks[i], (k + 1) / 20),
  ).sort((p, q) => far(p) - far(q));
  return [shown, ...along].find((p) => topmostAt(sticks, on, p, reach) === i) ?? shown;
}

/** Where the cursor shows on each stick present, clear of every crossing: two
 * sticks that cross at their middles share a middle, which no arrow could step
 * between. */
const shownPoints = ({ sticks, on }: ReturnType<typeof pileOf>): (Point | null)[] =>
  sticks.map((_, i) => (on[i] === 0 ? null : shownAt(sticks, on, i)));

/** The layout of `draw` on `s`'s board at tile size `ts`, the reach of a
 * press in units, and the units of a pixel. */
function scaled(
  draw: SticksDraw["sticks"],
  s: PositionState<Layers, unknown>,
  ts: number,
) {
  const layout = sticksLayout(draw, s.board.w * s.board.h, ts);
  const perPixel = STICKS_SIDE / layout.area.w;
  return { layout, perPixel, reach: reachOf(layout.width, ts) * perPixel };
}

/** The pixel a press on stick `i` lands at: where the most of it shows. */
export function stickPoint(
  draw: SticksDraw["sticks"],
  s: PositionState<Layers, unknown>,
  tileSize: number,
  i: number,
): Point {
  const { layout, reach } = scaled(draw, s, tileSize);
  const { sticks, on } = pileOf(draw, s);
  const { x, y } = layout.pixel(pressPoint(sticks, on, i, reach));
  return { x: Math.round(x), y: Math.round(y) };
}

/** Where the taps of a board of sticks land. */
export function sticksGeometry<
  P extends Layers,
  B,
  Ds extends { readonly tileSize: number },
>(
  { sticks: draw }: SticksDraw,
  noun: string,
): TargetGeometry<PositionState<P, B>, { cursor: GridCursor }, Ds, Point> {
  return {
    noun,
    pointerTarget(s, ds, p) {
      const { layout, perPixel, reach } = scaled(draw, s, ds.tileSize);
      const { sticks, on } = pileOf(draw, s);
      const at = {
        x: (p.x - layout.area.x) * perPixel,
        y: (p.y - layout.area.y) * perPixel,
      };
      const i = topmostAt(sticks, on, at, reach);
      return i < 0 ? null : { x: i, y: 0 };
    },
    pointAt: (s, ds, { x: i }) => stickPoint(draw, s, ds.tileSize, i),
    cursorTarget(s, { cursor }) {
      const on = s.position[draw.present];
      return cursor.x >= 0 && cursor.x < on.length && on[cursor.x] !== 0
        ? { x: cursor.x, y: 0 }
        : null;
    },
    parkCursor({ cursor }, { x }) {
      cursor.x = x;
      cursor.y = 0;
    },
    moveCursor: (s, { cursor }, button) =>
      stepToNearest(shownPoints(pileOf(draw, s)), cursor, button),
  };
}
