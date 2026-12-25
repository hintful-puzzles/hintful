/**
 * The input of a board whose lines are drawn from square to square
 * (`play.trace`): the engine's line drawing
 * (`mechanics/line-drawing.ts`) over an answer on the edges, a line the
 * left button's value and a cross the right's. It takes the place of the
 * edges' verbs (`buttons.ts`): its cursor walks the squares, not the half
 * grid. Where the player marks squares too (`play.squares`), a click is a
 * square's (`squares.ts`).
 */

import { edgeBetween, squareEdges } from "../../board/square-edges.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { PointerAction } from "../../input/hint-gesture.ts";
import { lineAhead } from "../../mechanics/line-ahead.ts";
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
} from "../../mechanics/line-drawing.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf, takesAt } from "../board.ts";
import { applyEdit, type Edit } from "../edit.ts";
import { numberedLines } from "../numbered.ts";
import { type FillPlay, type FillUi, isLineValue, putOutSpot } from "../play.ts";
import { squareMarks } from "./squares.ts";

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface TraceInput<D> {
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The board as the line being drawn would leave it, for the renderer. */
  previewed(board: FillBoard, ui: FillUi): FillBoard;
  /** The clicks that make a hint step's edges. */
  gesture(board: FillBoard, ds: D, move: Edit): readonly PointerAction[];
  /** The right button's drag, which crosses every edge it passes. */
  readonly crossDrag: LineDrawing<FillBoard, FillUi, D, Edit>["crossDrag"];
}

/** What the values of a board's edges say of its lines: what each holds, the
 * value of a change, and which way a line runs. */
function edgeValues(play: FillPlay, primary: number, secondary: number) {
  const back = play.trace?.back;
  return {
    markOf: (v: number): EdgeMark =>
      isLineValue(play, v) ? LINE : v === secondary ? CROSS : OPEN,
    /** The value of a change on the space's edge `e`: a line's by the square
     * it runs from, where lines run one way. */
    valueFor(sp: GridSpace, e: number, c: EdgeChange): number {
      if (c.mark === CROSS) return secondary;
      if (c.mark !== LINE) return 0;
      if (back === undefined || c.from === sp.edgeEnds[2 * e]) return primary;
      return back;
    },
    /** The square the line holding `v` on the space's edge `e` runs from. */
    fromOf: (sp: GridSpace, e: number, v: number): number =>
      sp.edgeEnds[2 * e + (v === back ? 1 : 0)],
  };
}

/** The input `play` declares, on a board drawn `origin(tileSize, board)`
 * pixels in from the top and left of the canvas. */
export function traceInput<D extends Tiled>(
  module: FillModule,
  play: FillPlay,
  origin: (tileSize: number, board: FillBoard) => number,
): TraceInput<D> {
  const { trace, primary, secondary } = play;
  if (trace === undefined || primary === undefined || secondary === undefined)
    throw new Error("play: lines are drawn with a line's button and a cross's");
  const grid = (b: FillBoard) => squareEdges(b.w, b.h);
  /** The space's edge the drawing calls `e`. */
  const spaceEdge = (b: FillBoard, e: number): number => {
    const g = grid(b);
    return spaceOf(module, b).edgeOf(g.a[e], g.b[e]);
  };
  const { back } = trace;
  const { markOf, valueFor, fromOf } = edgeValues(play, primary, secondary);

  const numbered = trace.numbered?.clue;
  const ahead = (b: FillBoard, i: number, toward: number): number[] =>
    lineAhead(numberedLines(module, b, numbered as string, primary), i, toward);

  const rules: LineRules<FillBoard> = {
    mark: (b, e) => markOf(b.values[spaceEdge(b, e)]),
    takes: (b, i) => takesAt(module, b)(i),
    loops: trace.loops === true,
    fixed: (b, e) => b.fixed[spaceEdge(b, e)] !== 0,
    ...(back === undefined
      ? {}
      : {
          directed: {
            from: (b: FillBoard, e: number) => {
              const at = spaceEdge(b, e);
              return fromOf(spaceOf(module, b), at, b.values[at]);
            },
          },
        }),
    ...(numbered === undefined ? {} : { restarts: ahead }),
  };
  const moveOf = (b: FillBoard, changes: readonly EdgeChange[]): Edit => ({
    set: changes.flatMap((c) => {
      const e = spaceEdge(b, c.edge);
      return [e, valueFor(spaceOf(module, b), e, c)];
    }),
  });
  const layout = (ds: D, b: FillBoard) => ({
    tile: ds.tileSize,
    border: origin(ds.tileSize, b),
  });
  const marks = squareMarks(module, play);
  const drawing = lineDrawing<FillBoard, FillUi & LineDrawingUi, D, Edit>(rules, {
    layout,
    move: moveOf,
    ...(marks === null ? {} : { square: marks.click }),
  });

  return {
    crossDrag: drawing.crossDrag as TraceInput<D>["crossDrag"],
    interpretMove(b, ui, ds, p, button) {
      // A press on the board puts a lit word out, and repaints where it does
      // nothing else.
      const lit = putOutSpot(ui, button);
      const got = drawing.interpretMove(b, ui as FillUi & LineDrawingUi, ds, p, button);
      return lit ? (got ?? UI_UPDATE) : got;
    },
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
            // A line that runs one way is dragged from the square it leaves.
            ...(back !== undefined && isLineValue(play, v)
              ? { from: fromOf(spaceOf(module, b), e, v) }
              : {}),
          });
        }
      return [
        ...(marks?.clicks(b, move.square ?? [], layout(ds, b)) ?? []),
        ...drawing.hintGesture(b, ds, changes),
      ];
    },
  };
}
