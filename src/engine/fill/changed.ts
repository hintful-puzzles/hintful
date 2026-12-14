/**
 * What a change of board does to a fill game's `Ui`, after a move, an undo or
 * a hint's step: the game contract's `changedState`, on the boards whose `Ui`
 * holds something a change can leave stale.
 */

import { type AnswerReading, status } from "./answer.ts";
import type { Clues, FillBoard, FillModule } from "./board.ts";
import { boardCellOf, followedCursor } from "./order.ts";
import type { FillPlay, FillUi } from "./play.ts";

/** `changedState` for the game of `module`, to spread into it: nothing on a
 * board whose `Ui` holds no such thing. */
export function fillChanged<C extends Clues<C>>(
  module: FillModule<C>,
  play: FillPlay,
  reading: AnswerReading<C>,
): {
  changedState?: (ui: FillUi, old: FillBoard<C> | null, b: FillBoard<C>) => void;
} {
  const gathers = play.select === "any";
  if (
    play.notes !== true &&
    play.order !== true &&
    !gathers &&
    play.trace === undefined &&
    play.hubs === undefined &&
    play.picks === undefined &&
    play.sets === undefined &&
    play.noted === undefined
  )
    return {};
  return {
    changedState(ui, old, b) {
      const { cursor } = ui;
      // A line being drawn ran over the board that was replaced.
      if (play.trace !== undefined) ui.stroke = null;
      // And a note's press or pin was aimed on it.
      if (play.noted !== undefined) Object.assign(ui, { pin: null, noteDrag: null });
      // As did a drag from a hub.
      if (play.hubs !== undefined) ui.hubDrag = null;
      // The picks and a lit item helped find the answer, which the finished
      // board shows without them.
      if (
        (ui.picks !== undefined || ui.spotItem !== undefined) &&
        old !== null &&
        status(module, reading, old) !== "solved" &&
        status(module, reading, b) === "solved"
      ) {
        if (ui.picks !== undefined) ui.picks = [null, null];
        if (ui.spotItem !== undefined) ui.spotItem = null;
      }
      // A move ends a gathered selection, an undo's or a hint's too.
      if (gathers) Object.assign(ui, { selected: [], keySweep: false });
      // The cursor stays on its row and column wherever the order moved
      // them, and a selection and a header drag end.
      const before = old?.order ?? null;
      if (
        before !== null &&
        b.order !== null &&
        before.some((l, i) => l !== b.order?.[i])
      ) {
        const { x, y } = followedCursor(before, b.order, cursor);
        cursor.x = x;
        cursor.y = y;
        if (ui.selected !== undefined) ui.selected = [];
        ui.reorder = null;
      }
      // A cell selected for notes takes none once a value is on it, unless
      // the keyboard holds the highlight there.
      const at = cursor.y * b.w + cursor.x;
      if (
        cursor.visible &&
        ui.pencilMode === true &&
        ui.cursorFromKeyboard !== true &&
        b.values[b.order === null ? at : boardCellOf(b.order, b.w, at)] !== 0
      )
        cursor.visible = false;
    },
  };
}
