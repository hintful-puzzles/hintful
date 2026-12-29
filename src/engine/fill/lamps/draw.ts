/**
 * A board of lamps (`play.lamps`): a row to a lamp, an arrow where it is wired
 * to a switch, pointing the way that makes the wire live, and Light Up's bulb at
 * its end; the switches on a plate beneath, each under its arrows. A live wire's
 * arrow is filled, a dead one's struck through, and a lamp with no wire left is
 * crossed. A lamp the player penciled in has a dashed row. No state is told by
 * color alone. Two lamps combined slide into the note they make
 * (`merge-draw.ts`).
 *
 * A switch changes every row, so every frame is painted whole.
 */

import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline } from "../../render/draw.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { WIN_NONE, winSlot } from "../../render/win-wave.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { paramSpaceOf } from "../board.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillFrame, FillRender } from "../render.ts";
import { type LampsLayout, lampsLayout, middle, rowOf } from "./geometry.ts";
import { LAMP, SIDE_OF } from "./hint.ts";
import { lampsFrom, layoutOf } from "./input.ts";
import { isLit, isLive, noteOf, shownLamps, UP, wayOf, wireOf } from "./lamps.ts";
import { mergeAt, paintMerge } from "./merge-draw.ts";
import {
  COL_BASE,
  COL_BULB,
  COL_DOWN,
  COL_FAINT,
  COL_PLATE,
  COL_RIM,
  COL_TEXT,
  COL_UP,
  lampsPalette,
  paintLamp,
  sideColor,
  triangle,
} from "./row-draw.ts";
import { dealtLamps, lampsOf } from "./state.ts";
import { lampsUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 44;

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

/** Every lamp shown, `picked` ringed, those that make a note with it dotted, and
 * the row of the one `saidBy` names outlined. */
function paintLamps(
  module: FillModule,
  dr: GameDrawing,
  on: LampsLayout,
  b: FillBoard,
  { picked, saidBy }: { readonly picked: number; readonly saidBy: number },
): void {
  const lamps = lampsOf(module, b);
  const dealt = dealtLamps(module, b).length;
  for (const i of shownLamps(lamps)) {
    const box = on.bulb(i);
    if (box === null) continue;
    paintLamp(dr, on, box, lamps[i], b.values, i >= dealt);
    const at = middle(box);
    if (i === picked)
      for (const k of [0, 1, 2])
        dr.drawCircle(at, Math.round(box.h * 0.43) + k, -1, COL_TEXT);
    if (picked >= 0 && !isLit(b.values, lamps[i]) && noteOf(lamps, picked, i) !== null)
      paintDots(dr, at, box.h * 0.45);
  }
  const said = on.bulb(saidBy);
  if (said !== null) drawThickRectOutline(dr, rowOf(on, said), 3, COL_TEXT);
}

function redrawLamps(
  module: FillModule,
  dr: GameDrawing,
  ts: number,
  frame: FillFrame,
): void {
  const { state: b, ui, flash, hint, mistakes } = frame;
  const on = layoutOf(module, b, ts);
  const board = { x: 0, y: 0, ...on.size };
  dr.drawRect(board, COL_BACKGROUND);
  for (let x = 0; x < b.values.length; x++) {
    const { x: cx } = on.switchAt(x);
    dr.drawLine({ x: cx, y: on.top }, { x: cx, y: on.plate.y }, COL_FAINT, 1);
  }
  const merge = mergeAt(module, frame);
  if (merge === null) paintLamps(module, dr, on, b, lampsUi.of(ui));
  else paintMerge(module, dr, ts, b, merge);
  dr.drawRect(on.plate, COL_PLATE);
  const wrong = new Set((mistakes ?? []).map((m) => m.cell));
  for (let x = 0; x < b.values.length; x++) {
    const lit = flash.win(x);
    const up = on.side(wireOf(x, UP));
    if (lit !== WIN_NONE) dr.drawRect({ ...up, h: 2 * up.h }, winSlot(lit));
    paintSwitch(dr, on, x, b.values, wrong.has(x));
  }
  drawThickRectOutline(dr, on.plate, 1, COL_RIM);
  // The rows a step marks are on their way while two lamps are combined.
  if (merge === null) paintMarks(dr, on, stepMarks(hint));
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
    if (box !== null) outline(rowOf(on, box));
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
