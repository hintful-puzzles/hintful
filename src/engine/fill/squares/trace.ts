/**
 * A board of drawn lines whose player marks its squares too (`play.squares`
 * beside `play.trace`): a click goes round a square's marks, the left button
 * to none, to a line and to clear, and the right the other way, which a right
 * drag repeats. A square a line runs to is never marked to hold none.
 */

import { squareCenter, squareEdges } from "../../board/square-edges.ts";
import { click, type PointerAction } from "../../input/hint-gesture.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { holdsArrow, holdsLine } from "../line-at.ts";
import type { FillPlay } from "../play.ts";
import type { TracedMarks } from "../trace-extra.ts";
import { squareSlot } from "./state.ts";

/** The marks of a board of drawn lines. A click on a square with an arrow marks
 * nothing. */
export function squareMarks(module: FillModule, play: FillPlay): TracedMarks {
  const { primary: line, secondary: none } = play;
  if (line === undefined || none === undefined)
    throw new Error("play squares: a line's button and a cross's");
  const next = (b: FillBoard, i: number, back: boolean): number | null => {
    if (holdsArrow(module, b, i)) return null;
    const round = (back ? [0, line, none] : [0, none, line]).filter(
      (v) => v !== none || !holdsLine(module, b, i),
    );
    return round[(round.indexOf(squareSlot.of(b)[i]) + 1) % round.length];
  };
  const marked = (b: FillBoard, i: number, back: boolean): Edit | null => {
    const v = next(b, i, back);
    return v === null ? null : { square: [i, v] };
  };
  // A square a line runs to is drawn as on the line, marked or not, so a drag
  // marks nothing there that would show.
  const lined = (b: FillBoard, i: number) => holdsLine(module, b, i);
  return {
    click: marked,
    holds: (b, i) => (lined(b, i) ? 0 : squareSlot.of(b)[i]),
    drag: (b, i) => (lined(b, i) ? null : marked(b, i, true)),
    clicks(b, { square: marks = [] }, layout) {
      const out: PointerAction[] = [];
      for (let k = 0; k < marks.length; k += 2) {
        const [i, v] = [marks[k], marks[k + 1]];
        if (squareSlot.of(b)[i] === v) continue;
        const button = next(b, i, false) === v ? "primary" : "secondary";
        out.push(click(squareCenter(squareEdges(b.w, b.h), layout, i), button));
      }
      return out;
    },
  };
}
