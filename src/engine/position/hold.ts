/**
 * The input of a planning game whose pieces are held: dragged, or picked up
 * at the cursor, walked and put down. Both hold a piece the same way and put
 * it down as one journey (`journey.ts`), so they make the same move.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point, Size } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  type GridCursor,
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
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { type CarryingMove, type HeldPiece, type Journey, reachOf } from "./journey.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import { border } from "./render.ts";
import { gestureSlot } from "./slot.ts";

/** The piece held, in a game whose pieces are. */
export const HOLD = gestureSlot<{ held: HeldPiece | null }>("hold");

/** The cell of `reach` the fewest steps from `(x, y)`, which may be off the
 * board; of several, the leftmost and then the upper one. */
function nearest(reach: HeldPiece["reach"], x: number, y: number, size: Size): number {
  const ranked = [...reach.keys()].map((cell) => {
    const p = squareAt(cell, size);
    return { cell, x: p.x, steps: Math.abs(p.x - x) + Math.abs(p.y - y) };
  });
  ranked.sort((a, b) => a.steps - b.steps || a.x - b.x || a.cell - b.cell);
  return ranked[0].cell;
}

/** Puts `held` down where it is: no move where it was picked up. */
function putDown(ui: PositionUi, { from, at }: HeldPiece): Journey | UiUpdate {
  HOLD.of(ui).held = null;
  return at === from ? UI_UPDATE : { hold: from, to: at };
}

/** Puts the cursor on the cell `held` is held by, with its first cell on
 * `at`. */
function moveTo(cursor: Point, held: HeldPiece, at: number, size: Size): void {
  const first = squareAt(at, size);
  cursor.x = first.x + held.grip.x;
  cursor.y = first.y + held.grip.y;
}

/** Walks `held` a step by cursor key `button`, where it can reach, and the
 * cursor with it. */
function walkHeld(
  ui: PositionUi,
  cursor: Point,
  held: HeldPiece,
  button: number,
  size: Size,
): UiUpdate | null {
  const delta = cursorDelta(button);
  if (delta === null) return null;
  const first = squareAt(held.at, size);
  const x = first.x + delta.dx;
  const y = first.y + delta.dy;
  const at = y * size.w + x;
  if (x < 0 || x >= size.w || !held.reach.has(at)) return null;
  HOLD.of(ui).held = { ...held, at };
  // The cursor stays on the cell the piece is held by.
  moveTo(cursor, held, at, size);
  return UI_UPDATE;
}

/** The square under point `p`. */
function pointedAt(ds: { readonly tileSize: number }, p: Point): Point {
  const inset = border(ds.tileSize);
  return {
    x: fromCoord(p.x, ds.tileSize, inset),
    y: fromCoord(p.y, ds.tileSize, inset),
  };
}

const HELD_UI = {
  newUi: (): PositionUi => HOLD.start({ cursor: newCursor() }, { held: null }),

  /** What a held piece can reach is the replaced board's. The cursor is
   * only a place on the grid, so it stays. */
  changedState(ui: PositionUi): void {
    HOLD.of(ui).held = null;
  },
};

/** What a hold asks of the rules on a state's board. */
interface HoldOn<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
> {
  rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
  spaceOf(s: PositionState<P, B>): GridSpace;
}

/** The piece on cell `at`, held by that cell; `null` where none stands
 * there. */
function pieceAt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  carrying: CarryingMove,
  on: HoldOn<P, M, B, D>,
  s: PositionState<P, B>,
  at: Point,
): HeldPiece | null {
  const { w, h } = s.board;
  if (at.x < 0 || at.y < 0 || at.x >= w || at.y >= h) return null;
  const pieces = s.position[carrying.pieces];
  const piece = pieces[at.y * w + at.x];
  if (piece === 0) return null;
  const from = pieces.indexOf(piece);
  const first = squareAt(from, s.board);
  return {
    from,
    at: from,
    grip: { x: at.x - first.x, y: at.y - first.y },
    reach: reachOf(carrying, on.rulesOf(s), on.spaceOf(s), s.position, from),
  };
}

/** The input of a game whose pieces are held and taken by `carrying`. */
export function holdInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(carrying: CarryingMove, on: HoldOn<P, M, B, D>) {
  type State = PositionState<P, B>;

  const pickUp = (s: State, ui: PositionUi, at: Point): boolean => {
    const held = pieceAt(carrying, on, s, at);
    if (held !== null) HOLD.of(ui).held = held;
    return held !== null;
  };

  /** The left button at square `pointed`: a press picks up the piece there,
   * a drag carries it to the reachable square nearest the pointer, and the
   * release puts it down. */
  const pointerHold = (
    s: State,
    ui: PositionUi,
    { cursor, held }: { cursor: GridCursor; held: HeldPiece | null },
    pointed: Point,
    button: number,
  ): Journey | UiUpdate | null => {
    if (button === LEFT_BUTTON) {
      // The pointer takes over, so what the keyboard held is put back: a
      // drag would move it.
      const hid = hideCursor(cursor);
      HOLD.of(ui).held = null;
      return pickUp(s, ui, pointed) || hid || held !== null ? UI_UPDATE : null;
    }
    if (held === null) return null;
    if (button === LEFT_RELEASE) return putDown(ui, held);
    const { grip, reach } = held;
    const at = nearest(reach, pointed.x - grip.x, pointed.y - grip.y, s.board);
    if (at === held.at) return null;
    HOLD.of(ui).held = { ...held, at };
    return UI_UPDATE;
  };

  return {
    ...HELD_UI,

    interpretMove(
      s: State,
      ui: PositionUi,
      ds: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): Journey | UiUpdate | null {
      const button = stripModifiers(rawButton);
      const { w, h } = s.board;
      // `newUi` gives one: absent, the `Ui` is another game's.
      const { cursor } = ui;
      const { held } = HOLD.of(ui);
      if (cursor === undefined) throw new Error("position: a hold with no cursor");
      if (button === LEFT_BUTTON || button === LEFT_DRAG || button === LEFT_RELEASE)
        return pointerHold(s, ui, { cursor, held }, pointedAt(ds, p), button);
      if (isCursorMove(button)) {
        if (held === null) return moveCursor(cursor, button, w, h) ? UI_UPDATE : null;
        return walkHeld(ui, cursor, held, button, s.board);
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
        const shown = showCursor(cursor);
        if (held !== null) return putDown(ui, held);
        return pickUp(s, ui, cursor) || shown ? UI_UPDATE : null;
      }
      if (isCancelKey(button)) {
        if (held === null) return hideCursor(cursor) ? UI_UPDATE : null;
        // The cursor went with the piece, so it goes back with it.
        moveTo(cursor, held, held.from, s.board);
        HOLD.of(ui).held = null;
        return UI_UPDATE;
      }
      return null;
    },
  };
}
