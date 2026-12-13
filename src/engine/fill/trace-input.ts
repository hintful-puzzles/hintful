/**
 * The input of a board whose lines are drawn from square to square
 * (`play.trace`): the engine's line drawing
 * (`mechanics/line-drawing.ts`) over an answer on the edges, a line the
 * left button's value and a cross the right's. It takes the place of the
 * edges' verbs (`buttons.ts`): its cursor walks the squares, not the half
 * grid.
 */

import { edgeBetween, squareEdges } from "../board/square-edges.ts";
import type { UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import { lineAhead } from "../mechanics/line-ahead.ts";
import {
  CROSS,
  dragPreview,
  type EdgeChange,
  type EdgeMark,
  LINE,
  type LineDrawing,
  type LineDrawingUi,
  type LineRules,
  lineDrawing,
  OPEN,
} from "../mechanics/line-drawing.ts";
import type { ClueList } from "../solve/describe-runtime.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  spaceOf,
  takesAt,
} from "./board.ts";
import { applyEdit, type Edit } from "./edit.ts";
import type { FillPlay, FillUi } from "./play.ts";

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface TraceInput<C, D> {
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The board as the line being drawn would leave it, for the renderer. */
  previewed(board: FillBoard<C>, ui: FillUi): FillBoard<C>;
  /** The clicks that make a hint step's edges. */
  gesture(board: FillBoard<C>, ds: D, move: Edit): readonly PointerAction[];
  /** The right button's drag, which crosses every edge it passes. */
  readonly crossDrag: LineDrawing<FillBoard<C>, FillUi, D, Edit>["crossDrag"];
}

/** The input `play` declares, on a board drawn `origin(tileSize, board)`
 * pixels in from the top and left of the canvas. */
export function traceInput<C extends Clues<C>, D extends Tiled>(
  module: FillModule<C>,
  play: FillPlay,
  origin: (tileSize: number, board: FillBoard<C>) => number,
): TraceInput<C, D> {
  const { trace, primary, secondary } = play;
  if (trace === undefined || primary === undefined || secondary === undefined)
    throw new Error("play: lines are drawn with a line's button and a cross's");
  const grid = (b: FillBoard<C>) => squareEdges(b.w, b.h);
  /** The space's edge the drawing calls `e`. */
  const spaceEdge = (b: FillBoard<C>, e: number): number => {
    const g = grid(b);
    return spaceOf(module, b).edgeOf(g.a[e], g.b[e]);
  };
  const markOf = (v: number): EdgeMark =>
    v === primary ? LINE : v === secondary ? CROSS : OPEN;
  const valueFor = (mark: EdgeMark): number =>
    mark === LINE ? primary : mark === CROSS ? secondary : 0;

  const numbers = trace.redraws?.numbers;
  const ahead = (b: FillBoard<C>, i: number, toward: number): number[] => {
    const list = b.dealt[numbers as keyof C] as ClueList;
    const takes = takesAt(module, b);
    return lineAhead(
      {
        g: grid(b),
        lined: (e) => markOf(b.values[spaceEdge(b, e)]) === LINE,
        numberAt: (at) => (list.byAt[at] < 0 ? 0 : list.v[list.byAt[at]]),
        takes,
        ordered: module.ordersLines?.(spaceOf(module, b), b.dealt) ?? false,
        highest: list.v.reduce((m, v) => Math.max(m, v), 0),
      },
      i,
      toward,
    );
  };

  const rules: LineRules<FillBoard<C>> = {
    mark: (b, e) => markOf(b.values[spaceEdge(b, e)]),
    takes: (b, i) => takesAt(module, b)(i),
    loops: trace.loops === true,
    fixed: (b, e) => b.fixed[spaceEdge(b, e)] !== 0,
    ...(numbers === undefined ? {} : { restarts: ahead }),
  };
  const moveOf = (b: FillBoard<C>, changes: readonly EdgeChange[]): Edit => ({
    set: changes.flatMap((c) => [spaceEdge(b, c.edge), valueFor(c.mark)]),
  });
  const drawing = lineDrawing<FillBoard<C>, FillUi & LineDrawingUi, D, Edit>(rules, {
    layout: (ds, b) => ({ tile: ds.tileSize, border: origin(ds.tileSize, b) }),
    move: moveOf,
  });

  return {
    crossDrag: drawing.crossDrag as TraceInput<C, D>["crossDrag"],
    interpretMove: (b, ui, ds, p, button) =>
      drawing.interpretMove(b, ui as FillUi & LineDrawingUi, ds, p, button),
    previewed(b, ui) {
      const changes = dragPreview(rules, b, ui.stroke ?? null);
      return changes.length === 0 ? b : applyEdit(module, b, moveOf(b, changes));
    },
    gesture(b, ds, move) {
      const sp = spaceOf(module, b);
      const set = move.set ?? [];
      const changes: EdgeChange[] = [];
      // Crosses first, then lines; an edge already holding its value takes no
      // click, which would take it off again.
      for (const crossing of [true, false])
        for (let i = 0; i < set.length; i += 2) {
          const [e, v] = [set[i], set[i + 1]];
          if (b.values[e] === v || (v === secondary) !== crossing) continue;
          changes.push({
            edge: edgeBetween(grid(b), sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]),
            // A click on what an edge holds takes it off.
            mark: markOf(v === 0 ? b.values[e] : v),
          });
        }
      return drawing.hintGesture(b, ds, changes);
    },
  };
}
