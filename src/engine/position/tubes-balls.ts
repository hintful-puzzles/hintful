/** The balls of a board of tubes, or the beads of one of strings: their colors,
 * how one is drawn, and what a frame shows of those out of their slots. */

import { FREE, FREE_TEXT } from "../color/colors.ts";
import { cellSurface, GRID_DARK, HELD } from "../color/palette.ts";
import { FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { drawPiece } from "../render/piece.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { drawSymbol } from "../render/symbols.ts";
import type { WinTone } from "../render/win-wave.ts";

/** The most colors a ball may be, and so the symbols there are. */
const MOST = FREE.length;

/** The tube's glass, round its inside. */
export const COL_WALL = FIRST_GAME_SLOT;
/** The inside of a tube. */
export const COL_INSIDE = FIRST_GAME_SLOT + 1;
/** The ring round each ball of the run picked up. */
const COL_HELD = FIRST_GAME_SLOT + 2;
/** A ball of color `v` is `COL_BALL + v - 1`, its symbol `COL_SYMBOL + v - 1`. */
export const COL_BALL = FIRST_GAME_SLOT + 3;
export const COL_SYMBOL = COL_BALL + MOST;

export function tubesColors(background: Color): Color[] {
  const out = rolePalette(background);
  // The glass is a line round the tube, strong enough to read as one on the
  // plain board.
  out[COL_WALL] = GRID_DARK;
  out[COL_INSIDE] = cellSurface(background);
  out[COL_HELD] = HELD;
  for (let i = 0; i < MOST; i++) {
    out[COL_BALL + i] = FREE[i];
    out[COL_SYMBOL + i] = FREE_TEXT[i];
  }
  return out;
}

/** A ball of color `v` in the slot box `cell`, ringed as held where `held`, at
 * the share `grown` of its size. */
export function drawBall(
  dr: GameDrawing,
  cell: Rect,
  v: number,
  held: boolean,
  grown = 1,
): void {
  const i = v - 1;
  if (held) drawPiece(dr, cell, "disc", COL_HELD);
  drawPiece(dr, cell, "disc", COL_BALL + i, held ? 0.78 : grown);
  const at = { x: cell.x + cell.w / 2, y: cell.y + cell.h / 2 };
  drawSymbol(dr, i, at, cell.w * (held ? 0.15 : 0.18) * grown, COL_SYMBOL + i);
}

/** Balls out of their slots: each one's color, the top left of its slot box
 * and the share of its size it has. */
export type Flight = readonly {
  readonly color: number;
  readonly at: Point;
  readonly grown?: number;
}[];

/** What a frame shows of the tubes while balls are out of them, and the
 * balls. */
export interface InFlight {
  readonly shown: ArrayLike<number>;
  readonly flight: Flight;
  /** The finished string on its way off the board: which it is, its color, and
   * how many slots of it are taken up into its square, one past the last as the
   * square itself goes. */
  readonly takenUp?: {
    readonly t: number;
    readonly color: number;
    readonly slots: number;
  };
}

/** What a tube shows, or a string. */
export interface TubeLook {
  /** Each slot's ball, row 0 the mouth. */
  readonly balls: readonly number[];
  /** The row of the top ball of the run lifted out, and how many it is. */
  readonly lifted: { readonly from: number; readonly count: number } | null;
  readonly cursor: boolean;
  readonly tone: WinTone;
  /** Slots, by row, the hint rings, and a rival's stripes cover. */
  readonly ringed: readonly number[];
  readonly striped: readonly number[];
  /** Of a string: the color it is tied to, 0 for none, or `null` where the
   * string is gone; the row the cursor is at, -1 where it is not on it; and how
   * much of it is taken up, in slots ({@link InFlight.takenUp}). */
  readonly own: number | null;
  readonly at: number;
  readonly takenUp: number;
}

/** The box round several slots of one tube. */
function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: x1 - x, h: y1 - y };
}

/** One ring round each unbroken span of the rows ringed, so a ring never claims
 * a slot between two it names. */
export function ringRows(
  dr: GameDrawing,
  ts: number,
  ringed: readonly number[],
  slot: (y: number) => Rect,
): void {
  let start = 0;
  for (let k = 1; k <= ringed.length; k++) {
    if (k < ringed.length && ringed[k] === ringed[k - 1] + 1) continue;
    const box = around(ringed.slice(start, k).map(slot));
    dr.drawRing(box, NOTHING_TO_CLEAR, Math.max(2, Math.floor(ts / 14)));
    start = k;
  }
}
