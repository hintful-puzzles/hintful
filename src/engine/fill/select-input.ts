/**
 * A board of numbers' selection input (`play.select`, `select.ts`): a drag
 * that draws a shape from the selected cell, or one that gathers whichever
 * cells the player passes over, with the keyboard's way to gather them.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  ESCAPE,
  isMouseDrag,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { sweepOpen } from "../input/target-verb.ts";
import type { NoteTakingUi } from "../mechanics/note-taking-cell.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { FillUi } from "./play.ts";
import { PASS } from "./pointing.ts";
import { type SelectShape, selectedCells } from "./select.ts";

/** A board of numbers' selection, as its input reaches it. */
export interface SelectionInput<C, D> {
  /** The Ui update `button` makes, `null` where it is taken and changes
   * nothing, or `PASS` where it is not the selection's. */
  interpret(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): UiUpdate | null | typeof PASS;
  /** What an arrow does to the selection, the cursor having moved or not. */
  cursorMoved(b: FillBoard<C>, ui: FillUi, moved: boolean): void;
}

/** A drawn selection (`diagonal`): a press starts it afresh, a drag from the
 * cell it selected for typing selects the shape to where the pointer is, and
 * an arrow ends it. */
function drawn<C, D>(
  shape: Exclude<SelectShape, "any">,
  cellAt: (b: FillBoard<C>, ds: D, p: Point, ui: NoteTakingUi) => Point | null,
  noteTaking: (ui: FillUi) => NoteTakingUi,
): SelectionInput<C, D> {
  return {
    interpret(b, fillUi, ds, p, button) {
      const ui = noteTaking(fillUi);
      if (button === LEFT_BUTTON || button === RIGHT_BUTTON) fillUi.selected = [];
      if (!isMouseDrag(button) || sweepOpen(fillUi)) return PASS;
      if (!ui.cursor.visible || ui.pencilMode) return null;
      const to = cellAt(b, ds, p, ui);
      fillUi.selected = selectedCells(
        shape,
        b.w,
        ui.cursor.y * b.w + ui.cursor.x,
        to === null ? null : to.y * b.w + to.x,
      );
      return UI_UPDATE;
    },
    cursorMoved(_b, fillUi) {
      fillUi.selected = [];
    },
  };
}

const RIGHT: readonly number[] = [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];

/** A gathered selection (`any`): a press starts afresh, a drag adds each
 * cell it passes over, Enter starts and ends the keyboard's drag, Space adds
 * or takes away the cursor's cell and Escape lets all go. A given joins
 * none. */
function gathered<C, D>(
  notes: boolean,
  cellAt: (b: FillBoard<C>, ds: D, p: Point, ui: NoteTakingUi) => Point | null,
  noteTaking: (ui: FillUi) => NoteTakingUi,
): SelectionInput<C, D> {
  const gather = (b: FillBoard<C>, fillUi: FillUi, c: number): void => {
    const list = fillUi.selected ?? [];
    if (b.fixed[c] === 0 && !list.includes(c)) fillUi.selected = [...list, c];
  };
  /** Lets the selection go, saying whether there was one. */
  const release = (fillUi: FillUi): boolean => {
    const held = (fillUi.selected?.length ?? 0) > 0 || fillUi.keySweep === true;
    fillUi.selected = [];
    fillUi.keySweep = false;
    return held;
  };
  function dragged(b: FillBoard<C>, fillUi: FillUi, ds: D, p: Point): UiUpdate | null {
    const ui = noteTaking(fillUi);
    const to = cellAt(b, ds, p, ui);
    if (to === null) return null;
    const c = to.y * b.w + to.x;
    if (b.fixed[c] !== 0) return null;
    // The cell the press selected is the drag's first.
    if ((fillUi.selected?.length ?? 0) === 0 && ui.cursor.visible)
      gather(b, fillUi, ui.cursor.y * b.w + ui.cursor.x);
    gather(b, fillUi, c);
    ui.cursor.x = to.x;
    ui.cursor.y = to.y;
    ui.cursor.visible = true;
    return UI_UPDATE;
  }
  /** Enter and Space, the first press of either showing the cursor. */
  function keyed(b: FillBoard<C>, fillUi: FillUi, button: number): UiUpdate {
    const ui = noteTaking(fillUi);
    const shown = ui.cursor.visible;
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = true;
    if (!shown) return UI_UPDATE;
    const c = ui.cursor.y * b.w + ui.cursor.x;
    if (button === CURSOR_SELECT) {
      fillUi.keySweep = fillUi.keySweep !== true;
      if (fillUi.keySweep) gather(b, fillUi, c);
      return UI_UPDATE;
    }
    fillUi.keySweep = false;
    if (fillUi.selected?.includes(c))
      fillUi.selected = fillUi.selected.filter((x) => x !== c);
    else gather(b, fillUi, c);
    return UI_UPDATE;
  }
  return {
    interpret(b, fillUi, ds, p, button) {
      // With no notes to take, the right button has no action of its own: the
      // board declares `ignoresSecondaryButton`, so the midend hands a right
      // press on as a left one.
      if (!notes && RIGHT.includes(button)) return null;
      if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
        release(fillUi);
        return PASS;
      }
      if (button === ESCAPE) return release(fillUi) ? UI_UPDATE : PASS;
      if (isMouseDrag(button) && !sweepOpen(fillUi)) return dragged(b, fillUi, ds, p);
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
        return keyed(b, fillUi, button);
      return PASS;
    },
    cursorMoved(b, fillUi, moved) {
      const { cursor } = noteTaking(fillUi);
      if (fillUi.keySweep === true && moved)
        gather(b, fillUi, cursor.y * b.w + cursor.x);
    },
  };
}

/** The selection input of `module`'s board, `null` where its drag selects
 * nothing. */
export function selectionInput<C, D>(
  module: FillModule<C>,
  cellAt: (b: FillBoard<C>, ds: D, p: Point, ui: NoteTakingUi) => Point | null,
  noteTaking: (ui: FillUi) => NoteTakingUi,
): SelectionInput<C, D> | null {
  const shape = module.play?.select;
  if (shape === undefined) return null;
  return shape === "any"
    ? gathered(module.play?.notes === true, cellAt, noteTaking)
    : drawn(shape, cellAt, noteTaking);
}
