/**
 * The input of a planning game whose move carries a piece from one cell to
 * another (`LiftingMove`): pressed and dragged to its target, tapped and then
 * tapped on it, or picked up at the cursor and put down by an arrow. Each
 * makes the one legal move that has that source and target. A binder the
 * player does not name (the peg jumped over) is the one the legal move fixes,
 * and where several legal moves fit, none is made rather than one guessed.
 *
 * Where the target is a column (`columns`), a tube, the pointer names the
 * tube it is on, which the board's tubes place (`tubes-layout.ts`); the
 * source is the top of the tube pressed and the move made the one whose
 * target lies in the tube let go on. The cursor is a tube, moved among them
 * by the arrows whether or not one is picked up, and Enter or Space picks up
 * at it, or puts down into it.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  cursorDelta,
  type GridCursor,
  gridCursorMove,
  hideCursor,
  isCancelKey,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  moveCursor,
  newCursor,
  showCursor,
  stripModifiers,
} from "../input/pointer.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { Lifted, LiftingMove, PositionUi } from "./input.ts";
import { border } from "./render.ts";
import { perRowOf, tubeFoot, tubeUnder } from "./tubes-layout.ts";

/** The input of a game whose move `gesture.lifts` is made by carrying. */
export function liftInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { lifts, from, to, off, columns = false }: LiftingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
) {
  type State = PositionState<P, B>;

  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const movesOf = (s: State): M[] =>
    rulesOf(s)
      .moves(s.position)
      .filter((m) => m.move === lifts);
  /** Whether the board has a square at `at`. */
  const isSquare = (s: State, at: number): boolean =>
    off === undefined || s.position[off.layer][at] !== off.value;
  /** The unit a cell is in: itself, or the column it stands in. */
  const unitOf = (s: State, cell: number): number =>
    columns ? cell % s.board.w : cell;
  /** The cell a piece is taken from in `unit`, where there is one. */
  const sourceIn = (s: State, unit: number): number | null => {
    const m = movesOf(s).find((move) => unitOf(s, cellOf(move, from)) === unit);
    return m === undefined ? null : cellOf(m, from);
  };
  /** The legal moves that carry the piece on `source` to `target`, a unit. */
  const between = (s: State, source: number, target: number): M[] =>
    movesOf(s).filter(
      (m) => cellOf(m, from) === source && unitOf(s, cellOf(m, to)) === target,
    );

  /** Lifts the piece on `at`, which stays lifted until put down. */
  const pickUp = (ui: PositionUi, at: number, pointer: Point | null) => {
    ui.lifted = { from: at, dragged: pointer !== null, pointer, again: false };
  };

  type Made = M | UiUpdate | null;
  /** What an input reads: the board, and the cursor and lifted piece of the
   * `Ui` it changes. */
  interface Held {
    readonly s: State;
    readonly ui: PositionUi;
    readonly cursor: GridCursor;
    readonly lifted: Lifted | null;
  }

  /** A press: a second tap puts the lifted piece down, and a press on a
   * piece lifts it. */
  const press = (
    { s, ui, cursor, lifted }: Held,
    pointed: number | null,
    p: Point,
  ): Made => {
    // The pointer takes over from the keyboard's cursor.
    const hid = hideCursor(cursor);
    if (pointed !== null && lifted !== null && !lifted.dragged) {
      // A second tap puts the piece down where it goes.
      const [made, ...rest] = between(s, lifted.from, pointed);
      if (made !== undefined && rest.length === 0) {
        ui.lifted = null;
        return made;
      }
    }
    const pointedSource = pointed === null ? null : sourceIn(s, pointed);
    if (pointedSource !== null) {
      pickUp(ui, pointedSource, p);
      // A tap on the piece already picked up puts it back.
      if (lifted?.from === pointedSource && ui.lifted)
        ui.lifted = { ...ui.lifted, again: true };
      return UI_UPDATE;
    }
    ui.lifted = null;
    return hid || lifted !== null ? UI_UPDATE : null;
  };

  /** The release of a dragged piece, which puts it down where it goes. */
  const release = (
    s: State,
    ui: PositionUi,
    lifted: Lifted,
    pointed: number | null,
  ): Made => {
    if (pointed === unitOf(s, lifted.from)) {
      // A tap: the piece stays lifted for the second, or goes back.
      ui.lifted = lifted.again
        ? null
        : { from: lifted.from, dragged: false, pointer: null, again: false };
      return UI_UPDATE;
    }
    ui.lifted = null;
    const [made, ...rest] = pointed === null ? [] : between(s, lifted.from, pointed);
    return made !== undefined && rest.length === 0 ? made : UI_UPDATE;
  };

  /** Among the tubes: along a row of them, or to the row above or below. */
  const tubeArrow = (s: State, cursor: GridCursor, button: number): Made => {
    const step = tubeStep(perRowOf(s.board), button);
    const shown = cursor.visible;
    cursor.visible = true;
    const next = cursor.x + step;
    if (step === 0) return null;
    if (next < 0 || next >= s.board.w) return shown ? null : UI_UPDATE;
    cursor.x = next;
    return UI_UPDATE;
  };

  /** An arrow with nothing carried moves the cursor; a square the board
   * lacks refuses it, and it stays where it is, shown. */
  const gridArrow = (s: State, cursor: GridCursor, button: number): Made => {
    const { w, h } = s.board;
    const next = gridCursorMove(button, cursor.x, cursor.y, w, h);
    if (next !== null && !isSquare(s, next.y * w + next.x))
      return showCursor(cursor) ? UI_UPDATE : null;
    return moveCursor(cursor, button, w, h) ? UI_UPDATE : null;
  };

  /** An arrow with a piece picked up names a direction, so the target is the
   * one of the piece's moves that lies that way. */
  const carryArrow = (
    { s, ui, cursor }: Held,
    lifted: Lifted,
    button: number,
  ): Made => {
    const delta = cursorDelta(button);
    if (delta === null) return null;
    const at = squareAt(lifted.from, s.board);
    const going = movesOf(s).filter((m) => {
      if (cellOf(m, from) !== lifted.from) return false;
      const t = squareAt(cellOf(m, to), s.board);
      return Math.sign(t.x - at.x) === delta.dx && Math.sign(t.y - at.y) === delta.dy;
    });
    ui.lifted = null;
    const [made, ...rest] = going;
    if (made === undefined || rest.length > 0) return UI_UPDATE;
    // The cursor goes with the piece.
    const landed = squareAt(cellOf(made, to), s.board);
    cursor.x = landed.x;
    cursor.y = landed.y;
    cursor.visible = true;
    return made;
  };

  /** Enter or Space picks up at the cursor, or puts down into the tube it
   * is on, where the run goes. */
  const select = ({ s, ui, cursor, lifted }: Held): Made => {
    const shown = showCursor(cursor);
    const at = columns ? cursor.x : cursor.y * s.board.w + cursor.x;
    if (lifted !== null) {
      const found = columns ? between(s, lifted.from, at) : [];
      ui.lifted = null;
      return found.length === 1 ? found[0] : UI_UPDATE;
    }
    const source = sourceIn(s, at);
    if (source === null) return shown ? UI_UPDATE : null;
    pickUp(ui, source, null);
    return UI_UPDATE;
  };

  /** The unit under the pointer: a tube, or a cell on the board. */
  const pointedAt = (
    s: State,
    ds: { readonly tileSize: number },
    p: Point,
  ): number | null => {
    if (columns) return tubeUnder(s.board, ds.tileSize, p);
    const { w, h } = s.board;
    const inset = border(ds.tileSize);
    const x = fromCoord(p.x, ds.tileSize, inset);
    const y = fromCoord(p.y, ds.tileSize, inset);
    return x >= 0 && y >= 0 && x < w && y < h ? y * w + x : null;
  };

  return {
    /** The cursor starts on the first square the board has. */
    newUi: (s: State): PositionUi => {
      const first = Math.max(
        0,
        Array.from({ length: s.board.w * s.board.h }, (_, i) => i).findIndex((i) =>
          isSquare(s, i),
        ),
      );
      const { x, y } = squareAt(first, s.board);
      return { cursor: newCursor(x, y), lifted: null };
    },

    /** A tube's own point is its foot, which the cursor's bar lies under; a
     * cell has no point of its own. */
    ...(columns
      ? {
          keysActAt(
            s: State,
            { cursor }: PositionUi,
            ds: { readonly tileSize: number },
          ): Point | null {
            return cursor?.visible === true
              ? tubeFoot(s.board, ds.tileSize, cursor.x)
              : null;
          },
        }
      : {}),

    /** A lifted piece's moves are the replaced board's. The cursor is only a
     * place on the grid, so it stays. */
    changedState(ui: PositionUi): void {
      ui.lifted = null;
    },

    interpretMove(
      s: State,
      ui: PositionUi,
      ds: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): Made {
      const button = stripModifiers(rawButton);
      // `newUi` gives one: absent, the `Ui` is another game's.
      const { cursor, lifted = null } = ui;
      if (cursor === undefined) throw new Error("position: a lift with no cursor");
      const held: Held = { s, ui, cursor, lifted };
      if (button === LEFT_BUTTON) return press(held, pointedAt(s, ds, p), p);
      if (button === LEFT_DRAG && lifted?.dragged) {
        ui.lifted = { ...lifted, pointer: p };
        return UI_UPDATE;
      }
      if (button === LEFT_RELEASE && lifted?.dragged)
        return release(s, ui, lifted, pointedAt(s, ds, p));
      if (isCursorMove(button)) {
        if (columns) return tubeArrow(s, cursor, button);
        if (lifted === null || lifted.dragged) return gridArrow(s, cursor, button);
        return carryArrow(held, lifted, button);
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2) return select(held);
      if (isCancelKey(button)) {
        if (lifted === null) return hideCursor(cursor) ? UI_UPDATE : null;
        ui.lifted = null;
        return UI_UPDATE;
      }
      return null;
    },
  };
}

/** The cursor's step among tubes for an arrow, `perRow` to a row: along it,
 * or to the row above or below. */
function tubeStep(perRow: number, button: number): number {
  if (button === CURSOR_LEFT) return -1;
  if (button === CURSOR_RIGHT) return 1;
  if (button === CURSOR_UP) return -perRow;
  if (button === CURSOR_DOWN) return perRow;
  return 0;
}
