/**
 * Two switches tied on a board of lamps (`play.lamps`). The column of one slides
 * onto the other's, its arrows turning over on the way where the two go opposite
 * ways. A lamp whose arrows then point both ways lights whatever is set, and is
 * gone. After that a line joins the switch to the column it has moved to, with a
 * small ring on it where it goes the opposite way.
 */

import { COL_BACKGROUND } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { type LampsLayout, middle } from "./geometry.ts";
import { layoutOf } from "./input.ts";
import {
  isLit,
  type Lamp,
  otherSide,
  rootOf,
  shownLamps,
  switchOf,
  type Tie,
  tied,
  type Wire,
  wayOf,
  wireOf,
} from "./lamps.ts";
import { along, between, CANCELED, LIFTED, MET, SETTLED } from "./merge-time.ts";
import {
  arrowOn,
  COL_FAINT,
  COL_ROW,
  COL_TEXT,
  paintBulb,
  paintLamp,
  paintRow,
  paintWire,
} from "./row-draw.ts";
import { dealtLamps, lampsOf, tiesOf } from "./state.ts";

/** Each switch's column, and the lines from the switches tied to it. */
export function paintColumns(
  dr: GameDrawing,
  on: LampsLayout,
  switches: number,
  ties: readonly Tie[],
): void {
  const moved: { readonly x: number; readonly root: Wire }[] = [];
  for (let x = 0; x < switches; x++) {
    const root = rootOf(ties, wireOf(x, 1));
    if (switchOf(root) !== x) moved.push({ x, root });
    else {
      const { x: cx } = on.switchAt(x);
      dr.drawLine({ x: cx, y: on.top }, { x: cx, y: on.plate.y }, COL_FAINT, 1);
    }
  }
  for (const [k, { x, root }] of moved.entries()) {
    const y = Math.round(
      on.rowsEnd + ((on.plate.y - on.rowsEnd) * (k + 1)) / (moved.length + 1),
    );
    const from = { x: on.switchAt(switchOf(root)).x, y };
    const to = { x: on.switchAt(x).x, y };
    dr.drawLine(from, to, COL_ROW, 2);
    dr.drawLine(to, { x: to.x, y: on.plate.y }, COL_ROW, 2);
    dr.drawCircle(from, 3, COL_TEXT, COL_TEXT);
    if (wayOf(root) !== 1) dr.drawCircle(to, 4, COL_BACKGROUND, COL_TEXT);
  }
}

/** A row on its way: the arrows of the switch that goes are `slid` of the way to
 * the other's column, and any two that point opposite ways there are at `size`. */
function paintSliding(
  dr: GameDrawing,
  on: LampsLayout,
  box: ReturnType<LampsLayout["bulb"]> & object,
  lamp: Lamp,
  { tie, slid, size, values }: Slide,
): void {
  const at = middle(box);
  const goes = (s: Wire): boolean => switchOf(s) === switchOf(tie.gone);
  const [from, to] = [tie.gone, tie.kept].map((s) => on.switchAt(switchOf(s)).x);
  const place = (s: Wire): Point => ({
    x: goes(s) ? Math.round(from + (to - from) * slid) : on.switchAt(switchOf(s)).x,
    y: at.y,
  });
  const [left] = lamp.map(place).sort((p, q) => p.x - q.x);
  paintRow(dr, left, at, COL_ROW, 0);
  const landed = lamp.map((s) => tied([s], tie)[0]);
  for (const [k, s] of lamp.entries()) {
    const turns = goes(s) && wayOf(s) !== wayOf(landed[k]);
    const turned = turns ? Math.abs(1 - 2 * slid) : 1;
    const r =
      arrowOn(box) * turned * (landed.includes(otherSide(landed[k])) ? size : 1);
    const shape = turns && slid > 0.5 ? otherSide(s) : s;
    if (r >= 1) paintWire(dr, place(s), r, shape, values, isLit(values, lamp));
  }
  paintBulb(dr, box, lamp, values);
}

interface Slide {
  readonly tie: Tie;
  readonly slid: number;
  readonly size: number;
  readonly values: ArrayLike<number>;
}

/** The tie that `b` has and `a`, the board before it, has not. */
export function tieMade(a: FillBoard, b: FillBoard): Tie | null {
  const ties = tiesOf(b);
  return ties.length === tiesOf(a).length + 1 ? ties[ties.length - 1] : null;
}

/** The rows `time` seconds after `prev` had `tie` made on it, to leave `b`. */
export function paintTying(
  module: FillModule,
  dr: GameDrawing,
  ts: number,
  b: FillBoard,
  { prev, tie, time }: { prev: FillBoard; tie: Tie; time: number },
): void {
  const [was, on] = [layoutOf(module, prev, ts), layoutOf(module, b, ts)];
  const dealt = dealtLamps(module, b).length;
  const [before, after] = [lampsOf(module, prev), lampsOf(module, b)];
  const slide: Slide = {
    tie,
    slid: along(time, LIFTED, MET),
    size: 1 - along(time, MET, CANCELED),
    values: prev.values,
  };
  for (const i of shownLamps(before)) {
    const from = was.bulb(i);
    const to = on.bulb(i);
    if (from === null) continue;
    if (time < CANCELED) paintSliding(dr, on, from, before[i], slide);
    else if (to !== null) {
      const box = between(from, to, along(time, CANCELED, SETTLED));
      paintLamp(dr, on, box, after[i], b.values, i >= dealt);
    }
  }
}
