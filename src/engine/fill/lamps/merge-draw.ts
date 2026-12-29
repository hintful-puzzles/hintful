/**
 * Two lamps combined on a board of lamps (`play.lamps`), shown as what it is:
 * their rows lift off, slide onto the row of the note, and the two arrows that
 * point opposite ways at one switch meet there and shrink to nothing. What is
 * left is the note. The rows it hides are gone by then, and the others close up.
 */

import { COL_BACKGROUND } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline } from "../../render/draw.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { FillFrame } from "../render.ts";
import { type LampsLayout, middle } from "./geometry.ts";
import { layoutOf } from "./input.ts";
import { type Lamp, shownLamps, switchOf } from "./lamps.ts";
import {
  arrowOn,
  COL_ROW,
  COL_TEXT,
  paintBulb,
  paintLamp,
  paintRow,
  paintWire,
} from "./row-draw.ts";
import { dealtLamps, lampsOf, pairOf } from "./state.ts";

/** The seconds by which the rows have lifted, met, lost the two arrows, and
 * settled. */
const LIFTED = 0.2;
const MET = 0.7;
const CANCELED = 1.05;
const SETTLED = 1.3;

/** The note that `b` has and `a`, the board before it, has not. */
function noteMade(module: FillModule, a: FillBoard, b: FillBoard): Lamp | null {
  const lamps = lampsOf(module, b);
  return lamps.length === lampsOf(module, a).length + 1
    ? lamps[lamps.length - 1]
    : null;
}

/** How long the move from `a` to `b` takes to show: none is waited for but a note
 * made, and one undone goes at once. */
export const mergeLength = (module: FillModule, a: FillBoard, b: FillBoard): number =>
  noteMade(module, a, b) === null ? 0 : SETTLED;

/** A merge as it stands `time` seconds in, from the board `prev`. */
interface Merge {
  readonly prev: FillBoard;
  readonly pair: readonly [number, number];
  readonly time: number;
}

export function mergeAt(
  module: FillModule,
  { state, prev, dir, animTime }: FillFrame,
): Merge | null {
  if (prev === null || dir < 0 || animTime >= SETTLED) return null;
  const note = noteMade(module, prev, state);
  const pair = note === null ? null : pairOf(note);
  return pair === null ? null : { prev, pair, time: animTime };
}

/** How far `time` is from `from` to `to`, 0 to 1, slow at both ends. */
function along(time: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

const between = (a: Rect, b: Rect, t: number): Rect => ({
  ...b,
  y: Math.round(a.y + (b.y - a.y) * t),
});

/** The rows on their way, each on a card, with the arrows not in `note` at `size`
 * of their own. */
function paintCards(
  dr: GameDrawing,
  on: LampsLayout,
  rows: readonly { readonly lamp: Lamp; readonly box: Rect }[],
  note: Lamp,
  size: number,
  values: ArrayLike<number>,
): void {
  const { x } = on.plate;
  const card = (box: Rect): Rect => ({ ...box, x, w: box.x + box.w - x });
  for (const { box } of rows) dr.drawRect(card(box), COL_BACKGROUND);
  const wire = (box: Rect, s: number): Point => ({
    x: on.switchAt(switchOf(s)).x,
    y: middle(box).y,
  });
  for (const { lamp, box } of rows)
    paintRow(dr, wire(box, lamp[0]), middle(box), COL_ROW, 0);
  for (const { lamp, box } of rows) {
    for (const s of lamp) {
      const r = arrowOn(box) * (note.includes(s) ? 1 : size);
      if (r >= 1) paintWire(dr, wire(box, s), r, s, values);
    }
    paintBulb(dr, box, lamp, values);
  }
  for (const { box } of rows) drawThickRectOutline(dr, card(box), 2, COL_TEXT);
}

export function paintMerge(
  module: FillModule,
  dr: GameDrawing,
  ts: number,
  b: FillBoard,
  { prev, pair, time }: Merge,
): void {
  const [was, on] = [layoutOf(module, prev, ts), layoutOf(module, b, ts)];
  const lamps = lampsOf(module, b);
  const dealt = dealtLamps(module, b).length;
  const made = lamps.length - 1;
  const home = on.bulb(made);
  if (home === null) throw new Error("lamps: a note made is not shown");
  const closed = along(time, CANCELED, SETTLED);
  // The rows that stay, closing up at the end.
  for (const i of shownLamps(lampsOf(module, prev))) {
    const from = was.bulb(i);
    const to = on.bulb(i);
    if (from === null || (to === null && time >= CANCELED)) continue;
    const box = to === null ? from : between(from, to, closed);
    if (to === null && pair.includes(i)) continue;
    paintLamp(dr, on, box, lamps[i], b.values, i >= dealt);
  }
  if (time >= CANCELED) {
    paintLamp(dr, on, home, lamps[made], b.values, true);
    return;
  }
  const slid = along(time, LIFTED, MET);
  const rows = pair.map((i) => ({
    lamp: lamps[i],
    box: between(was.bulb(i) ?? home, home, slid),
  }));
  paintCards(dr, on, rows, lamps[made], 1 - along(time, MET, CANCELED), b.values);
}
