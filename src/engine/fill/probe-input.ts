/**
 * The input of a probed clue kind (`probe.ts`): a press on a slot probes it,
 * or lights it while held where it is already revealed, and the keyboard's
 * cursor walks the slots round the grid, a square beyond each line's end.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_SELECT,
  cursorDelta,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import type { Clues, FillBoard, FillModule } from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";
import { probedList } from "./probe.ts";
import { slotAt } from "./slots.ts";

export type ProbeInput<C, D> = (
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
) => Edit | UiUpdate | null | "pass";

export function probeInput<C extends Clues<C>, D extends { readonly tileSize: number }>(
  module: FillModule<C>,
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number,
): ProbeInput<C, D> | null {
  const { probed } = module;
  if (probed === undefined) return null;
  const probeAt = (b: FillBoard<C>, s: number): Edit | UiUpdate =>
    probedList(probed, b).byAt[s] >= 0 ? UI_UPDATE : { probe: [s] };
  return (b, ui, ds, p, raw) => {
    const button = stripModifiers(raw);
    // The slot the pointer holds is let go by its release.
    if (ui.lit !== undefined && (isMouseDrag(button) || isMouseRelease(button))) {
      if (isMouseDrag(button)) return null;
      delete ui.lit;
      return UI_UPDATE;
    }
    if (button === LEFT_BUTTON) {
      const ts = ds.tileSize;
      const pitch = ts + gap(ts);
      const border = origin(ts, b);
      const s = slotAt(
        b.w,
        b.h,
        fromCoord(p.x, pitch, border),
        fromCoord(p.y, pitch, border),
      );
      if (s < 0) return "pass";
      ui.lit = s;
      ui.cursor.visible = false;
      return probeAt(b, s);
    }
    const { x, y } = ui.cursor;
    const at = slotAt(b.w, b.h, x, y);
    if (button === CURSOR_SELECT)
      return at >= 0 && ui.cursor.visible ? probeAt(b, at) : "pass";
    const delta = cursorDelta(button);
    if (delta === null) return "pass";
    const to = { x: x + delta.dx, y: y + delta.dy };
    const onGrid = to.x >= 0 && to.x < b.w && to.y >= 0 && to.y < b.h;
    // A step within the grid is the board's own, strokes and all.
    if (onGrid && at < 0) return "pass";
    // Past the rim, and at its corners, the cursor stays.
    if (onGrid || slotAt(b.w, b.h, to.x, to.y) >= 0) Object.assign(ui.cursor, to);
    ui.cursor.visible = true;
    return UI_UPDATE;
  };
}
