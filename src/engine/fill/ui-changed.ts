/**
 * What a change of board does to a fill game's `Ui`, after a move, an undo or
 * a hint's step: the game contract's `changedState`, on the boards whose `Ui`
 * holds something a change can leave stale.
 */

import { type AnswerReading, status } from "./answer.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { FillExtra } from "./extra.ts";
import { extrasOf, linesDrawn } from "./extras.ts";
import { Seen } from "./lines.ts";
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
  const extras = extrasOf(play);
  const helped = extras.filter((extra) => extra.won !== undefined);
  const follows = extras.filter((extra) => extra.changed !== undefined);
  const linesOf = linesDrawn(play);
  if (
    play.notes !== true &&
    follows.length === 0 &&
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
      for (const extra of follows) extra.changed?.(ui, play, old, b);
      // A cell selected for notes takes none once a value is on it, unless
      // the keyboard holds the highlight there.
      const at = cursor.y * b.w + cursor.x;
      const lines = linesOf(b, ui);
      const cell = lines === null ? at : new Seen(lines, b.w).boardCell(at);
      if (
        cursor.visible &&
        ui.pencilMode === true &&
        ui.cursorFromKeyboard !== true &&
        b.values[cell] !== 0
      )
        cursor.visible = false;
    },
  };
}
