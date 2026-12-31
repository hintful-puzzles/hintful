/**
 * What a change of board does to a fill game's `Ui`, after a move, an undo or
 * a hint's step: the game contract's `changedState`, on the boards whose `Ui`
 * holds something a change can leave stale.
 */

import { type AnswerReading, status } from "./answer.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { FillExtra } from "./extra.ts";
import { extrasOf } from "./extras.ts";
import { boardCellOf, followedCursor } from "./order.ts";
import { type FillPlay, type FillUi, panelLights } from "./play.ts";

/** Ends what `helped` keep, and a lit item: they helped find the answer, which
 * the finished board shows without them. */
function endHelp(helped: readonly FillExtra[], ui: FillUi): void {
  for (const extra of helped) extra.won?.(ui);
  if (ui.spotItem !== undefined) ui.spotItem = null;
}

/** `changedState` for the game of `module`, to spread into it: nothing on a
 * board whose `Ui` holds no such thing. */
export function fillChanged(
  module: FillModule,
  play: FillPlay,
  reading: AnswerReading,
  /** What the board's mode ends of its own (`mode.ts`). */
  ended: ((ui: FillUi, won: () => boolean) => void) | null,
): {
  changedState?: (ui: FillUi, old: FillBoard | null, b: FillBoard) => void;
} {
  const gathers = play.select === "any";
  const helped = extrasOf(play).filter((extra) => extra.won !== undefined);
  if (
    play.notes !== true &&
    play.order !== true &&
    !gathers &&
    ended === null &&
    helped.length === 0 &&
    !panelLights(play)
  )
    return {};
  return {
    changedState(ui, old, b) {
      const { cursor } = ui;
      const won = () =>
        old !== null &&
        status(module, reading, old) !== "solved" &&
        status(module, reading, b) === "solved";
      ended?.(ui, won);
      if ((helped.length > 0 || ui.spotItem !== undefined) && won())
        endHelp(helped, ui);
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
