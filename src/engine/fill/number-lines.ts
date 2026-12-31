/**
 * The presses on a board of numbers' lines (`numbers.ts`): a line's header dragged to reorder the lines, a press between two lines that divides them, and marking a line done; and the note-taking view of the `Ui` those presses and the cells' own read.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  beginDrag,
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_UP,
  isCursorMove,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  MOD_SHFT,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import { beginSweep, endSweep, sweepTo } from "../input/target-verb.ts";
import type { NoteTakingUi } from "../mechanics/note-taking-cell.ts";
import type { FillBoard } from "./board.ts";
import type { DoneInput, DoneMove } from "./clues-done.ts";
import { type DividerMove, dividerAt } from "./dividers.ts";
import type { NumbersCx } from "./numbers/numbers.ts";
import { dragTo, labelAt, type ReorderMove, reorderUi, type Viewed } from "./order.ts";
import type { FillUi } from "./play.ts";

/** What a step of the input answers where the button is not its own, so the
 * next takes it: `null` is an answer, "nothing happened". */
export const PASS = "pass";

/** The note-taking cell's view of `ui`. A board without notes is never in
 * pencil mode and keeps no such field (`FillUi.pencilMode`), so its view
 * reads the mode as off and drops a write to it. */
export function noteTaking(ui: FillUi): NoteTakingUi {
  if (ui.pencilMode !== undefined) return ui as FillUi & NoteTakingUi;
  return {
    cursor: ui.cursor,
    get pencilMode() {
      return false;
    },
    set pencilMode(_on) {},
    get cursorFromKeyboard() {
      return ui.cursorFromKeyboard ?? false;
    },
    set cursorFromKeyboard(on) {
      ui.cursorFromKeyboard = on;
    },
  };
}

/** The line each place of the view `b` shows: an ordered board's input is
 * given its view (`order.ts`). */
function linesOf(b: FillBoard): Int32Array {
  const { lines } = b as Partial<Viewed>;
  if (lines === undefined) throw new Error("order: the input is given a view");
  return lines;
}

/** The input of a board in an order: a header drag, and Shift and an arrow,
 * which moves the cursor's column (left, right) or row (up, down) a place
 * along the order, rows and columns being one. */
export function reordering<D extends { readonly tileSize: number }>(
  cx: NumbersCx<D>,
  b: FillBoard,
  fillUi: FillUi,
  ds: D,
  p: Point,
  raw: number,
): ReorderMove | DividerMove | UiUpdate | null | typeof PASS {
  const button = stripModifiers(raw);
  if (!isCursorMove(button) || !(raw & MOD_SHFT))
    return headerDrag(cx, b, fillUi, ds, p, button);
  const ui = noteTaking(fillUi);
  // A hidden cursor is shown first, so the line it moves is seen.
  if (!ui.cursor.visible) {
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = true;
    return UI_UPDATE;
  }
  const rows = button === CURSOR_UP || button === CURSOR_DOWN;
  const from = rows ? ui.cursor.y : ui.cursor.x;
  const to = from + (button === CURSOR_LEFT || button === CURSOR_UP ? -1 : 1);
  if (to < 0 || to >= b.w) return null;
  return { type: "reorder", line: linesOf(b)[from], to };
}

/** A header drag: a press on a label starts it, a drag carries the line
 * along, and its release moves the line there; a release where it never moved
 * is a press between two labels, which toggles the divider there. */
function headerDrag<D extends { readonly tileSize: number }>(
  { origin, gap, dividers }: NumbersCx<D>,
  b: FillBoard,
  ui: FillUi,
  ds: D,
  p: Point,
  button: number,
): ReorderMove | DividerMove | UiUpdate | null | typeof PASS {
  const ts = ds.tileSize;
  const o = origin(ts, b);
  const pitch = ts + gap(ts);
  const kept = reorderUi.of(ui);
  const { drag } = kept;
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const label = labelAt(b.w, o, pitch, p);
    if (label === null) return PASS;
    const { place, rows } = label;
    kept.drag = beginDrag({ line: linesOf(b)[place], rows, to: place }, p, button);
    return UI_UPDATE;
  }
  if (drag === null) return PASS;
  if (isMouseDrag(button)) {
    dragTo(drag, b.w, o, pitch, p);
    return UI_UPDATE;
  }
  if (!isMouseRelease(button)) return PASS;
  kept.drag = null;
  // One the engine ended does nothing, its click included.
  if (!drag.live) return UI_UPDATE;
  if (drag.dragged) return { type: "reorder", line: drag.of.line, to: drag.of.to };
  const press = { x: drag.sx, y: drag.sy };
  return (dividers ? dividerAt(b, o, pitch, press) : null) ?? UI_UPDATE;
}

/** A press of either button on a divider rules it. */
export function dividerPress<D extends { readonly tileSize: number }>(
  { origin, gap, dividers }: NumbersCx<D>,
  b: FillBoard,
  ds: D,
  p: Point,
  button: number,
): ReturnType<typeof dividerAt> | null {
  if (!dividers || (button !== LEFT_BUTTON && button !== RIGHT_BUTTON)) return null;
  const ts = ds.tileSize;
  return dividerAt(b, origin(ts, b), ts + gap(ts), p);
}

/** The done mark's input: a press on a clue marks it done, and a drag on
 * marks those that looked the same; a Shift or Ctrl arrow is the mark's
 * alone, and moves no cursor. */
export function markingDone<D>(
  marks: DoneInput<D>,
  b: FillBoard,
  fillUi: FillUi,
  ds: D,
  p: Point,
  raw: number,
): DoneMove | UiUpdate | null | typeof PASS {
  const button = stripModifiers(raw);
  if (isMouseDrag(button)) return sweepTo(marks.verbs, b, fillUi, ds, p);
  if (isMouseRelease(button)) {
    endSweep(fillUi);
    return null;
  }
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const clue = marks.verbs.geometry.pointerTarget(b, ds, p, fillUi);
    if (clue !== null) {
      beginSweep(marks.verbs, b, fillUi, clue, { button, at: p, applied: true });
      return clue;
    }
  }
  if (!marks.isKey(raw)) return PASS;
  // A hidden cursor is shown first, so the clue it marks is seen.
  const ui = noteTaking(fillUi);
  if (!ui.cursor.visible) {
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = true;
    return UI_UPDATE;
  }
  return marks.keyed(b, fillUi, raw);
}
