/**
 * Where a press on a board of sticks lands: on the topmost stick in the pile
 * within reach of the pointer, a reach wide enough for a finger on a thin
 * stick. A target is a stick's place, as `{ x: place, y: 0 }`, so a tap's
 * verbs and the marks between pieces read it as the cell of a list board.
 * The cursor steps by an arrow to the nearest stick that way, and by Tab and
 * Shift+Tab through the sticks in turn.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { TargetGeometry } from "../contract/target-verbs.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  type GridCursor,
  MOD_SHFT,
  stripModifiers,
} from "../input/pointer.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { STICKS_SIDE, type Stick, stickDistance2, sticksOf } from "./sticks.ts";
import { type SticksDraw, shownAt, sticksLayout } from "./sticks-draw.ts";

/** Tab, which steps the cursor through the sticks. */
const TAB = 9;

/** Each arrow's step along the two axes, `y` growing downward. */
const DELTA: Readonly<Record<number, readonly [number, number]>> = {
  [CURSOR_UP]: [0, -1],
  [CURSOR_DOWN]: [0, 1],
  [CURSOR_LEFT]: [-1, 0],
  [CURSOR_RIGHT]: [1, 0],
};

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

/** The stick nearest stick `from` within an eighth of a turn either side of
 * the arrow's way, or -1. Each is where the cursor shows on it, clear of
 * every crossing: two sticks that cross at their middles share a middle,
 * which no arrow could step between. */
function nearestToward(
  sticks: readonly Stick[],
  on: ArrayLike<number>,
  from: number,
  button: number,
): number {
  const [ux, uy] = DELTA[button];
  const here = shownAt(sticks, on, from);
  let best = -1;
  let bestd = 0;
  for (const i of sticks.keys()) {
    if (i === from || on[i] === 0) continue;
    const { x, y } = shownAt(sticks, on, i);
    const dx = x - here.x;
    const dy = y - here.y;
    const ahead = ux === 0 ? uy * dy >= Math.abs(dx) : ux * dx >= Math.abs(dy);
    if (!ahead || (dx === 0 && dy === 0)) continue;
    const d = dx * dx + dy * dy;
    if (best === -1 || d < bestd) {
      best = i;
      bestd = d;
    }
  }
  return best;
}

/** The first stick still in the pile from `from`, `step` at a time round
 * them, or -1 where none is. */
function nextOn(on: ArrayLike<number>, from: number, step: number): number {
  const n = on.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + k * step) % n) + n) % n;
    if (on[i] !== 0) return i;
  }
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
  const { a, b } = sticks[i];
  const far = (p: Point) => (p.x - shown.x) ** 2 + (p.y - shown.y) ** 2;
  const along = Array.from({ length: 19 }, (_, k) => (k + 1) / 20)
    .map((t) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }))
    .sort((p, q) => far(p) - far(q));
  return [shown, ...along].find((p) => topmostAt(sticks, on, p, reach) === i) ?? shown;
}

/** An arrow moves the cursor to the nearest stick that way, a shown cursor
 * staying where none is. A hidden one is shown, where it was if that stick is
 * still there. `true` where anything changed. */
function stepCursor(
  { sticks, on }: ReturnType<typeof pileOf>,
  cursor: GridCursor,
  button: number,
): boolean {
  const shown = cursor.visible;
  cursor.visible = true;
  const from = on[cursor.x] !== 0 ? cursor.x : nextOn(on, cursor.x, 1);
  if (from < 0) return !shown;
  const to = DELTA[button] === undefined ? -1 : nearestToward(sticks, on, from, button);
  const next = to < 0 ? from : to;
  const moved = next !== cursor.x;
  cursor.x = next;
  cursor.y = 0;
  return moved || !shown;
}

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
>({
  sticks: draw,
}: SticksDraw): TargetGeometry<PositionState<P, B>, { cursor: GridCursor }, Ds, Point> {
  return {
    noun: "stick",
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
    moveCursor: (s, { cursor }, button) => stepCursor(pileOf(draw, s), cursor, button),
  };
}

/** Tab or Shift+Tab on a board of sticks: the cursor shown, on the next stick
 * in the pile's order or the one before. `null` for any other key. */
export function tabThroughSticks(
  { sticks: draw }: SticksDraw,
  s: PositionState<Layers, unknown>,
  ui: PositionUi,
  button: number,
): UiUpdate | null {
  if (stripModifiers(button) !== TAB || ui.cursor === undefined) return null;
  const on = s.position[draw.present];
  const { cursor } = ui;
  const step = button & MOD_SHFT ? -1 : 1;
  const next = cursor.visible
    ? nextOn(on, cursor.x, step)
    : on[cursor.x] !== 0
      ? cursor.x
      : nextOn(on, cursor.x, step);
  cursor.visible = true;
  if (next >= 0) {
    cursor.x = next;
    cursor.y = 0;
  }
  return UI_UPDATE;
}
