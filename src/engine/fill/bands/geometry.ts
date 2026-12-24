/**
 * Where a board of rubber bands is drawn and pressed: its pegs a tile apart,
 * and beneath them the row of colors a line may be painted in, two rows of six.
 */

import { between, distance, segDist2 } from "../../board/plane.ts";
import type { Point, Rect, Size } from "../../contract/types.ts";
import { pegPoint } from "../../solve/describe-runtime/laid.ts";
import type { LaidLines } from "../../solve/describe-runtime.ts";

/** How many colors a line may be painted in, as many as are told apart. */
export const COLORS = 12;

/** The colors in a row beneath the board. */
const ROW = 6;

/** A peg's radius, in tiles. */
const PEG_RADIUS = 0.135;

/** What a layout is worked out from: the pegs across and down. */
interface Pegs {
  readonly w: number;
  readonly h: number;
}

export interface BandsLayout {
  readonly size: Size;
  /** The pixel peg `p` is at. */
  peg(p: number): Point;
  /** The square of color `k`, from 1, beneath the board. */
  swatch(k: number): Rect;
  /** How wide a line's body is, in pixels. */
  readonly width: number;
  readonly pegRadius: number;
  /** The radius of a peg no line goes to, under every line: one passing beside
   * it must not look to end there. */
  readonly bareRadius: number;
}

export function bandsLayout({ w, h }: Pegs, ts: number): BandsLayout {
  const margin = Math.round(0.6 * ts);
  const cell = Math.round(0.68 * ts);
  const width = Math.max((w - 1) * ts + 2 * margin, ROW * cell + margin);
  const left = Math.round((width - (w - 1) * ts) / 2);
  const under = (h - 1) * ts + 2 * margin;
  const rowLeft = Math.round((width - ROW * cell) / 2);
  return {
    size: { w: width, h: under + 2 * cell + Math.round(margin / 2) },
    peg: (p) => {
      const { x, y } = pegPoint(w, p);
      return { x: left + x * ts, y: margin + y * ts };
    },
    swatch: (k) => ({
      x: rowLeft + ((k - 1) % ROW) * cell,
      y: under + Math.floor((k - 1) / ROW) * cell,
      w: cell,
      h: cell,
    }),
    width: Math.max(4, Math.round(ts * 0.13)),
    pegRadius: Math.max(5, Math.round(ts * PEG_RADIUS)),
    bareRadius: Math.max(2, Math.round(ts * 0.06)),
  };
}

/** The color of the swatch a press at `p` lands on, 0 for none. */
export function swatchAt(on: BandsLayout, p: Point): number {
  for (let k = 1; k <= COLORS; k++) {
    const { x, y, w, h } = on.swatch(k);
    if (p.x >= x && p.x < x + w && p.y >= y && p.y < y + h) return k;
  }
  return 0;
}

/** The two ends of line `c`, in pixels. */
export const endsOf = (on: BandsLayout, l: LaidLines, c: number): [Point, Point] => [
  on.peg(l.a[c]),
  on.peg(l.b[c]),
];

/** How far along each line it shows plainest, by the line: worked out once a
 * board, whose lines never move. */
const shownAlong = new WeakMap<LaidLines, readonly number[]>();

/** How far, in tiles, a line's symbol or ring is as clear as it need be of
 * another line, and of another line's symbol. */
const CLEAR = 0.3;
const SYMBOLS_APART = 0.45;

/** How far along each line it shows plainest: the place farthest from every
 * other line, and from where the lines before it show. */
function shownShares(l: LaidLines, w: number): readonly number[] {
  const known = shownAlong.get(l);
  if (known !== undefined) return known;
  const ends = l.a.map((_, i) => [pegPoint(w, l.a[i]), pegPoint(w, l.b[i])] as const);
  const taken: Point[] = [];
  const shares = ends.map(([p, q], i) => {
    const rim = (2 * PEG_RADIUS) / distance(p, q);
    /** How clear the place `at` is, 1 where nothing is near. */
    const clear = (at: Point): number => {
      let least = 1;
      for (const [j, [r, s]] of ends.entries())
        if (j !== i) least = Math.min(least, Math.sqrt(segDist2(at, r, s)) / CLEAR);
      for (const t of taken) least = Math.min(least, distance(at, t) / SYMBOLS_APART);
      return least;
    };
    let best = 0.5;
    let bestClear = -1;
    // From the middle out, so of two places as clear the more central wins.
    for (let k = 0; k <= 40; k++) {
      const f = 0.5 + ((k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * (0.5 - rim)) / 20;
      const c = clear(between(p, q, f));
      if (c > bestClear + 1e-9) [best, bestClear] = [f, c];
    }
    taken.push(between(p, q, best));
    return best;
  });
  shownAlong.set(l, shares);
  return shares;
}

const ENDLESS = 1e6;

/** How far to each side of line `c` at its peg `p` it is alone, by the tangent
 * of half the angle to the next line there: left as the line leaves the peg,
 * then right; as good as endless where no line is within a half turn. */
function roomAt(l: LaidLines, w: number, c: number, p: number): [number, number] {
  const wayOf = (i: number): Point => {
    const [here, far] = [p, l.a[i] === p ? l.b[i] : l.a[i]].map((k) => pegPoint(w, k));
    return { x: far.x - here.x, y: far.y - here.y };
  };
  const u = wayOf(c);
  const room: [number, number] = [ENDLESS, ENDLESS];
  for (let i = 0; i < l.n; i++) {
    if (i === c || (l.a[i] !== p && l.b[i] !== p)) continue;
    const v = wayOf(i);
    const angle = Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y);
    const side = angle < 0 ? 0 : 1;
    room[side] = Math.min(room[side], Math.tan(Math.abs(angle) / 2));
  }
  return room;
}

/** Each line's room at its first peg and its second, by the line. */
const rooms = new WeakMap<LaidLines, [number, number][][]>();

/**
 * Line `c` as a strip reaching `half` pixels to each side of its middle, as a
 * polygon. Near a peg it keeps to its own side of the way midway to the next
 * line there, so that no two lines at a peg overlap: which lies on top is shown
 * at crossings alone.
 */
export function stripOf(
  on: BandsLayout,
  l: LaidLines,
  w: number,
  c: number,
  half: number,
): Point[] {
  let known = rooms.get(l);
  if (known === undefined) {
    known = l.a.map((_, i) => [roomAt(l, w, i, l.a[i]), roomAt(l, w, i, l.b[i])]);
    rooms.set(l, known);
  }
  const [p, q] = endsOf(on, l, c);
  const len = distance(p, q);
  const along = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
  /** The place `d` along the line from `p`, `off` to its right. */
  const at = (d: number, off: number): Point => ({
    x: p.x + d * along.x - off * along.y,
    y: p.y + d * along.y + off * along.x,
  });
  /** One side's corners, from `p` to `q`, the slopes it opens by at each. */
  const side = (sign: 1 | -1, start: number, end: number): Point[] => {
    const [from, to] = [half / start, half / end];
    if (from + to <= len) return [at(from, sign * half), at(len - to, sign * half)];
    // The two ends' ways meet before either is as wide as the line.
    const meet = (len * end) / (start + end);
    return [at(meet, sign * meet * start)];
  };
  // What is left as a line leaves its second peg is right along it.
  const [[left, right], [farLeft, farRight]] = known[c];
  return [p, ...side(1, right, farLeft), q, ...side(-1, left, farRight).reverse()];
}

/** Where line `c` shows plainest, in pixels: its symbol, its ring and the
 * cursor stand there, and a hint presses it there. */
export function shownPoint(on: BandsLayout, l: LaidLines, w: number, c: number): Point {
  const [p, q] = endsOf(on, l, c);
  return between(p, q, shownShares(l, w)[c]);
}

/** The line a press at `p` takes: the nearest within a fingertip, each measured
 * short of its pegs, where every line there is as near; -1 for none. */
export function lineAt(on: BandsLayout, l: LaidLines, ts: number, p: Point): number {
  const reach = 0.3 * ts;
  let best = -1;
  let bestD = reach * reach;
  for (let c = 0; c < l.n; c++) {
    const [a, b] = endsOf(on, l, c);
    const rim = (1.5 * on.pegRadius) / distance(a, b);
    const d = segDist2(p, between(a, b, rim), between(a, b, 1 - rim));
    if (d < bestD) [best, bestD] = [c, d];
  }
  return best;
}

/** How near the pointer keeps to a line it is traced along, in tiles: under
 * what two lines at a peg are apart two thirds of the way along the shorter. */
const TRACE = 0.14;

/** The stretches of a line the pointer has to pass along for it to be traced:
 * a line only crossed passes neither, or one. */
const STRETCHES = [
  [0.2, 0.4],
  [0.6, 0.8],
] as const;

/** Notes in `passes`, a bit a stretch of each line, the lines the pointer at `p`
 * is along, and gives those it has now been traced along. */
export function tracedAt(
  on: BandsLayout,
  l: LaidLines,
  ts: number,
  p: Point,
  passes: Uint8Array,
): number[] {
  const out: number[] = [];
  for (let c = 0; c < l.n; c++) {
    if (passes[c] === 3) continue;
    const [a, b] = endsOf(on, l, c);
    for (const [k, [from, to]] of STRETCHES.entries())
      if (segDist2(p, between(a, b, from), between(a, b, to)) <= (TRACE * ts) ** 2)
        passes[c] |= 1 << k;
    if (passes[c] === 3) out.push(c);
  }
  return out;
}
