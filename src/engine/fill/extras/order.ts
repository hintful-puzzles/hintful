/**
 * A display order of a square board's lines (`play.order`): on a board whose
 * rows and columns stand for the same things (upstream Group's elements),
 * the player drags a line's label to move that row and the same column
 * together, or moves the cursor's with Shift and an arrow, to line up what
 * belongs together. The board keeps the order, the line drawn at each place,
 * and every value stays on its own line; what the player sees and touches is
 * its view (`view.ts`).
 */

import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  beginDrag,
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_UP,
  type GridDrag,
  isCursorMove,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  liveDrag,
  MOD_SHFT,
  RIGHT_BUTTON,
} from "../../input/pointer.ts";
import type { FillBoard } from "../board.ts";
import { extraSlot, type FillExtra } from "../extra.ts";
import { shownLine } from "../lines.ts";
import type { FillUi } from "../play.ts";
import { boardSlot, type ExtraPart, layerPlayed } from "../state.ts";
import {
  PASS,
  showsCursor,
  type TypedAnswer,
  type TypedPress,
} from "../typed-extra.ts";
import { dividerAt, dividersSlot } from "./dividers.ts";
import { selectUi } from "./select.ts";

/** The line drawn at each place, rows and columns alike. The view of a board
 * drawn in its order has none. */
export const orderSlot = boardSlot<Int32Array>("order");

/** Moves line `line` of the board, its row and its column, to place `to`. */
export interface ReorderMove {
  readonly type: "reorder";
  readonly line: number;
  readonly to: number;
}

/** A header drag the player has under way, in pixels: the board's line whose
 * label they pressed, along the rows or the columns, the place it was at, and
 * the place the pointer is over. It is dragged once that is another than the
 * press's. */
type ReorderDrag = GridDrag<{
  readonly line: number;
  readonly rows: boolean;
  readonly from: number;
  to: number;
}>;

/** What the order keeps in the `Ui`: the header drag under way. */
const reorderUi = extraSlot<{ drag: ReorderDrag | null }>("reorder");

function isReorderShaped(move: unknown): move is ReorderMove {
  if (typeof move !== "object" || move === null) return false;
  const m = move as Partial<Record<keyof ReorderMove, unknown>>;
  return m.type === "reorder" && Number.isInteger(m.line) && Number.isInteger(m.to);
}

/** `order` with line `line` taken out and put back at place `to`. */
function movedIn(order: ArrayLike<number>, line: number, to: number): Int32Array {
  const rest = Array.from(order).filter((l) => l !== line);
  rest.splice(to, 0, line);
  return Int32Array.from(rest);
}

/** The board after `move`: its line at the place asked, and each divider
 * whose two lines it parted taken away, as upstream Group's. */
function applyReorder(board: FillBoard, move: ReorderMove): FillBoard {
  const order = orderSlot.peek(board);
  const n = order?.length ?? 0;
  if (order === null || [move.line, move.to].some((v) => v < 0 || v >= n))
    throw new Error(`reorder: no line ${move.line} or place ${move.to}`);
  const next = movedIn(order, move.line, move.to);
  const reordered = orderSlot.put(board, next);
  const dividers = dividersSlot.peek(board)?.slice();
  if (dividers === undefined) return reordered;
  next.forEach((l, i) => {
    if (dividers[l] !== (i + 1 < n ? next[i + 1] : -1)) dividers[l] = -1;
  });
  return dividersSlot.put(reordered, dividers);
}

export const orderPart: ExtraPart<Int32Array, ReorderMove> = {
  name: "order",
  claims: (module) => module.play?.order === true,
  fresh: (_module, _sp, board) => Int32Array.from({ length: board.w }, (_, i) => i),
  played: layerPlayed("order"),
  asDealt: (order) => order.map((_, i) => i),
  // A view is never permuted again.
  viewed: () => null,
  move: { shaped: isReorderShaped, apply: applyReorder },
};

/** The place of the label a press at `p` lands on, on a board `n` lines
 * across whose first cell lies `origin` in from the canvas's top and left, a
 * cell every `pitch`, and whether it heads a row; `null` off the labels. */
function labelAt(
  n: number,
  { origin, pitch, p }: TypedPress,
): { readonly place: number; readonly rows: boolean } | null {
  const along = (v: number) => v >= origin && v < origin + n * pitch;
  const place = (v: number) => Math.floor((v - origin) / pitch);
  if (p.y < origin && along(p.x)) return { place: place(p.x), rows: false };
  if (p.x < origin && along(p.y)) return { place: place(p.y), rows: true };
  return null;
}

/** The header drag's next frame: the place the pointer is over along the
 * drag's lines, where it is over one. */
function dragTo(drag: ReorderDrag, n: number, { origin, pitch, p }: TypedPress): void {
  const place = Math.floor(((drag.of.rows ? p.y : p.x) - origin) / pitch);
  if (place < 0 || place >= n || place === drag.of.to) return;
  drag.of.to = place;
  drag.dragged = true;
}

/** A header drag: a press on a label starts it, a drag carries the line
 * along, and its release moves the line there; a release where it never moved
 * is a press between two labels, which toggles the divider there. */
function headerDrag(press: TypedPress): TypedAnswer {
  const { b, ui, p, button, origin, pitch } = press;
  const kept = reorderUi.of(ui);
  const { drag } = kept;
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const label = labelAt(b.w, press);
    if (label === null) return PASS;
    const { place, rows } = label;
    const of = { line: shownLine(b, place), rows, from: place, to: place };
    kept.drag = beginDrag(of, p, button);
    return UI_UPDATE;
  }
  if (drag === null) return PASS;
  if (isMouseDrag(button)) {
    dragTo(drag, b.w, press);
    return UI_UPDATE;
  }
  if (!isMouseRelease(button)) return PASS;
  kept.drag = null;
  // One the engine ended does nothing, its click included.
  if (!drag.live) return UI_UPDATE;
  const { line, from, to } = drag.of;
  // A line put back at its own place moves nothing.
  if (drag.dragged) return to === from ? UI_UPDATE : { type: "reorder", line, to };
  return dividerAt(b, origin, pitch, { x: drag.sx, y: drag.sy }) ?? UI_UPDATE;
}

/** The input of a board in an order: a header drag, and Shift and an arrow,
 * which moves the cursor's column (left, right) or row (up, down) a place
 * along the order, rows and columns being one. */
function interpret(press: TypedPress): TypedAnswer {
  const { b, ui, raw, button } = press;
  if (!isCursorMove(button) || !(raw & MOD_SHFT)) return headerDrag(press);
  if (showsCursor(ui)) return UI_UPDATE;
  const rows = button === CURSOR_UP || button === CURSOR_DOWN;
  const from = rows ? ui.cursor.y : ui.cursor.x;
  const to = from + (button === CURSOR_LEFT || button === CURSOR_UP ? -1 : 1);
  if (to < 0 || to >= b.w) return null;
  return { type: "reorder", line: shownLine(b, from), to };
}

/** The cells of the view the live header drag carries: the dragged line's at
 * the place it is over. */
function draggedCells(ui: FillUi, w: number): number[] {
  const drag = liveDrag(reorderUi.peek(ui).drag);
  if (drag === null || !drag.dragged) return [];
  const { rows, to } = drag.of;
  return Array.from({ length: w }, (_, i) => (rows ? to * w + i : i * w + to));
}

/** The order the board is drawn in, while `ui`'s header drag is live with the
 * dragged line at the place the pointer is over. */
function linesOf(board: FillBoard, ui: FillUi): Int32Array {
  const order = orderSlot.of(board);
  const drag = liveDrag(reorderUi.peek(ui).drag);
  return drag === null ? order : movedIn(order, drag.of.line, drag.of.to);
}

/** Where the last change moved the lines, keeps the cursor on its row and
 * column wherever they went, and ends a selection and a header drag. */
function followOrder(ui: FillUi, old: FillBoard | null, b: FillBoard): void {
  if (old === null) return;
  const before = orderSlot.of(old);
  const after = orderSlot.of(b);
  if (before.every((l, i) => l === after[i])) return;
  const followed = (place: number) => after.indexOf(before[place]);
  Object.assign(ui.cursor, {
    x: followed(ui.cursor.x),
    y: followed(ui.cursor.y),
  } satisfies Point);
  if (selectUi.peek(ui).cells !== undefined) selectUi.of(ui).cells = [];
  reorderUi.of(ui).drag = null;
}

export const reorder: FillExtra = {
  has: (play) => play.order === true,
  start: (ui) => {
    reorderUi.put(ui, { drag: null });
  },
  changed: (ui, _play, old, b) => followOrder(ui, old, b),
  lines: linesOf,
  typed: () => ({ interpret }),
  drawn: () => ({ chosen: (b, ui) => draggedCells(ui, b.w) }),
};
