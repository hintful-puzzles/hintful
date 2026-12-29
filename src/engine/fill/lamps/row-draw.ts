/** A lamp's row on a board of lamps (`play.lamps`), and the colors of the board:
 * what the board and its merging rows (`merge-draw.ts`) are both drawn of. */

import {
  BLACK,
  BLUE,
  BROWN,
  GRAY,
  ORANGE,
  WHITE,
  YELLOW,
  YELLOW_WASH,
} from "../../color/colors.ts";
import { GRID_DARK, INK } from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_ERROR,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color, Point, Rect } from "../../contract/types.ts";
import { drawBulb } from "../../render/pieces/lamp.ts";
import { type LampsLayout, middle } from "./geometry.ts";
import {
  isDead,
  isLit,
  isLive,
  isOut,
  type Lamp,
  switchOf,
  UP,
  type Wire,
  wayOf,
} from "./lamps.ts";

export const COL_UP = FIRST_GAME_SLOT;
export const COL_DOWN = FIRST_GAME_SLOT + 1;
export const COL_FAINT = FIRST_GAME_SLOT + 2;
export const COL_ROW = FIRST_GAME_SLOT + 3;
export const COL_TEXT = FIRST_GAME_SLOT + 4;
export const COL_BULB = FIRST_GAME_SLOT + 5;
export const COL_RIM = FIRST_GAME_SLOT + 6;
const COL_UNLIT = FIRST_GAME_SLOT + 7;
const COL_GLOW = FIRST_GAME_SLOT + 8;
export const COL_PLATE = FIRST_GAME_SLOT + 9;
export const COL_BASE = FIRST_GAME_SLOT + 10;

export function lampsPalette(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_UP] = ORANGE;
  out[COL_DOWN] = BLUE;
  out[COL_FAINT] = GRAY;
  out[COL_ROW] = GRID_DARK;
  out[COL_TEXT] = INK;
  out[COL_BULB] = WHITE;
  out[COL_RIM] = BLACK;
  out[COL_UNLIT] = GRAY;
  out[COL_GLOW] = YELLOW;
  out[COL_PLATE] = YELLOW_WASH;
  out[COL_BASE] = BROWN;
  return out;
}

export const sideColor = (s: Wire): number => (wayOf(s) === UP ? COL_UP : COL_DOWN);

/** A triangle round `at` pointing the way of `s`. */
export function triangle(at: Point, r: number, s: Wire): Point[] {
  const d = wayOf(s) === UP ? -1 : 1;
  return [
    { x: at.x, y: Math.round(at.y + d * r) },
    { x: Math.round(at.x + r), y: Math.round(at.y - d * r * 0.7) },
    { x: Math.round(at.x - r), y: Math.round(at.y - d * r * 0.7) },
  ];
}

/** Wire `s` at `at`: its arrow filled where it is live, struck through where it
 * is dead, and else hollow. It is gray where its lamp needs it no more: dead, or
 * on a lamp `lit` by another. */
export function paintWire(
  dr: GameDrawing,
  at: Point,
  r: number,
  s: Wire,
  values: ArrayLike<number>,
  lit: boolean,
): void {
  const dead = isDead(values, s);
  const spare = dead || (lit && !isLive(values, s));
  const color = spare ? COL_FAINT : sideColor(s);
  dr.drawPolygon(triangle(at, r, s), color, color);
  if (!isLive(values, s)) {
    const inner = triangle(at, r * 0.6, s);
    dr.drawPolygon(inner, COL_BACKGROUND, COL_BACKGROUND);
  }
  if (!dead) return;
  const d = Math.round(r * 0.9);
  const from = { x: at.x - d, y: at.y + d };
  dr.drawLine(from, { x: at.x + d, y: at.y - d }, COL_TEXT, 2);
}

/** A row's line from its first arrow to its bulb, dashed where it is a note. */
export function paintRow(
  dr: GameDrawing,
  from: Point,
  to: Point,
  color: number,
  dash: number,
): void {
  if (dash === 0) {
    dr.drawLine(from, to, color, 2);
    return;
  }
  for (let x = from.x; x < to.x; x += 2 * dash)
    dr.drawLine({ x, y: from.y }, { x: Math.min(to.x, x + dash), y: to.y }, color, 2);
}

/** A lamp's bulb in `box`: glowing where it is lit, and crossed where no wire of
 * it is left. */
export function paintBulb(
  dr: GameDrawing,
  box: Rect,
  lamp: Lamp,
  values: ArrayLike<number>,
): void {
  const at = middle(box);
  const lit = isLit(values, lamp);
  const r = Math.round(box.h * 0.32);
  dr.drawCircle(at, Math.round(box.h * 0.47), COL_BACKGROUND, COL_BACKGROUND);
  if (lit) dr.drawCircle(at, Math.round(box.h * 0.45), COL_GLOW, COL_GLOW);
  drawBulb(dr, at, r, lit ? COL_BULB : COL_UNLIT, COL_RIM);
  if (!isOut(values, lamp)) return;
  const d = Math.round(r * 0.6);
  for (const k of [-1, 1])
    dr.drawLine(
      { x: at.x - d, y: at.y - k * d },
      { x: at.x + d, y: at.y + k * d },
      COL_ERROR,
      4,
    );
}

/** How big an arrow is on a row whose bulb is in `box`. */
export const arrowOn = (box: Rect): number => Math.round(box.h * 0.33);

/** A lamp's row, its bulb in `box`: its line, its arrows and its bulb. */
export function paintLamp(
  dr: GameDrawing,
  on: LampsLayout,
  box: Rect,
  lamp: Lamp,
  values: ArrayLike<number>,
  note: boolean,
): void {
  const at = middle(box);
  const wire = (s: Wire): Point => ({ x: on.switchAt(switchOf(s)).x, y: at.y });
  const dash = note ? Math.max(3, Math.round(box.h * 0.14)) : 0;
  paintRow(dr, wire(lamp[0]), at, isLit(values, lamp) ? COL_TEXT : COL_ROW, dash);
  for (const s of lamp)
    paintWire(dr, wire(s), arrowOn(box), s, values, isLit(values, lamp));
  paintBulb(dr, box, lamp, values);
}
