/**
 * A square board drawn with its lines in another order than they are stored in
 * (`FillExtra.lines`). What the player sees and touches is a view: the board
 * permuted into its order (`viewOf`), each cell at its place, so the renderer
 * and the input read a board drawn where it is stored, the Ui's cursor and
 * selection included. What the board says of its own cells is taken to the view
 * (its live errors, its mistakes, a hint's marks and moves), and a move made on
 * the view is taken back to the board's lines (`fromView`). A move of an
 * extra's own names the board's lines already, unless it says how it is taken
 * across (`OwnMove.across`), since the view it is made on may be reordered
 * while a drag is live.
 */

import { type HintStep, UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { LiveErrors } from "../render/live-errors.ts";
import { type ClueList, clueList } from "../solve/describe-runtime.ts";
import type { FillMistake } from "./answer.ts";
import type { Clues, FillBoard } from "./board.ts";
import { Seen, type Viewed } from "./lines.ts";
import type { FillMove } from "./notes.ts";
import { extraMoveAcross, isExtraMove, withPartsViewed } from "./states.ts";

/** A clue of the board, permuted with its cells: a clue list's elements
 * moved, each clue keeping its index; a size beyond the grid's as it is. */
function viewedClue(clue: unknown, seen: Seen): unknown {
  if (typeof clue === "number") return clue;
  if (typeof clue === "object" && clue !== null && "valueAt" in clue) {
    const list = clue as ClueList;
    return clueList(
      Array.from(list.at, seen.viewCell),
      Array.from(list.v),
      list.byAt.length,
    );
  }
  // The compiler offers an order only where every clue sits at a cell.
  throw new Error("order: a clue off the cells is not drawn in an order");
}

/** The board drawn in the order `lines`, each cell at its place: its values,
 * givens, notes and clues permuted, and what each extra keeps on it as the view
 * shows it. */
export function viewOf(board: FillBoard, lines: Int32Array): Viewed {
  const seen = new Seen(lines, board.w);
  const permute = <A extends Uint8Array | Int16Array | Int32Array>(a: A): A =>
    a.map((_, c) => a[seen.boardCell(c)]) as A;
  const dealt = Object.fromEntries(
    Object.entries(board.dealt as Readonly<Record<string, unknown>>).map(([k, v]) => [
      k,
      viewedClue(v, seen),
    ]),
  ) as Clues;
  return {
    ...withPartsViewed(board, lines),
    dealt,
    values: permute(board.values),
    fixed: permute(board.fixed),
    // A cell's mark names an element, which no board with an order keeps.
    mark: board.mark.slice().fill(-1),
    pencil: board.pencil === null ? null : permute(board.pencil),
    lines,
  };
}

/** A move on cells with each of its cells and lines taken across by `seen`,
 * to the board where `back`, else to the view. */
function across(move: FillMove, seen: Seen, back: boolean): FillMove {
  const cell = back ? seen.boardCell : seen.viewCell;
  const point = back ? seen.boardPoint : seen.viewPoint;
  if (!("type" in move)) {
    const pairs = (list: readonly number[]) =>
      list.map((v, i) => (i % 2 === 0 ? cell(v) : v));
    return {
      ...(move.set === undefined ? {} : { set: pairs(move.set) }),
      ...(move.mark === undefined ? {} : { mark: pairs(move.mark) }),
    };
  }
  if (isExtraMove(move))
    return extraMoveAcross(move, (l) => (back ? seen.lines[l] : seen.places[l]));
  switch (move.type) {
    case "pencilAll":
    case "done":
      return move;
    case "setCells":
      return { ...move, cells: move.cells.map(cell) };
    case "set":
      return point(move);
    case "pencilStrike":
    case "pencilAdd":
      return { ...move, marks: move.marks.map(point) };
  }
}

/** A move made on the view drawn in the order `lines`, as the board takes
 * it. */
const fromView = (board: FillBoard, lines: Int32Array, move: FillMove): FillMove =>
  across(move, new Seen(lines, board.w), true);

/** What `interpret` makes of a press on the board as the player sees it, in
 * the order `lines`, or as it is stored where there is none, as the board takes
 * it. */
export function interpretOnView<M extends FillMove | UiUpdate | null>(
  board: FillBoard,
  lines: Int32Array | null,
  interpret: (viewed: FillBoard) => M,
): M | FillMove | UiUpdate {
  if (lines === null) return interpret(board);
  const made = interpret(viewOf(board, lines));
  return made === null || made === UI_UPDATE ? made : fromView(board, lines, made);
}

/** A move of the board, as the view drawn in the order `lines` shows it. */
export const toView = (board: FillBoard, lines: Int32Array, move: FillMove): FillMove =>
  across(move, new Seen(lines, board.w), false);

/** The board's mistakes, at the cells of the view drawn in `lines`. */
export function viewedMistakes(
  w: number,
  lines: Int32Array,
  mistakes: readonly FillMistake[],
): FillMistake[] {
  const seen = new Seen(lines, w);
  return mistakes.map((m) => ({ ...m, cell: seen.viewCell(m.cell) }));
}

/** The board's live errors, at the cells of the view drawn in `lines`: a
 * clue keeps its index, since a view's clues keep theirs. */
export function viewedErrors(w: number, lines: Int32Array, e: LiveErrors): LiveErrors {
  const { viewCell } = new Seen(lines, w);
  const at = new Uint8Array(e.at.length);
  e.at.forEach((v, c) => {
    at[viewCell(c)] = v;
  });
  return {
    at,
    pairs: e.pairs.map(([a, b]) => [viewCell(a), viewCell(b)] as const),
    clues: e.clues,
    clueAt: new Map(
      [...e.clueAt].map(([kind, byClue]) => [
        kind,
        new Map([...byClue].map(([k, els]) => [k, els.map(viewCell)])),
      ]),
    ),
    byRule: new Map(
      [...e.byRule].map(([rule, list]) => [rule, list.map((els) => els.map(viewCell))]),
    ),
    labels: e.labels.map((l) => ({ ...l, at: viewCell(l.at) })),
  };
}

/** A hint step as the view drawn in `lines` shows it: its words said of the
 * board's cells, and each mark drawn at the view's cell that shows it. Every
 * mark of a board with an order is on cells or their notes. */
export function viewedStep<M, H>(
  w: number,
  lines: Int32Array,
  step: HintStep<M, H>,
): HintStep<M, H> {
  const { viewPoint } = new Seen(lines, w);
  const words = step.words?.drawnAt((e) => {
    const p = e as Partial<Point>;
    if (typeof p.x !== "number" || typeof p.y !== "number")
      throw new Error("order: a hint mark off the cells is not drawn in an order");
    return viewPoint(p as Point);
  });
  return words === undefined ? step : { ...step, words };
}
