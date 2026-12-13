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

import { INK, RULED_OUT, SHADED } from "../../color/palette.ts";
import { COL_BACKGROUND } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color, Rect } from "../../contract/types.ts";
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
  /** A mark dark enough that what is drawn over it takes the light ink. */
  readonly dark?: true;
  /** The color the mark is drawn in, one of the palette's named colors. */
  colors(background: Color): readonly Color[];
  /** The part of the mark that lies in `tile`, on its side `d` (up, right,
   * down, left), in `color`. */
  paint(dr: GameDrawing, tile: Rect, d: number, color: number): void;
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
  domino,
  cross,
} as const satisfies Record<string, EdgeValuePainter>;

export type EdgeValuePainterName = keyof typeof EDGE_VALUE_PAINTERS;
