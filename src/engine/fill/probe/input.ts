/**
 * The input of a probed clue kind (`probe.ts`): a press on a slot probes it,
 * or lights it while held where it is already revealed, the right button marks
 * the slot's whole line, and the keyboard's cursor walks the slots round the
 * grid, a square beyond each line's end. Where the board is checked, the
 * rim's top left corner is its button while the check is offered.
 */

import { fromCoord } from "../../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import { slotAt, slotPoint } from "../slots.ts";
import { offersCheck } from "./check.ts";
import { opensCells, probedList } from "./probe.ts";

/** The Controls paragraph's sentence about a board's check. */
export const CHECK_SAYS =
  "Once your marks break no rule, a button shows in the top left corner: " +
  "press it to check your answer.";

export type ProbeInput<D> = (
  b: FillBoard,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
) => Edit | UiUpdate | null | "pass";

/** An arrow from the cursor, on slot `at` or not: round the rim, onto a
 * corner `isButton` allows, and onto the grid where the board's own keys take
 * over. */
function stepped(
  b: FillBoard,
  ui: FillUi,
  button: number,
  at: number,
  isButton: (b: FillBoard, x: number, y: number) => boolean,
): UiUpdate | "pass" {
  const { x, y } = ui.cursor;
  const delta = cursorDelta(button);
  if (delta === null) return "pass";
  const to = { x: x + delta.dx, y: y + delta.dy };
  const onGrid = to.x >= 0 && to.x < b.w && to.y >= 0 && to.y < b.h;
  // A step within the grid is the board's own, strokes and all.
  if (onGrid && at < 0) return "pass";
  // Past the rim, and at its corners but the button's, the cursor stays.
  if (onGrid || slotAt(b.w, b.h, to.x, to.y) >= 0 || isButton(b, to.x, to.y))
    Object.assign(ui.cursor, to);
  ui.cursor.visible = true;
  return UI_UPDATE;
}

/** The right button's value on every open square of slot `s`'s line, or where
 * none is open, off every square holding it. */
function lineMarked(module: FillModule, b: FillBoard, s: number): Edit | null {
  const v = module.play?.secondary;
  if (v === undefined) return null;
  const { x, y } = slotPoint(b.w, b.h, s);
  const line =
    y < 0 || y >= b.h
      ? Array.from({ length: b.h }, (_, row) => row * b.w + x)
      : Array.from({ length: b.w }, (_, column) => y * b.w + column);
  const cells = line.filter((c) => !b.fixed[c]);
  const open = cells.filter((c) => b.values[c] === 0);
  const set =
    open.length > 0
      ? open.flatMap((c) => [c, v])
      : cells.filter((c) => b.values[c] === v).flatMap((c) => [c, 0]);
  return set.length > 0 ? { set } : null;
}

export function probeInput<D extends { readonly tileSize: number }>(
  module: FillModule,
  origin: (tileSize: number, board: FillBoard) => number,
  gap: (tileSize: number) => number,
): ProbeInput<D> | null {
  const { probed } = module;
  // A board opened a square at a time takes its probes on its squares, which
  // are the buttons' own (`buttons.ts`).
  // One probed by rows has no slot to press.
  if (probed === undefined || opensCells(probed) || probed.row !== undefined)
    return null;
  const probeAt = (b: FillBoard, s: number): Edit | UiUpdate =>
    probedList(probed, b).byAt[s] >= 0 ? UI_UPDATE : { probe: [s] };
  const isButton = (b: FillBoard, x: number, y: number): boolean =>
    x === -1 && y === -1 && offersCheck(module, b);
  const markLine = (b: FillBoard, s: number) => lineMarked(module, b, s);
  const input: ProbeInput<D> = (b, ui, ds, p, raw) => {
    const button = stripModifiers(raw);
    // The slot the pointer holds is let go by its release.
    if (ui.lit !== undefined && (isMouseDrag(button) || isMouseRelease(button))) {
      if (isMouseDrag(button)) return null;
      delete ui.lit;
      return UI_UPDATE;
    }
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
      const ts = ds.tileSize;
      const pitch = ts + gap(ts);
      const border = origin(ts, b);
      const x = fromCoord(p.x, pitch, border);
      const y = fromCoord(p.y, pitch, border);
      return pressed(b, ui, { x, y }, button);
    }
    const { x, y } = ui.cursor;
    const at = slotAt(b.w, b.h, x, y);
    if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
      if (!ui.cursor.visible) return "pass";
      if (button === CURSOR_SELECT && isButton(b, x, y)) return { check: [] };
      if (at < 0) return "pass";
      return button === CURSOR_SELECT ? probeAt(b, at) : markLine(b, at);
    }
    return stepped(b, ui, button, at, isButton);
  };
  /** A press at square `(x, y)`: the left button on the check button checks,
   * on a slot probes it and holds it lit; the right marks the slot's line. */
  const pressed = (
    b: FillBoard,
    ui: FillUi,
    { x, y }: Point,
    button: number,
  ): Edit | UiUpdate | "pass" | null => {
    if (button === LEFT_BUTTON && isButton(b, x, y)) {
      ui.cursor.visible = false;
      return { check: [] };
    }
    const s = slotAt(b.w, b.h, x, y);
    if (s < 0) return "pass";
    ui.cursor.visible = false;
    if (button === RIGHT_BUTTON) return markLine(b, s);
    ui.lit = s;
    return probeAt(b, s);
  };
  return input;
}
