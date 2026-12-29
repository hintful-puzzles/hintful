/**
 * A board of lamps (`play.lamps`): a row to a lamp, an arrow where it is wired
 * to a switch, pointing the way that makes the wire live, and Light Up's bulb at
 * its end; the switches on a plate beneath, each under its arrows. A live wire's
 * arrow is filled, a dead one's struck through, and a lamp with no wire left is
 * crossed. A lamp the player penciled in has a dashed row. No state is told by
 * color alone.
 *
 * A switch changes every row, so every frame is painted whole.
 */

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
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import type { Color, Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline } from "../../render/draw.ts";
import { drawBulb } from "../../render/pieces/lamp.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { WIN_NONE, winSlot } from "../../render/win-wave.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { paramSpaceOf } from "../board.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillFrame, FillRender } from "../render.ts";
import { type LampsLayout, lampsLayout, middle } from "./geometry.ts";
import { LAMP, SIDE_OF } from "./hint.ts";
import { lampsFrom, layoutOf } from "./input.ts";
import {
  isDead,
  isLit,
  isLive,
  isOut,
  type Lamp,
  noteOf,
  shownLamps,
  switchOf,
  UP,
  type Wire,
  wayOf,
  wireOf,
} from "./lamps.ts";
import { dealtLamps, lampsOf } from "./state.ts";
import { lampsUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 44;

const COL_UP = FIRST_GAME_SLOT;
const COL_DOWN = FIRST_GAME_SLOT + 1;
const COL_FAINT = FIRST_GAME_SLOT + 2;
const COL_ROW = FIRST_GAME_SLOT + 3;
const COL_TEXT = FIRST_GAME_SLOT + 4;
const COL_BULB = FIRST_GAME_SLOT + 5;
const COL_RIM = FIRST_GAME_SLOT + 6;
const COL_UNLIT = FIRST_GAME_SLOT + 7;
const COL_GLOW = FIRST_GAME_SLOT + 8;
const COL_PLATE = FIRST_GAME_SLOT + 9;
const COL_BASE = FIRST_GAME_SLOT + 10;

function lampsPalette(background: Color): Color[] {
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

const sideColor = (s: Wire): number => (wayOf(s) === UP ? COL_UP : COL_DOWN);

/** A triangle round `at` pointing the way of `s`. */
function triangle(at: Point, r: number, s: Wire): Point[] {
  const d = wayOf(s) === UP ? -1 : 1;
  return [
    { x: at.x, y: Math.round(at.y + d * r) },
    { x: Math.round(at.x + r), y: Math.round(at.y - d * r * 0.7) },
    { x: Math.round(at.x - r), y: Math.round(at.y - d * r * 0.7) },
  ];
}

/** Wire `s` at `at`: its arrow filled where it is live, struck through where it
 * is dead, and else hollow. */
function paintWire(
  dr: GameDrawing,
  at: Point,
  r: number,
  s: Wire,
  values: ArrayLike<number>,
): void {
  const dead = isDead(values, s);
  const color = dead ? COL_FAINT : sideColor(s);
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
function paintRow(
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

/** Lamp `i`'s row: its line, its arrows and its bulb. */
function paintLamp(
  dr: GameDrawing,
  on: LampsLayout,
  i: number,
  lamp: Lamp,
  values: ArrayLike<number>,
  as: { readonly note: boolean; readonly picked: boolean; readonly mate: boolean },
): void {
  const box = on.bulb(i);
  if (box === null) return;
  const lit = isLit(values, lamp);
  const at = middle(box);
  const first = on.wire(i, switchOf(lamp[0]));
  const dash = as.note ? Math.max(3, Math.round(box.h * 0.14)) : 0;
  paintRow(dr, first, at, lit ? COL_TEXT : COL_ROW, dash);
  const arrow = Math.round(box.h * 0.33);
  for (const s of lamp) paintWire(dr, on.wire(i, switchOf(s)), arrow, s, values);
  const r = Math.round(box.h * 0.32);
  dr.drawCircle(at, Math.round(box.h * 0.47), COL_BACKGROUND, COL_BACKGROUND);
  if (lit) dr.drawCircle(at, Math.round(box.h * 0.45), COL_GLOW, COL_GLOW);
  drawBulb(dr, at, r, lit ? COL_BULB : COL_UNLIT, COL_RIM);
  if (isOut(values, lamp)) {
    const d = Math.round(r * 0.6);
    for (const k of [-1, 1])
      dr.drawLine(
        { x: at.x - d, y: at.y - k * d },
        { x: at.x + d, y: at.y + k * d },
        COL_ERROR,
        4,
      );
  }
  if (as.picked)
    for (const k of [0, 1, 2])
      dr.drawCircle(at, Math.round(box.h * 0.43) + k, -1, COL_TEXT);
  if (as.mate) paintDots(dr, at, box.h * 0.45);
}

/** Dots round a bulb: a lamp that makes a note with the one picked. */
function paintDots(dr: GameDrawing, at: Point, r: number): void {
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6;
    const dot = {
      x: Math.round(at.x + r * Math.cos(t)),
      y: Math.round(at.y + r * Math.sin(t)),
    };
    dr.drawCircle(dot, 1.5, COL_TEXT, COL_TEXT);
  }
}

/** Switch `x`: an arrow each way, the one it is set to filled, and its lever. */
function paintSwitch(
  dr: GameDrawing,
  on: LampsLayout,
  x: number,
  values: ArrayLike<number>,
  wrong: boolean,
): void {
  const at = on.switchAt(x);
  const up = on.side(wireOf(x, UP));
  const r = Math.round(up.w * 0.2);
  for (const s of [wireOf(x, UP), wireOf(x, UP) + 1]) {
    const box = on.side(s);
    const edge = wayOf(s) === UP ? box.y + r * 1.4 : box.y + box.h - r * 1.4;
    const tip = { x: at.x, y: Math.round(edge) };
    dr.drawPolygon(triangle(tip, r, s), sideColor(s), COL_RIM);
    if (!isLive(values, s))
      dr.drawPolygon(triangle(tip, r * 0.55, s), COL_PLATE, COL_PLATE);
  }
  const base = Math.round(up.w * 0.32);
  dr.drawCircle(at, base, COL_BASE, COL_RIM);
  dr.drawCircle(at, Math.round(base * 0.65), COL_RIM, COL_RIM);
  const throwTo = isLive(values, wireOf(x, UP)) ? -1 : values[x] === 0 ? 0 : 1;
  const knob = { x: at.x, y: Math.round(at.y + throwTo * up.h * 0.36) };
  if (throwTo !== 0) {
    dr.drawLine(at, knob, COL_RIM, Math.round(up.w * 0.22));
    dr.drawLine(at, knob, COL_BULB, Math.round(up.w * 0.16));
  }
  const color = throwTo === 0 ? COL_BULB : throwTo < 0 ? COL_UP : COL_DOWN;
  dr.drawCircle(knob, Math.round(up.w * (throwTo === 0 ? 0.15 : 0.2)), color, COL_RIM);
  if (wrong) drawThickRectOutline(dr, { ...up, h: 2 * up.h }, 3, COL_ERROR);
}

function redrawLamps(
  module: FillModule,
  dr: GameDrawing,
  ts: number,
  { state: b, ui, flash, hint, mistakes }: FillFrame,
): void {
  const on = layoutOf(module, b, ts);
  const board = { x: 0, y: 0, ...on.size };
  dr.drawRect(board, COL_BACKGROUND);
  const lamps = lampsOf(module, b);
  const shown = shownLamps(lamps);
  for (let x = 0; x < b.values.length; x++) {
    const { x: cx } = on.switchAt(x);
    dr.drawLine({ x: cx, y: on.top }, { x: cx, y: on.plate.y }, COL_FAINT, 1);
  }
  const { picked } = lampsUi.of(ui);
  for (const i of shown)
    paintLamp(dr, on, i, lamps[i], b.values, {
      note: i >= dealtLamps(module, b).length,
      picked: i === picked,
      mate:
        picked >= 0 && !isLit(b.values, lamps[i]) && noteOf(lamps, picked, i) !== null,
    });
  dr.drawRect(on.plate, COL_PLATE);
  const wrong = new Set((mistakes ?? []).map((m) => m.cell));
  for (let x = 0; x < b.values.length; x++) {
    const lit = flash.win(x);
    const up = on.side(wireOf(x, UP));
    if (lit !== WIN_NONE) dr.drawRect({ ...up, h: 2 * up.h }, winSlot(lit));
    paintSwitch(dr, on, x, b.values, wrong.has(x));
  }
  drawThickRectOutline(dr, on.plate, 1, COL_RIM);
  paintMarks(dr, on, stepMarks(hint));
  paintCursor(dr, on, b, ui.cursor.visible ? ui.cursor.x : -1);
  dr.drawUpdate(board);
}

/** The step's rings, on bulbs and the side of a switch to press, and its
 * outlines, round rows and switches. */
function paintMarks(
  dr: GameDrawing,
  on: LampsLayout,
  marks: ReturnType<typeof stepMarks>,
): void {
  const outline = (box: Rect) => drawThickRectOutline(dr, box, 3, COL_HINT_OUTLINE);
  for (const { x } of marks.of("outline", CELL)) {
    const up = on.side(wireOf(x, UP));
    outline({ ...up, h: 2 * up.h });
  }
  for (const { x } of marks.of("outline", LAMP)) {
    const box = on.bulb(x);
    if (box !== null) outline({ ...box, x: on.plate.x, w: box.x + box.w - on.plate.x });
  }
  for (const { x } of marks.of("ring", LAMP)) {
    const box = on.bulb(x);
    if (box !== null) dr.drawRing(box, NOTHING_TO_CLEAR, 4);
  }
  for (const { x } of marks.of("ring", SIDE_OF))
    dr.drawRing(on.side(x), NOTHING_TO_CLEAR, 4);
}

function paintCursor(dr: GameDrawing, on: LampsLayout, b: FillBoard, x: number): void {
  if (x < 0) return;
  const box = x < lampsFrom(b) ? on.side(x) : on.bulb(x - lampsFrom(b));
  if (box !== null) drawThickRectOutline(dr, box, 3, COL_CURSOR);
}

export function lampsRender(module: FillModule): FillRender {
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: () => 0,
    gap: () => 0,
    computeSize: (p, ts) =>
      lampsLayout(paramSpaceOf(module, p).cells.length, [], ts).size,
    colors: lampsPalette,
    newDrawState: (_, tileSize) => bareDrawState(tileSize, new TileCache(0)),
    ...NO_MARGINS,
    keySwatch: () => null,
    redraw: (dr, ds, frame) => redrawLamps(module, dr, ds.tileSize, frame),
  };
}
