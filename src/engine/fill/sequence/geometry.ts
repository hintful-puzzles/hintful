/**
 * Where the squares of a board numbered along one path sit, and the shapes
 * drawn on them: square or hexagonal tiles, their cut corners, a rim's
 * arrows, a number's disc, and the corners a line's open end shows its
 * offers in (`draw.ts` draws with them).
 */

import type { DrawTextOptions, Point, Rect, Size } from "../../contract/types.ts";
import { glyphFont } from "../../render/draw.ts";
import { ringContentBox, textBox } from "../../render/ring.ts";
import type { OutlineOn } from "../../solve/describe-runtime/outline.ts";
import { hexShift } from "../../solve/describe-runtime.ts";
import { PAST_END } from "./sequence.ts";

// --- geometry ----------------------------------------------------------

export const hexRadius = (ts: number): number => ts / Math.sqrt(3);
const hexPitch = (ts: number): number => (ts * Math.sqrt(3)) / 2;

/** Where the squares of one board's store lie. */
export interface SequenceLayout {
  readonly hex: boolean;
  readonly size: Size;
  center(c: number): Point;
  /** The square under `p`, of those `drawn` keeps, `null` off them all. */
  cellAt(p: Point, drawn: (c: number) => boolean): number | null;
}

/** The layout at tile size `ts` of a store `w` by `h`, its outline `on`
 * (`null`: the whole rectangle) and `off` the squares off it. */
export function layoutOf(
  on: OutlineOn | null,
  off: ReadonlySet<number>,
  w: number,
  h: number,
  ts: number,
): SequenceLayout {
  const hex = on !== null && on.shape !== "square";
  // A rim's arrows sit off the outline, so a rimmed board is its whole store.
  const extent = [...Array(w * h).keys()].filter((c) => on?.rim || !off.has(c));
  const column = (c: number): number =>
    (c % w) * ts + (hex ? hexShift(Math.floor(c / w), h, ts) : 0);
  const left = Math.min(...extent.map(column));
  const right = Math.max(...extent.map(column)) + ts;
  const center = (c: number): Point => ({
    x: column(c) - left + ts / 2,
    y: hex
      ? hexRadius(ts) + Math.floor(c / w) * hexPitch(ts)
      : Math.floor(c / w) * ts + ts / 2,
  });
  const height = hex ? Math.ceil(2 * hexRadius(ts) + (h - 1) * hexPitch(ts)) : h * ts;
  return {
    hex,
    size: { w: right - left + 1, h: height + 1 },
    center,
    cellAt(p, drawn) {
      // The nearest middle: a hexagon is the points nearer its own than any
      // other's, and so is a square.
      let best: number | null = null;
      let least = Number.POSITIVE_INFINITY;
      for (let c = 0; c < w * h; c++) {
        if (!drawn(c)) continue;
        const m = center(c);
        const d = hex
          ? Math.hypot(p.x - m.x, p.y - m.y)
          : Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
        if (d < least) [best, least] = [c, d];
      }
      return least <= (hex ? hexRadius(ts) : ts / 2) ? best : null;
    },
  };
}

/** The six corners of a pointy-top hexagon round `c`. */
export function hexCorners(c: Point, ts: number): Point[] {
  const r = hexRadius(ts);
  const half = ts / 2;
  return [
    { x: c.x, y: c.y - r },
    { x: c.x + half, y: c.y - r / 2 },
    { x: c.x + half, y: c.y + r / 2 },
    { x: c.x, y: c.y + r },
    { x: c.x - half, y: c.y + r / 2 },
    { x: c.x - half, y: c.y - r / 2 },
  ];
}

/** Rects inside a pointy-top hexagon that between them cover most of it, so a
 * hatch drawn on them reaches no neighbor. */
export function hexHatchRects(c: Point, ts: number): Rect[] {
  const r = hexRadius(ts);
  const steps = 4;
  const h = r / 2 / steps;
  const out: Rect[] = [{ x: c.x - ts / 2 + 1, y: c.y - r / 2, w: ts - 2, h: r }];
  for (let j = 0; j < steps; j++) {
    const w = ts * (1 - ((j + 1) * h) / (r / 2)) - 2;
    if (w <= 0) continue;
    out.push({ x: c.x - w / 2, y: c.y - r / 2 - (j + 1) * h, w, h });
    out.push({ x: c.x - w / 2, y: c.y + r / 2 + j * h, w, h });
  }
  return out;
}

/** The corners of the square of side `ts` with top left `p`, clockwise. */
export function squareCorners(p: Point, ts: number): Point[] {
  return [
    p,
    { x: p.x + ts, y: p.y },
    { x: p.x + ts, y: p.y + ts },
    { x: p.x, y: p.y + ts },
  ];
}

/** How much of each corner a square loses where the path may step through
 * it. */
export const cornerCut = (ts: number): number => Math.max(2, Math.round(ts * 0.13));

/** A square with `cut` off each corner, clockwise. */
export function cutSquare(p: Point, ts: number, cut: number): Point[] {
  if (cut === 0) return squareCorners(p, ts);
  const { x, y } = p;
  const far = ts - cut;
  return [
    { x: x + cut, y },
    { x: x + far, y },
    { x: x + ts, y: y + cut },
    { x: x + ts, y: y + far },
    { x: x + far, y: y + ts },
    { x: x + cut, y: y + ts },
    { x, y: y + far },
    { x, y: y + cut },
  ];
}

/** The triangles {@link cutSquare} takes off. */
export function cutCorners(p: Point, ts: number, cut: number): Point[][] {
  return squareCorners(p, ts).map((corner, k) => {
    const sx = k === 0 || k === 3 ? 1 : -1;
    const sy = k < 2 ? 1 : -1;
    return [
      corner,
      { x: corner.x + sx * cut, y: corner.y },
      { x: corner.x, y: corner.y + sy * cut },
    ];
  });
}

const STRAIGHT_ARROW = [0.45, 0, 0.35, 0.45, -0.45, 0.45, -0.45, -0.45, 0.35, -0.45];
const CORNER_ARROW = [-0.45, 0.3, -0.45, -0.45, 0.3, -0.45, 0.45, 0.45];

/** The arrow on rim square `c` of a store `w` by `h`, pointing into the
 * board: along its row, its column or, from a corner, its diagonal. */
export function rimArrow(
  c: number,
  w: number,
  h: number,
  at: Point,
  ts: number,
): Point[] {
  const col = c % w;
  const row = Math.floor(c / w);
  const hdir = col ? -1 : 1;
  const vdir = row ? -1 : 1;
  const sideways = row > 0 && row < h - 1;
  const upright = col > 0 && col < w - 1;
  const shape = sideways || upright ? STRAIGHT_ARROW : CORNER_ARROW;
  const out: Point[] = [];
  for (let k = 0; k < shape.length; k += 2) {
    const [u, v] = [shape[k], shape[k + 1]];
    const [dx, dy] = sideways
      ? [u * hdir, v]
      : upright
        ? [v, u * vdir]
        : [u * hdir, v * vdir];
    out.push({ x: at.x + dx * ts + 1, y: at.y + dy * ts + 1 });
  }
  return out;
}

/** The radius of the disc a number on the path sits on: what it leaves to the
 * next number's disc is the engine's whole arrow (`drawPathArrow`). */
export const numberDisc = (ts: number): number => Math.round(ts * 0.3);

/** How far out from a square's middle its hint marks sit, and the room a ring
 * has in a hexagon, as shares of the tile. */
export const HINT_MARK_SCALE = 0.84;
const HEX_RING_ROOM = 0.9;

export const centeredSquare = (c: Point, size: number): Rect => ({
  x: c.x - size / 2,
  y: c.y - size / 2,
  w: size,
  h: size,
});

// --- the corners of a path end ------------------------------------------

/** The box a hint's ring on the square centered at `center` goes round, the
 * room it may grow into, and its thickness. */
export function ringFrame(center: Point, ts: number, hex: boolean) {
  return {
    box: centeredSquare(center, ts * HINT_MARK_SCALE),
    room: centeredSquare(center, hex ? ts * HEX_RING_ROOM : ts - 2),
    thickness: Math.max(2, Math.round(ts / 14)),
  };
}

/** The two numbers a line's open end can take, in the corners of the box a
 * ring on its square goes round: what comes before it up-left, and after it
 * down-right. */
export function offerTexts(
  center: Point,
  ts: number,
  hex: boolean,
  offer: { readonly prev: number; readonly next: number } | null,
): { origin: Point; options: DrawTextOptions; text: string }[] {
  if (offer === null) return [];
  const { box, room, thickness } = ringFrame(center, ts, hex);
  const area = ringContentBox(box, thickness, room);
  // A third of the tile, or as large as the longer number fits across the
  // area with the two of them one above the other.
  const unit = textBox(
    { x: 0, y: 0 },
    glyphFont(1),
    String(Math.max(offer.prev, offer.next)),
  );
  const options = glyphFont(
    Math.floor(Math.min(ts / 3, area.w / unit.w, area.h / (2 * unit.h))),
  );
  const at = (n: number, end: 0 | 1) => {
    const text = String(n);
    const ink = textBox({ x: 0, y: 0 }, options, text);
    // Where the origin goes for the ink's corner to sit on the area's.
    return {
      origin: {
        x: area.x + end * area.w - ink.x - end * ink.w,
        y: area.y + end * area.h - ink.y - end * ink.h,
      },
      options,
      text,
    };
  };
  return [
    ...(offer.prev === PAST_END ? [] : [at(offer.prev, 0)]),
    ...(offer.next === PAST_END ? [] : [at(offer.next, 1)]),
  ];
}
