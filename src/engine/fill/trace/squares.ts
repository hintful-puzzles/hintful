/**
 * A board of drawn lines whose player marks its squares too (`play.squares`
 * beside `play.trace`): a click goes round a square's marks, the left button
 * to none, to a line and to clear, and the right the other way. A square a line
 * runs to is never marked to hold none.
 */

import {
  type EdgeLayout,
  squareCenter,
  squareEdges,
} from "../../board/square-edges.ts";
import { click, type PointerAction } from "../../input/hint-gesture.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { holdsArrow, holdsLine } from "../line-room.ts";
import type { FillPlay } from "../play.ts";

export interface SquareMarks {
  /** What a click on square `i` marks it, `back` the right button's; `null`
   * on a square with an arrow, which is neither. */
  click(b: FillBoard, i: number, back: boolean): Edit | null;
  /** The clicks that mark the squares of a hint's step, `marks` a square and
   * its mark in turn. */
  clicks(
    b: FillBoard,
    marks: readonly number[],
    layout: EdgeLayout,
  ): readonly PointerAction[];
}

/** The marks of a board that keeps them, `null` on any other. */
export function squareMarks(module: FillModule, play: FillPlay): SquareMarks | null {
  const { squares, primary: line, secondary: none } = play;
  if (squares === undefined || line === undefined || none === undefined) return null;
  const next = (b: FillBoard, i: number, back: boolean): number | null => {
    if (b.squares === null || holdsArrow(module, b, i)) return null;
    const round = (back ? [0, line, none] : [0, none, line]).filter(
      (v) => v !== none || !holdsLine(module, b, i),
    );
    return round[(round.indexOf(b.squares[i]) + 1) % round.length];
  };
  return {
    click(b, i, back) {
      const v = next(b, i, back);
      return v === null ? null : { square: [i, v] };
    },
    clicks(b, marks, layout) {
      const out: PointerAction[] = [];
      for (let k = 0; k < marks.length; k += 2) {
        const [i, v] = [marks[k], marks[k + 1]];
        if (b.squares?.[i] === v) continue;
        const button = next(b, i, false) === v ? "primary" : "secondary";
        out.push(click(squareCenter(squareEdges(b.w, b.h), layout, i), button));
      }
      return out;
    },
  };
}
