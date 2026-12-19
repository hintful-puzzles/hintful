/**
 * The painters that draw a value of an answer whose values sit on the edges
 * between squares (`answer.value.sort: edge`), by the name a description's
 * `paint:` gives: a wall on the side two squares share, a line from one
 * square's middle to the other's, or a cross on the side.
 *
 * An edge runs one of two ways, so a painter's text is two strings, and a
 * value has no glyph of its own: the text format prints an edge where a
 * boxed grid prints the wall between its squares (`board/grid-text.ts`).
 *
 * Each of the edge's two squares draws its half, in its own clip: a painter
 * is told the square and the side, and draws what lies in that square.
 */

import { ORANGE_BOLD } from "../../color/colors.ts";
import { INK, RULED_OUT, SHADED } from "../../color/palette.ts";
import { COL_BACKGROUND } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color, Point, Rect } from "../../contract/types.ts";
import { connect, type Outline } from "../path-arrow.ts";
import { drawPiecePart, JOIN_DOWN, JOIN_LEFT, JOIN_RIGHT, JOIN_UP } from "../piece.ts";
import { wallHalf } from "../region-walls.ts";

/** What an edge's value prints as in a boxed grid's text, and how its
 * square draws it. */
export interface EdgeValuePainter {
  /** Between two squares side by side, in the one-character wall. */
  readonly beside: string;
  /** Between two squares one above the other, in the three-character wall. */
  readonly above: string;
  /** A mark that is one piece over its two squares, a domino: a hint's ring
   * for any value on such a board's edge goes round both squares. */
  readonly covers?: true;
  /** A mark that is a line from one square's middle to the next's, what a
   * board of lines (`play.lines`) is drawn with. */
  readonly joins?: true;
  /** A mark dark enough that what is drawn over it takes the light ink. */
  readonly dark?: true;
  /** The color the mark is drawn in, one of the palette's named colors. */
  colors(background: Color): readonly Color[];
  /** The part of the mark that lies in `tile`, on its side `d` (up, right,
   * down, left), in `color`. `beside` is the tile's sides holding this same
   * mark, a bit a side, `d` among them, for a mark whose shape follows them;
   * `slot` the palette's slots of {@link EdgeValuePainter.colors}. */
  paint(
    dr: GameDrawing,
    tile: Rect,
    d: number,
    color: number,
    beside: number,
    slot: readonly number[],
  ): void;
  /** What lies under every side's mark: drawn for each side before any is
   * painted, so one side's never covers another's mark. */
  bed?(
    dr: GameDrawing,
    tile: Rect,
    d: number,
    beside: number,
    slot: readonly number[],
  ): void;
  /** The same part a pixel wider, in the edge's `color`, drawn under every
   * side of a square before any of them where the mark's own color needs one
   * to read. */
  under?(dr: GameDrawing, tile: Rect, d: number, color: number): void;
  /** The same part of a side that holds nothing, drawn thinner: a line a
   * hint step tries there. */
  thin?(dr: GameDrawing, tile: Rect, d: number, color: number): void;
}

/** The middle of `tile`'s side `d`. */
function sideMiddle(tile: Rect, d: number): { x: number; y: number } {
  const half = Math.floor(tile.w / 2);
  return [
    { x: tile.x + half, y: tile.y },
    { x: tile.x + tile.w, y: tile.y + half },
    { x: tile.x + half, y: tile.y + tile.h },
    { x: tile.x, y: tile.y + half },
  ][d];
}

/** A wall: the thick line a partition's regions are drawn with
 * (`region-walls.ts`), this square's half of it. */
const wall: EdgeValuePainter = {
  beside: "|",
  above: "---",
  colors: () => [INK],
  paint(dr, { x, y, w: ts }, d, color) {
    const g = wallHalf(ts);
    const far = ts - g;
    dr.drawRect(
      [
        { x, y, w: ts, h: 1 + g },
        { x: x + far, y, w: g, h: ts },
        { x, y: y + far, w: ts, h: g },
        { x, y, w: 1 + g, h: ts },
      ][d],
      color,
    );
  },
};

/** The half of a line that lies in `tile` on its side `d`, `wider` pixels
 * past the line's own width all round. */
function lineHalf(tile: Rect, d: number, wider: number): Rect {
  const half = Math.floor(tile.w / 2);
  const t = Math.max(1, half >> 2) + wider;
  const cx = tile.x + half;
  const cy = tile.y + half;
  const to = sideMiddle(tile, d);
  return {
    x: Math.min(cx, to.x) - t,
    y: Math.min(cy, to.y) - t,
    w: Math.abs(to.x - cx) + 2 * t + 1,
    h: Math.abs(to.y - cy) + 2 * t + 1,
  };
}

/** A line: Pearl's and Tracks' laid line, from the square's middle to the
 * side, with a cap at the middle where it meets the square's other lines. */
const line: EdgeValuePainter = {
  joins: true,
  beside: "-",
  above: " | ",
  colors: () => [INK],
  paint(dr, tile, d, color) {
    dr.drawRect(lineHalf(tile, d, 0), color);
  },
  under(dr, tile, d, color) {
    dr.drawRect(lineHalf(tile, d, 1), color);
  },
  thin(dr, tile, d, color) {
    const narrower = -Math.ceil(Math.max(1, Math.floor(tile.w / 2) >> 2) / 2);
    dr.drawRect(lineHalf(tile, d, narrower), color);
  },
};

/** A point of a square's side `d`: `along` in from the side toward the
 * middle, and `across` it from the square's left or top. */
function fromSide(tile: Rect, d: number, along: number, across: number): Point {
  const x = [tile.x + across, tile.x + tile.w - along, tile.x + across, tile.x + along];
  const y = [tile.y + along, tile.y + across, tile.y + tile.h - along, tile.y + across];
  return { x: x[d], y: y[d] };
}

/** The other side of a square whose rail runs on from side `d`, where the
 * sides `beside` are two; `null` where they are not, and the rail ends. */
function partnerOf(d: number, beside: number): number | null {
  const others = [0, 1, 2, 3].filter((e) => e !== d && beside & (1 << e));
  return others.length === 1 ? others[0] : null;
}

/** The angle from the corner sides `d` and `p` share to the middle of each:
 * where the quarter circle starts at `d`, and the quarter turn it makes to
 * reach `p`. */
function bend(tile: Rect, d: number, p: number) {
  const has = (e: number): boolean => d === e || p === e;
  const corner = {
    x: has(1) ? tile.x + tile.w : tile.x,
    y: has(2) ? tile.y + tile.h : tile.y,
  };
  const toward = (e: number): number => {
    const m = sideMiddle(tile, e);
    return Math.atan2(m.y - corner.y, m.x - corner.x);
  };
  let turn = toward(p) - toward(d);
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const at = (r: number, part: number): Point => {
    const a = toward(d) + turn * part;
    return { x: corner.x + r * Math.cos(a), y: corner.y + r * Math.sin(a) };
  };
  return at;
}

/** Whether an arrow on side `d` points out of its square. `forth` is a line
 * running from its edge's first square, the left or upper, to its second. */
export const runsOut = (forth: boolean, d: number): boolean =>
  forth === (d === 1 || d === 2);

/** The radius of the disc a square's letter sits on, round its middle, which
 * the arrows on its sides join. */
export const discRadius = (ts: number): number => Math.floor(ts * 0.3);

/** A line that runs one way, drawn as the arrow across the side from one
 * square's disc to the next's; each square draws the whole arrow and keeps
 * its own part. */
function arrowOf(forth: boolean): EdgeValuePainter {
  return {
    joins: true,
    beside: forth ? ">" : "<",
    above: forth ? " v " : " ^ ",
    colors: () => [INK],
    paint(dr, tile, d, color) {
      const half = Math.floor(tile.w / 2);
      const here = { x: tile.x + half, y: tile.y + half };
      const there = {
        x: here.x + [0, tile.w, 0, -tile.w][d],
        y: here.y + [-tile.w, 0, tile.w, 0][d],
      };
      const disc = (at: Point): Outline => ({ disc: { at, r: discRadius(tile.w) } });
      const out = runsOut(forth, d);
      connect(dr, tile.w, disc(out ? here : there), disc(out ? there : here), color);
    },
  };
}

/** A side's two short rail ends, the track's picture where it runs no
 * further. */
function railEnds(dr: GameDrawing, tile: Rect, d: number, color: number): void {
  const thick = Math.max(1, Math.round(tile.w / 8));
  for (const across of [tile.w / 3, (2 * tile.w) / 3])
    dr.drawLine(
      fromSide(tile, d, 0, across),
      fromSide(tile, d, tile.w / 8, across),
      color,
      thick,
    );
}

/** A railway track (upstream tracks.c's): two rails on sleepers from side to
 * side, straight or round the corner the two share, and two short ends where
 * a square has no second side to run to. The first color is the rails' and
 * the second the sleepers'. */
const rail: EdgeValuePainter = {
  joins: true,
  beside: "-",
  above: " | ",
  colors: () => [INK, ORANGE_BOLD],
  bed(dr, tile, d, beside, slot) {
    const partner = partnerOf(d, beside);
    if (partner === null) return;
    const ts = tile.w;
    const thick = Math.max(1, Math.round(ts / 12));
    if (partner === (d + 2) % 4) {
      for (const along of [ts / 8, (3 * ts) / 8])
        dr.drawLine(
          fromSide(tile, d, along, ts / 6),
          fromSide(tile, d, along, (5 * ts) / 6),
          slot[1],
          thick,
        );
      return;
    }
    const at = bend(tile, d, partner);
    for (const part of [1 / 6, 1 / 2])
      dr.drawLine(at(ts / 6, part), at((5 * ts) / 6, part), slot[1], thick);
  },
  paint(dr, tile, d, color, beside) {
    const partner = partnerOf(d, beside);
    if (partner === null) {
      railEnds(dr, tile, d, color);
      return;
    }
    const ts = tile.w;
    const thick = Math.max(1, Math.round(ts / 8));
    for (const r of [ts / 3, (2 * ts) / 3]) {
      if (partner === (d + 2) % 4) {
        dr.drawLine(
          fromSide(tile, d, 0, r),
          fromSide(tile, d, ts / 2, r),
          color,
          thick,
        );
        continue;
      }
      // Half the quarter circle, the partner drawing the rest, in pieces of
      // about 4 px.
      const at = bend(tile, d, partner);
      const pieces = Math.max(2, Math.ceil((r * Math.PI) / 16));
      for (let i = 0; i < pieces; i++)
        dr.drawLine(
          at(r, i / (2 * pieces)),
          at(r, (i + 1) / (2 * pieces)),
          color,
          thick,
        );
    }
  },
  thin(dr, tile, d, color) {
    railEnds(dr, tile, d, color);
  },
};

/** A domino: one piece over both squares, this square's half joined toward
 * the other. */
const domino: EdgeValuePainter = {
  beside: "-",
  above: " | ",
  covers: true,
  dark: true,
  colors: () => [SHADED],
  paint(dr, tile, d, color) {
    const toward = [JOIN_UP, JOIN_RIGHT, JOIN_DOWN, JOIN_LEFT][d];
    drawPiecePart(dr, tile, toward, color, {
      ends: "square",
      divider: COL_BACKGROUND,
    });
  },
};

/** A cross: the edge ruled out, a small cross on the side, as Pearl's. */
const cross: EdgeValuePainter = {
  beside: "x",
  above: " x ",
  colors: () => [RULED_OUT],
  paint(dr, tile, d, color) {
    const { x, y } = sideMiddle(tile, d);
    const r = Math.max(2, Math.floor(tile.w / 8));
    const thick = Math.max(1, Math.floor(tile.w / 24));
    dr.drawLine({ x: x - r, y: y - r }, { x: x + r, y: y + r }, color, thick);
    dr.drawLine({ x: x - r, y: y + r }, { x: x + r, y: y - r }, color, thick);
  },
};

export const EDGE_VALUE_PAINTERS = {
  wall,
  line,
  arrow: arrowOf(true),
  arrowBack: arrowOf(false),
  rail,
  domino,
  cross,
} as const satisfies Record<string, EdgeValuePainter>;

export type EdgeValuePainterName = keyof typeof EDGE_VALUE_PAINTERS;
