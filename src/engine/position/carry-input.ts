/**
 * The input of a planning game whose move carries a piece from one cell to
 * another (`LiftingMove`): pressed and dragged to its target, tapped and then
 * tapped on it, or picked up at the cursor and put down by an arrow. Each
 * makes the one legal move that has that source and target. A binder the
 * player does not name (the peg jumped over) is the one the legal move fixes,
 * and where several legal moves fit, none is made rather than one guessed.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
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
import type { LiftingMove, PositionUi } from "./input.ts";
import { border } from "./render.ts";

/** The input of a game whose move `gesture.lifts` is made by carrying. */
export function liftInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { lifts, from, to, off }: LiftingMove,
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
  const isSource = (s: State, at: number): boolean =>
    movesOf(s).some((m) => cellOf(m, from) === at);
  /** The legal moves that carry the piece on `source` to `target`. */
  const between = (s: State, source: number, target: number): M[] =>
    movesOf(s).filter((m) => cellOf(m, from) === source && cellOf(m, to) === target);

  /** Lifts the piece on `at`, which stays lifted until put down. */
  const pickUp = (ui: PositionUi, at: number, pointer: Point | null) => {
    ui.lifted = { from: at, dragged: pointer !== null, pointer, again: false };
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
    ): M | UiUpdate | null {
      const button = stripModifiers(rawButton);
      const { w, h } = s.board;
      // `newUi` gives one: absent, the `Ui` is another game's.
      const { cursor, lifted = null } = ui;
      if (cursor === undefined) throw new Error("position: a lift with no cursor");
      const inset = border(ds.tileSize);
      const x = fromCoord(p.x, ds.tileSize, inset);
      const y = fromCoord(p.y, ds.tileSize, inset);
      const pointed = x >= 0 && y >= 0 && x < w && y < h ? y * w + x : null;

      if (button === LEFT_BUTTON) {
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
        if (pointed !== null && isSource(s, pointed)) {
          pickUp(ui, pointed, p);
          // A tap on the piece already picked up puts it back.
          if (lifted?.from === pointed && ui.lifted)
            ui.lifted = { ...ui.lifted, again: true };
          return UI_UPDATE;
        }
        ui.lifted = null;
        return hid || lifted !== null ? UI_UPDATE : null;
      }
      if (button === LEFT_DRAG && lifted?.dragged) {
        ui.lifted = { ...lifted, pointer: p };
        return UI_UPDATE;
      }
      if (button === LEFT_RELEASE && lifted?.dragged) {
        if (pointed === lifted.from) {
          // A tap: the piece stays lifted for the second, or goes back.
          ui.lifted = lifted.again
            ? null
            : { from: lifted.from, dragged: false, pointer: null, again: false };
          return UI_UPDATE;
        }
        ui.lifted = null;
        const [made, ...rest] =
          pointed === null ? [] : between(s, lifted.from, pointed);
        return made !== undefined && rest.length === 0 ? made : UI_UPDATE;
      }

      if (isCursorMove(button)) {
        if (lifted === null || lifted.dragged) {
          // A square the board lacks refuses the cursor, which stays where it
          // is, shown.
          const next = gridCursorMove(button, cursor.x, cursor.y, w, h);
          if (next !== null && !isSquare(s, next.y * w + next.x))
            return showCursor(cursor) ? UI_UPDATE : null;
          return moveCursor(cursor, button, w, h) ? UI_UPDATE : null;
        }
        // The arrow names a direction, so the target is the one of the
        // piece's moves that lies that way.
        const delta = cursorDelta(button);
        if (delta === null) return null;
        const at = squareAt(lifted.from, s.board);
        const going = movesOf(s).filter((m) => {
          if (cellOf(m, from) !== lifted.from) return false;
          const t = squareAt(cellOf(m, to), s.board);
          return (
            Math.sign(t.x - at.x) === delta.dx && Math.sign(t.y - at.y) === delta.dy
          );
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
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
        const shown = showCursor(cursor);
        if (lifted !== null) {
          ui.lifted = null;
          return UI_UPDATE;
        }
        const at = cursor.y * w + cursor.x;
        if (!isSource(s, at)) return shown ? UI_UPDATE : null;
        pickUp(ui, at, null);
        return UI_UPDATE;
      }
      if (isCancelKey(button)) {
        if (lifted === null) return hideCursor(cursor) ? UI_UPDATE : null;
        ui.lifted = null;
        return UI_UPDATE;
      }
      return null;
    },
  };
}
