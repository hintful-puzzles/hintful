/**
 * A board of numbers' selection as it is played and drawn (`play.select`,
 * `select.ts`): a drag that draws a shape from the selected cell, or one that
 * gathers whichever cells the player passes over, with the keyboard's way to
 * gather them; and the value typed into what is selected.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  ESCAPE,
  isMouseDrag,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { sweepOpen } from "../../input/target-verb.ts";
import {
  noOpEntryResult,
  releaseHighlightAfterEntry,
} from "../../mechanics/note-taking-cell.ts";
import type { FillBoard } from "../board.ts";
import { extraSlot, type FillExtra } from "../extra.ts";
import type { FillPlay, FillUi } from "../play.ts";
import {
  type SelectShape,
  selectedCells,
  selectionMove,
  typedCells,
} from "../select.ts";
import {
  noteTaking,
  PASS,
  type TypedAnswer,
  type TypedEntry,
  type TypedExtra,
  type TypedPress,
} from "../typed-extra.ts";

/** What a selection keeps in the `Ui`: the cells selected, a drawn shape's the
 * cursor's first, none where the selection is the cursor's cell alone; and
 * whether each cell the cursor moves onto joins a gathered one (Enter's
 * keyboard drag). */
export const selectUi = extraSlot<{ cells: readonly number[]; sweep: boolean }>(
  "select",
);

/** The cell the cursor is on. */
const cursorCell = (b: FillBoard, { cursor }: FillUi): number =>
  cursor.y * b.w + cursor.x;

/** Value `n` typed into the whole of a selection the cursor's cell `c` is in,
 * or into a gathered one wherever the cursor is, one cell of it or many,
 * which the value ends. */
function typedInto(
  shape: SelectShape,
  { b, ui: fillUi, c, n, holds }: TypedEntry,
): TypedAnswer {
  const kept = selectUi.of(fillUi);
  const ui = noteTaking(fillUi);
  const cells = typedCells(shape, c, kept.cells);
  const whole = shape === "any" && kept.cells.length > 0;
  if (cells.length === 1 && !whole) return PASS;
  const auto = fillUi.autoPencil ?? false;
  const made = selectionMove(b, cells, n, ui.pencilMode, auto, holds);
  if (made === null) return null;
  if (whole) Object.assign(kept, { cells: [], sweep: false });
  if (made === "same") return noOpEntryResult(ui);
  releaseHighlightAfterEntry(ui);
  return made;
}

/** A drawn selection (`diagonal`): a press starts it afresh, a drag from the
 * cell it selected for typing selects the shape to where the pointer is, and
 * an arrow ends it. */
const drawn = (shape: Exclude<SelectShape, "any">): TypedExtra => ({
  interpret({ b, ui: fillUi, button, at }) {
    const ui = noteTaking(fillUi);
    const kept = selectUi.of(fillUi);
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) kept.cells = [];
    if (!isMouseDrag(button) || sweepOpen(fillUi)) return PASS;
    if (!ui.cursor.visible || ui.pencilMode) return null;
    const to = at();
    kept.cells = selectedCells(
      shape,
      b.w,
      cursorCell(b, fillUi),
      to === null ? null : to.y * b.w + to.x,
    );
    return UI_UPDATE;
  },
  cursorMoved(_b, ui) {
    selectUi.of(ui).cells = [];
  },
  typed: (entry) => typedInto(shape, entry),
});

const RIGHT: readonly number[] = [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];

/** Adds cell `c` to a gathered selection. A given joins none. */
function gather(b: FillBoard, ui: FillUi, c: number): void {
  const kept = selectUi.of(ui);
  if (b.fixed[c] === 0 && !kept.cells.includes(c)) kept.cells = [...kept.cells, c];
}

/** Lets a gathered selection go, saying whether there was one. */
function release(ui: FillUi): boolean {
  const kept = selectUi.of(ui);
  const held = kept.cells.length > 0 || kept.sweep;
  Object.assign(kept, { cells: [], sweep: false });
  return held;
}

/** A drag of the pointer onto one more cell of a gathered selection. */
function gatheredBy({ b, ui, at }: TypedPress): UiUpdate | null {
  const to = at();
  if (to === null) return null;
  const c = to.y * b.w + to.x;
  if (b.fixed[c] !== 0) return null;
  // The cell the press selected is the drag's first.
  if (selectUi.of(ui).cells.length === 0 && ui.cursor.visible)
    gather(b, ui, cursorCell(b, ui));
  gather(b, ui, c);
  Object.assign(ui.cursor, { x: to.x, y: to.y, visible: true });
  return UI_UPDATE;
}

/** Enter and Space, the first press of either showing the cursor. */
function gatheringKey(b: FillBoard, ui: FillUi, button: number): UiUpdate {
  const shown = ui.cursor.visible;
  ui.cursor.visible = true;
  ui.cursorFromKeyboard = true;
  if (!shown) return UI_UPDATE;
  const kept = selectUi.of(ui);
  const c = cursorCell(b, ui);
  if (button === CURSOR_SELECT) {
    kept.sweep = !kept.sweep;
    if (kept.sweep) gather(b, ui, c);
    return UI_UPDATE;
  }
  kept.sweep = false;
  if (kept.cells.includes(c)) kept.cells = kept.cells.filter((x) => x !== c);
  else gather(b, ui, c);
  return UI_UPDATE;
}

/** A gathered selection (`any`): a press starts afresh, a drag adds each
 * cell it passes over, Enter starts and ends the keyboard's drag, Space adds
 * or takes away the cursor's cell and Escape lets all go. */
const gathered = (notes: boolean): TypedExtra => ({
  interpret(press) {
    const { b, ui, button } = press;
    // With no notes to take, the right button has no action of its own: the
    // board declares `ignoresSecondaryButton`, so the midend hands a right
    // press on as a left one.
    if (!notes && RIGHT.includes(button)) return null;
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
      release(ui);
      return PASS;
    }
    if (button === ESCAPE) return release(ui) ? UI_UPDATE : PASS;
    if (isMouseDrag(button) && !sweepOpen(ui)) return gatheredBy(press);
    if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
      return gatheringKey(b, ui, button);
    return PASS;
  },
  cursorMoved(b, ui, moved) {
    if (selectUi.of(ui).sweep && moved) gather(b, ui, cursorCell(b, ui));
  },
  typed: (entry) => typedInto("any", entry),
});

/** The cells highlighted as selected: a gathered selection's whether or not
 * the cursor shows, a drawn one's while the cursor is on its first. */
function chosen(play: FillPlay, b: FillBoard, ui: FillUi): readonly number[] {
  const cells = selectUi.peek(ui).cells ?? [];
  if (play.select === "any") return cells;
  if (!ui.cursor.visible) return [];
  return typedCells(play.select ?? null, cursorCell(b, ui), cells);
}

export const select: FillExtra = {
  has: (play) => play.select !== undefined,
  start: (ui) => {
    selectUi.put(ui, { cells: [], sweep: false });
  },
  // A move ends a gathered selection, an undo's or a hint's too.
  changed(ui, play) {
    if (play.select === "any") release(ui);
  },
  typed({ play }) {
    const shape = play?.select;
    if (shape === undefined) return {};
    return shape === "any" ? gathered(play?.notes === true) : drawn(shape);
  },
  drawn: ({ play }) => ({
    chosen: (b, ui) => chosen(play, b, ui),
    ...(play.select === "any" ? { apart: true } : {}),
  }),
  dragsHeld: (play) => play.select === "any",
};
