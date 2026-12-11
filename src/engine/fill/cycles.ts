/**
 * A board of numbers whose presses go round its cycles (`play.click` by
 * button, upstream Magnets'): outside notes a press goes round its button's
 * values at the square, and in notes it selects the square, either button
 * as the left; the hint's gesture makes its move by those presses.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { candidateGesture } from "../hint/candidate-hint.ts";
import { click, key, markAllPress, type PointerAction } from "../input/hint-gesture.ts";
import { LEFT_BUTTON, PENCIL_MODE_BUTTON, RIGHT_BUTTON } from "../input/pointer.ts";
import type { NoteTakingUi } from "../mechanics/note-taking-cell.ts";
import { type FillBoard, type LadderedFillModule, spaceOf } from "./board.ts";
import { cycleNext, pressesTo } from "./click.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { boardGlyphs } from "./glyphs.ts";
import { type FillMove, isCandidateMove, markAll } from "./notes.ts";

/** A board of cycles' presses and its hint's gesture. */
export interface CyclesInput<C> {
  /** What a press of `button` on square `at` makes outside notes, or `null`
   * where it is the selection's: in notes, off the squares, or no button's
   * press. */
  press(
    b: FillBoard<C>,
    ui: NoteTakingUi,
    at: Point | null,
    button: number,
  ): Edit | UiUpdate | null;
  /** The button a press selects with: the right button's press outside
   * notes is a cycle's, so in notes it selects as the left's does, and
   * switches nothing. */
  readonly selectsWith: number;
  /** The hint's gesture for `move`, a square at `pointAt(c)`. */
  gesture(
    b: FillBoard<C>,
    ui: NoteTakingUi,
    pointAt: (c: number) => Point,
    move: FillMove,
  ): PointerAction[];
}

/** The cycles of `module`'s board, `null` where its presses select. */
export function cyclesInput<C>(module: LadderedFillModule<C>): CyclesInput<C> | null {
  const cycles = module.play?.click;
  if (typeof cycles !== "object") return null;
  return {
    selectsWith: LEFT_BUTTON,
    press(b, ui, at, button) {
      if (at === null || ui.pencilMode) return null;
      if (button !== LEFT_BUTTON && button !== RIGHT_BUTTON) return null;
      // The cursor follows the press, hidden, as a board of buttons' click
      // leaves it.
      const c = at.y * b.w + at.x;
      Object.assign(ui.cursor, { x: at.x, y: at.y, visible: false });
      ui.cursorFromKeyboard = false;
      const v = cycleNext(
        cycles,
        button === LEFT_BUTTON ? "primary" : "secondary",
        b.values[c],
      );
      return b.fixed[c] || v === b.values[c] ? UI_UPDATE : { set: [c, v] };
    },
    // A note is made in notes, switched on before the press that selects its
    // square; a value is placed by the fewest presses that take its square
    // there from what it holds, each played on the board, since it may write
    // a part's other squares too.
    gesture(b, ui, pointAt, move) {
      const marks = (m: NoteTakingUi): PointerAction[] =>
        candidateGesture(
          move,
          m,
          (x, y) => pointAt(y * b.w + x),
          boardGlyphs(module, spaceOf(module, b), b.dealt).keyCode,
          undefined,
          markAll(module, b),
        );
      const set: number[] = [];
      if (isCandidateMove(move)) {
        if (move.type !== "set" || move.pencil) {
          if (ui.pencilMode) return marks(ui);
          const made = marks({ ...ui, cursor: { ...ui.cursor }, pencilMode: true });
          return made.length === 1 && made[0] === markAllPress
            ? made
            : [key(PENCIL_MODE_BUTTON), ...made, key(PENCIL_MODE_BUTTON)];
        }
        set.push(move.y * b.w + move.x, move.n);
      } else if ("type" in move) {
        throw new Error(`no gesture for ${JSON.stringify(move)}`);
      } else set.push(...(move.set ?? []));
      const out: PointerAction[] = ui.pencilMode ? [key(PENCIL_MODE_BUTTON)] : [];
      let now = b;
      for (let i = 0; i < set.length; i += 2) {
        const c = set[i];
        for (const button of pressesTo(cycles, now.values[c], set[i + 1])) {
          out.push(click(pointAt(c), button));
          now = applyEdit(module, now, {
            set: [c, cycleNext(cycles, button, now.values[c])],
          });
        }
      }
      if (ui.pencilMode) out.push(key(PENCIL_MODE_BUTTON));
      return out;
    },
  };
}
