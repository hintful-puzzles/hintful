/**
 * The notes of a board on a tiling, drawn (`tiling-notes.ts`): a corner's as
 * a band across its angle, filled where the loop needs a line there and
 * outlined where it has room for one at most (both, for exactly one), and a
 * pair's as a connector between the middles of its edges with `=` or `≠`
 * beside it.
 */

import { clamp } from "../board/clamp.ts";
import type { Grid } from "../board/grid/index.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { DrawTextOptions, Point, Rect } from "../contract/types.ts";
import {
  MARK_EDGE_PX,
  type RingClear,
  ringFits,
  ringReach,
  textBox,
} from "../render/ring.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { dotRadius, lineThickness, tilingPoint } from "./tiling-geometry.ts";
import {
  ALIKE,
  AT_LEAST_ONE,
  AT_MOST_ONE,
  cornerArc,
  EXACTLY_ONE,
  pairEnds,
} from "./tiling-notes.ts";

/** A grid and its space, drawn at a tile size. */
export interface Drawn {
  readonly g: Grid;
  readonly sp: GridSpace;
  readonly ts: number;
}

/** The radius of the ring under a dot a step names, which a corner note's
 * band starts clear of. */
export const dotRingRadius = (ts: number): number =>
  clamp(2 * dotRadius(ts) + 4, 5, 10);

const connectorThickness = (ts: number): number =>
  Math.max(2, Math.round(lineThickness(ts) * 0.6));

function edgeMidpoint({ g, ts }: Drawn, e: number): Point {
  const { dot1, dot2 } = g.edges[e];
  return tilingPoint(g, ts, (dot1.x + dot2.x) / 2, (dot1.y + dot2.y) / 2);
}

/** The band of the corner note on `angle`, and its arc at a radius from its
 * dot. It starts clear of the dot and stops short of the edges' middles, so
 * the bands at an edge's two ends never meet, and short of where a pair
 * between the corner's own edges crosses it. */
function cornerBand(
  at: Drawn,
  angle: number,
  radii?: { readonly inner: number; readonly outer: number },
): {
  band: Point[];
  arcAt: (radius: number) => Point[];
  outer: number;
  stroke: number;
} {
  const { g, sp, ts } = at;
  const { dot, from, sweep } = cornerArc(g, sp, angle);
  const p = tilingPoint(g, ts, dot.x, dot.y);
  const length = Math.min(
    ...dot.edges.map((e) => {
      const far = e.dot1 === dot ? e.dot2 : e.dot1;
      const q = tilingPoint(g, ts, far.x, far.y);
      return Math.hypot(q.x - p.x, q.y - p.y);
    }),
  );
  const inner = radii?.inner ?? Math.min(dotRingRadius(ts) + 1, 0.25 * length);
  const outer =
    radii?.outer ??
    Math.min(Math.max(inner + 8, 0.3 * Math.min(length, ts)), 0.45 * length);
  const arcAt = (radius: number): Point[] =>
    Array.from({ length: 7 }, (_, k) => {
      const a = from + sweep * (0.12 + (0.76 * k) / 6);
      return {
        x: Math.round(p.x + radius * Math.cos(a)),
        y: Math.round(p.y + radius * Math.sin(a)),
      };
    });
  const band = [...arcAt(outer), ...arcAt(inner).reverse()];
  const stroke = Math.max(2, Math.round(lineThickness(ts) * 0.8));
  return { band, arcAt, outer, stroke };
}

/** The corner note `mask` on `angle`, or with no mask the band's edge alone,
 * the keyboard's preview of the corner Enter would note. */
export function drawCorner(
  dr: GameDrawing,
  at: Drawn,
  angle: number,
  mask: number,
  color: number,
  radii?: { readonly inner: number; readonly outer: number },
): void {
  const { band, arcAt, outer, stroke } = cornerBand(at, angle, radii);
  const polyline = (shape: readonly Point[]): void => {
    for (let k = 0; k + 1 < shape.length; k++)
      dr.drawLine(shape[k], shape[k + 1], color, stroke);
  };
  if (mask === 0) {
    polyline([...band, band[0]]);
    return;
  }
  // A mask with the 0 struck needs a line, one with the 2 struck has room
  // for one at most.
  const needs = (mask & ~AT_LEAST_ONE) === 0;
  const atMost = (mask & ~AT_MOST_ONE) === 0;
  if (needs) dr.drawPolygon(band, color, color);
  // Alone, the band's outline. On a corner of exactly one line, a second arc
  // just outside the filled band.
  if (atMost) polyline(needs ? arcAt(outer + stroke + 2) : [...band, band[0]]);
}

/** A pair's sign. */
const pairSign = (relation: number): string => (relation === ALIKE ? "=" : "≠");

/** A sign is legible on a small board, and on a large one no bigger than it
 * needs to be beside a connector. */
export const signOptions = (ts: number): DrawTextOptions => ({
  align: "center",
  baseline: "mathematical",
  fontType: "variable",
  size: clamp(Math.floor(ts / 4), 10, 22),
});

/** Where a pair note lies: its connector's ends and its sign's point. */
export interface PairDrawn {
  readonly a: Point;
  readonly b: Point;
  readonly sign: string;
  readonly at: Point;
}

/** Distance from the segment `a`–`b` to the rect `r`; 0 where they meet. */
function segmentRectDistance(a: Point, b: Point, r: Rect): number {
  const inside = (p: Point): boolean =>
    p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  if (inside(a) || inside(b)) return 0;
  const corners = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
  const cross = (o: Point, p: Point, q: Point): number =>
    (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  for (let k = 0; k < 4; k++) {
    const c = corners[k];
    const d = corners[(k + 1) % 4];
    if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0)
      return 0;
  }
  const toSegment = (p: Point, s: Point, t: Point): number => {
    const dx = t.x - s.x;
    const dy = t.y - s.y;
    const length = dx * dx + dy * dy;
    const u =
      length === 0 ? 0 : clamp(((p.x - s.x) * dx + (p.y - s.y) * dy) / length, 0, 1);
    return Math.hypot(p.x - s.x - u * dx, p.y - s.y - u * dy);
  };
  const toRect = (p: Point): number =>
    Math.hypot(
      Math.max(r.x - p.x, 0, p.x - (r.x + r.w)),
      Math.max(r.y - p.y, 0, p.y - (r.y + r.h)),
    );
  return Math.min(toRect(a), toRect(b), ...corners.map((c) => toSegment(c, a, b)));
}

const meet = (r: Rect, q: Rect): boolean =>
  r.x < q.x + q.w + 1 &&
  q.x < r.x + r.w + 1 &&
  r.y < q.y + q.h + 1 &&
  q.y < r.y + r.h + 1;

/**
 * Where each pair note goes, in the order of its edges: its sign beside its
 * connector a third of the way along, since at the middle it would sit on the
 * number of a face the pair crosses, unless that puts it on an edge, a number
 * (`texts`) or a sign already placed. Then it goes to the nearest spot along
 * the connector, on either side, that clears them all or, on a spot crowded
 * past that, the one that crosses fewest.
 *
 * A sign keeps off a corner note's band too (`bands`, {@link cornerBox}), where
 * it can without crossing more.
 *
 * `first`, a pair's key, is placed before the rest, which then keep out of the
 * ring round it: what a frame does where no ring fits round the pair a hint
 * places ({@link pairRingFits}).
 */
export function placePairs(
  at: Drawn,
  pairs: ReadonlyMap<number, number>,
  texts: readonly Rect[],
  bands: readonly Rect[],
  first: number | null = null,
): PairDrawn[] {
  const { g, ts } = at;
  const edges = g.edges.map((e) => [
    tilingPoint(g, ts, e.dot1.x, e.dot1.y),
    tilingPoint(g, ts, e.dot2.x, e.dot2.y),
  ]);
  const lineClear = lineThickness(ts) / 2 + 1;
  // A sign keeps off an edge's middle half by as far as a hint's ring round
  // the edge reaches, where it can, so the ring has room.
  const ringClear = Math.max(lineClear, Math.round(0.12 * ts) + MARK_EDGE_PX);
  const taken: Rect[] = [...texts];
  /** A line, a number or a sign crossed counts a hundred, a band covered ten,
   * a sign in a ring's reach one. */
  const conflicts = (box: Rect): number => {
    let n = 0;
    for (const [p, q] of edges) {
      if (
        Math.max(p.x, q.x) < box.x - ringClear ||
        Math.min(p.x, q.x) > box.x + box.w + ringClear ||
        Math.max(p.y, q.y) < box.y - ringClear ||
        Math.min(p.y, q.y) > box.y + box.h + ringClear
      )
        continue;
      const quarter = (t: number): Point => ({
        x: p.x + (q.x - p.x) * t,
        y: p.y + (q.y - p.y) * t,
      });
      if (segmentRectDistance(p, q, box) < lineClear) n += 100;
      else if (segmentRectDistance(quarter(0.25), quarter(0.75), box) < ringClear) n++;
    }
    for (const t of taken) if (meet(box, t)) n += 100;
    for (const t of bands) if (meet(box, t)) n += 10;
    return n;
  };
  const options = signOptions(ts);
  const size = options.size;
  const sorted = [...pairs].sort(([a], [b]) => a - b);
  const laid = new Map<number, PairDrawn>();
  for (const [key, relation] of sorted.toSorted(
    ([a], [b]) => Number(b === first) - Number(a === first),
  )) {
    const [one, other] = pairEnds(g.numEdges, key);
    const a = edgeMidpoint(at, one);
    const b = edgeMidpoint(at, other);
    const sign = pairSign(relation);
    const length = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const nx = -(b.y - a.y) / length;
    const ny = (b.x - a.x) / length;
    let best: { at: Point; box: Rect; n: number } | null = null;
    search: for (const off of [0.7, 1]) {
      for (const t of [0.35, 0.5, 0.25, 0.65, 0.15, 0.75]) {
        for (const side of [1, -1]) {
          const spot = {
            x: Math.round(a.x + (b.x - a.x) * t + nx * side * off * size),
            y: Math.round(a.y + (b.y - a.y) * t + ny * side * off * size),
          };
          const box = textBox(spot, options, sign);
          const n = conflicts(box);
          if (best === null || n < best.n) best = { at: spot, box, n };
          if (n === 0) break search;
        }
      }
    }
    const placed = best as { at: Point; box: Rect };
    taken.push(placed.box);
    if (key === first)
      taken.push(boxAround([a, b], lineThickness(ts) + MARK_EDGE_PX + size / 2));
    laid.set(key, { a, b, sign, at: placed.at });
  }
  return sorted.map(([key]) => laid.get(key) as PairDrawn);
}

/** The box round a corner note's band. */
export const cornerBox = (at: Drawn, angle: number): Rect =>
  boxAround(cornerBand(at, angle).band, 0);

/** A pair's connector, its sign drawn apart, over the edges. */
export function drawConnector(
  dr: GameDrawing,
  { ts }: Drawn,
  { a, b }: PairDrawn,
  color: number,
): void {
  const thickness = connectorThickness(ts);
  dr.drawLine(a, b, color, thickness);
  for (const end of [a, b]) dr.drawCircle(end, thickness + 1, color, color);
}

/** The pair a notes drag is drawing out from the edge it began on. */
export function drawPairDrag(
  dr: GameDrawing,
  at: Drawn,
  from: number,
  to: Point,
  color: number,
): void {
  dr.drawLine(edgeMidpoint(at, from), to, color, connectorThickness(at.ts));
}

/** The text a ring at `box` might reach, `avoid`ed, and the text it holds,
 * `enclose`d. Text past the ring's reach is left out. */
function clearOf(
  box: Rect,
  texts: readonly Rect[],
  enclose: readonly Rect[] = [],
): RingClear {
  const reach = ringReach(box) + 1;
  const near = (r: Rect): boolean =>
    r.x < box.x + box.w + reach &&
    r.x + r.w > box.x - reach &&
    r.y < box.y + box.h + reach &&
    r.y + r.h > box.y - reach;
  return { enclose, avoid: texts.filter(near) };
}

function boxAround(points: readonly Point[], pad: number): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

/** The ring round a corner a step notes, with the note drawn inside as it
 * must become. */
export function drawCornerRing(
  dr: GameDrawing,
  at: Drawn,
  note: { readonly angle: number; readonly mask: number },
  thickness: number,
  texts: readonly Rect[],
  room: Rect,
): void {
  const { g, sp, ts } = at;
  const { angle, mask } = note;
  const { dot } = cornerArc(g, sp, angle);
  const p = tilingPoint(g, ts, dot.x, dot.y);
  const shortest = Math.min(
    ...dot.edges.map((e) => Math.hypot(e.dot1.x - e.dot2.x, e.dot1.y - e.dot2.y)),
  );
  const half = Math.round(0.4 * Math.min((shortest * ts) / g.tileSize, ts));
  const box = { x: p.x - half, y: p.y - half, w: 2 * half, h: 2 * half };
  // Room for the second arc of a corner of exactly one line.
  const { stroke } = cornerBand(at, angle);
  const second = mask === EXACTLY_ONE ? stroke + 2 : 0;
  const radii = { inner: dotRadius(ts) + 2, outer: half - thickness - 1 - second };
  dr.drawRing(box, clearOf(box, texts), thickness, {
    room,
    inside: (ink) => drawCorner(dr, at, angle, mask, ink, radii),
  });
}

/** Whether a ring at `box` can be drawn clear of its text. */
const fits = (box: Rect, clear: RingClear, thickness: number, room: Rect): boolean =>
  ringFits(box, clear, thickness, room) !== null;

/** The rings round the pair a step notes, or `null` where none fits clear of
 * `texts`, every other text the frame shows. */
function pairRings(
  at: Drawn,
  pair: PairDrawn,
  thickness: number,
  texts: readonly Rect[],
  room: Rect,
): { rings: { box: Rect; clear: RingClear }[]; fit: boolean } {
  const { a, b, sign } = pair;
  const options = signOptions(at.ts);
  const signed = textBox(pair.at, options, sign);
  const line = connectorThickness(at.ts);
  // Padded as far on every side as the sign sticks out on one, so the ring
  // centers on the connector and a number it runs through sits in its middle.
  const bare = boxAround([a, b], 0);
  const out = Math.max(
    0,
    bare.x - signed.x,
    signed.x + signed.w - (bare.x + bare.w),
    bare.y - signed.y,
    signed.y + signed.h - (bare.y + bare.h),
  );
  const whole = boxAround([a, b], out + line + 1);
  // Where other pairs' signs crowd the connector, no ring round it clears
  // them all; then the ring goes round the sign alone, with the stretch of
  // connector beside it, and where another sign all but touches this one, a
  // ring goes round each end of the connector instead, and the sentence says
  // which relation it is.
  const signBox = boxAround(
    [
      { x: signed.x, y: signed.y },
      { x: signed.x + signed.w, y: signed.y + signed.h },
    ],
    line + 1,
  );
  const ends = [a, b].map((p) => boxAround([p], 2 * line + thickness));
  const shapes: { box: Rect; clear: RingClear }[][] = [
    [{ box: whole, clear: clearOf(whole, texts, [signed]) }],
    [{ box: signBox, clear: clearOf(signBox, texts, [signed]) }],
    ends.map((box) => ({ box, clear: clearOf(box, [...texts, signed]) })),
  ];
  const found = shapes.find((shape) =>
    shape.every(({ box, clear }) => fits(box, clear, thickness, room)),
  );
  return { rings: found ?? shapes[0], fit: found !== undefined };
}

/** Whether a ring can be drawn round `pair`. */
export const pairRingFits = (
  at: Drawn,
  pair: PairDrawn,
  thickness: number,
  texts: readonly Rect[],
  room: Rect,
): boolean => pairRings(at, pair, thickness, texts, room).fit;

/** The ring round the pair a step notes, its connector and sign drawn inside.
 * `texts` is every other text the frame shows. */
export function drawPairRing(
  dr: GameDrawing,
  at: Drawn,
  pair: PairDrawn,
  thickness: number,
  texts: readonly Rect[],
  room: Rect,
): void {
  const { sign } = pair;
  const options = signOptions(at.ts);
  const { rings } = pairRings(at, pair, thickness, texts, room);
  for (const { box, clear } of rings)
    dr.drawRing(box, clear, thickness, {
      room,
      inside: (ink) => {
        drawConnector(dr, at, pair, ink);
        dr.drawText(pair.at, options, ink, sign);
      },
    });
}
