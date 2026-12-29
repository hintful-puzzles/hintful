/**
 * Where a board of lamps (`play.lamps`) is drawn and pressed: a column to a
 * switch and a row to a lamp, its bulb at the row's end, and the switches on a
 * plate beneath. A wire is where its lamp's row meets its switch's column, so
 * none crosses another.
 */

import type { Point, Rect, Size } from "../../contract/types.ts";
import { switchOf, UP, type Wire, wayOf } from "./lamps.ts";

/** In tiles: a row, the column of bulbs, the plate and the space round it. */
const ROW = 0.95;
const BULBS = 1.25;
const PLATE = 2.4;
const MARGIN = 0.15;
/** Between the rows and the plate, where the lines between tied switches run. */
const GAP = 0.4;

export interface LampsLayout {
  readonly size: Size;
  readonly plate: Rect;
  /** Switch `x`: its middle, and the box a press on either side falls in. */
  switchAt(x: number): Point;
  side(s: Wire): Rect;
  /** Where lamp `i`'s bulb is, or `null` where the lamp is not shown. */
  bulb(i: number): Rect | null;
  /** The top of a switch's column, and where the rows end. */
  readonly top: number;
  readonly rowsEnd: number;
}

/** The rows a board of `switches` switches has room for, and the most lamps a deal
 * has. */
export const rowsFor = (switches: number): number => Math.ceil(1.4 * switches);

/** The layout of `switches` switches and the lamps `shown`, by number from the
 * top. More than there is room for are drawn closer. */
export function lampsLayout(
  switches: number,
  shown: readonly number[],
  ts: number,
): LampsLayout {
  const px = (n: number) => Math.round((n + MARGIN) * ts);
  const rows = rowsFor(switches);
  const pitch = Math.min(ROW, (rows * ROW) / Math.max(1, shown.length));
  const under = rows * ROW + GAP;
  const place = new Map(shown.map((i, k) => [i, k]));
  const rowY = (k: number) => px((k + 0.5) * pitch);
  const half = Math.round(Math.min(0.5, pitch / 2) * ts);
  return {
    size: { w: px(switches + BULBS + MARGIN), h: px(under + PLATE + MARGIN) },
    plate: { x: px(0), y: px(under), w: px(switches) - px(0), h: px(PLATE) - px(0) },
    switchAt: (x) => ({ x: px(x + 0.5), y: px(under + PLATE / 2) }),
    side: (s) => ({
      x: px(switchOf(s)),
      y: px(under + (wayOf(s) === UP ? 0 : PLATE / 2)),
      w: px(1) - px(0),
      h: px(PLATE / 2) - px(0),
    }),
    bulb(i) {
      const k = place.get(i);
      if (k === undefined) return null;
      const x = px(switches + BULBS / 2 + 0.05);
      return { x: x - half, y: rowY(k) - half, w: 2 * half, h: 2 * half };
    },
    top: px(0),
    rowsEnd: px(rows * ROW),
  };
}

/** The whole row of the lamp whose bulb is in `box`. */
export const rowOf = (on: LampsLayout, box: Rect): Rect => ({
  ...box,
  x: on.plate.x,
  w: box.x + box.w - on.plate.x,
});

export const middle = (r: Rect): Point => ({
  x: Math.round(r.x + r.w / 2),
  y: Math.round(r.y + r.h / 2),
});

export const within = (r: Rect, p: Point): boolean =>
  p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
