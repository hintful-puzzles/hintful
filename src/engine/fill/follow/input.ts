/**
 * The input of a board of linked chains (`play.follow`, upstream
 * signpost.c's): a drag from a square to another links them, the left button
 * reading the square pressed as the one before and the right as the one
 * after; a drag off the board takes links off. Enter and Space carry the same
 * drag with the keyboard cursor, and X and Shift+X unlink at it.
 */

import { fromCoord } from "../../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { drag, type PointerAction } from "../../input/hint-gesture.ts";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  type GridDrag,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  liveDrag,
  moveCursor,
  moveDrag,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../../input/pointer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";
import { type Chains, chainFrom, chainSlot, chainsOf, setOfNumber } from "./follow.ts";

/** How far in from the canvas's top and left the first square lies. */
export const FOLLOW_BORDER = 1;

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

/** A drag from a square, in pixels, with the square it began on. That square
 * is the one before, and with a secondary drag the one after. */
export type FollowDrag = GridDrag<{ readonly from: number }>;

/** What a board of linked chains keeps in the `Ui`: the drag from a square,
 * `null` where none is under way. */
export const followUi = modeSlot<{ drag: FollowDrag | null }>("follow");

export interface FollowInput<D> {
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The edit letting the live drag go would make, `null` for none. */
  released(board: FillBoard, ui: FillUi, ts: number): Edit | null;
  /** The drag that makes a hint step's link. */
  gesture(board: FillBoard, ds: D, move: Edit): PointerAction[];
}

/** The square at pixel `p`, -1 off the board. */
export function followSquareAt(
  b: { readonly w: number; readonly h: number },
  ts: number,
  p: Point,
): number {
  const x = fromCoord(p.x, ts, FOLLOW_BORDER);
  const y = fromCoord(p.y, ts, FOLLOW_BORDER);
  return x >= 0 && x < b.w && y >= 0 && y < b.h ? y * b.w + x : -1;
}

/** The middle of square `c` in pixels. */
const followMiddle = (w: number, ts: number, c: number): Point => ({
  x: (c % w) * ts + FOLLOW_BORDER + Math.floor(ts / 2),
  y: Math.floor(c / w) * ts + FOLLOW_BORDER + Math.floor(ts / 2),
});

/** Whether square `from`, which may link elsewhere already, may link to `to`:
 * its arrow reaches it, the two are in different chains, neither is the
 * given end the link would go past, and two numbers of the sequence are
 * consecutive. */
function mayLink(board: FillBoard, chains: Chains, from: number, to: number): boolean {
  if (from === to || chains.valueTo(from, to) === 0) return false;
  const n = board.values.length;
  if (chains.given[from] === n || chains.given[to] === 1) return false;
  // One chain already, or a loop made by linking them.
  let head = from;
  for (let k = 0; k < n && chains.prev[head] >= 0; k++) head = chains.prev[head];
  if (chainFrom(chains, head).includes(to)) return false;
  const [a, z] = [chainSlot.of(board)[from], chainSlot.of(board)[to]];
  return a <= 0 || a > n || z <= 0 || z > n || a === z - 1;
}

/** The link from `from` to `to`, which takes the place of the link into
 * `to`. */
const linkEdit = (chains: Chains, from: number, to: number): Edit => {
  const into = chains.prev[to];
  return {
    set: [
      ...(into >= 0 && into !== from ? [into, 0] : []),
      from,
      chains.valueTo(from, to),
    ],
  };
};

/** Both of square `c`'s links taken off; `null` where it has none the player
 * may take. */
function unlinkEdit(
  board: FillBoard,
  chains: Chains,
  squares: readonly number[],
): Edit | null {
  const gone = new Set<number>();
  for (const c of squares) {
    if (chains.next[c] >= 0) gone.add(c);
    if (chains.prev[c] >= 0) gone.add(chains.prev[c]);
  }
  const set = [...gone]
    .filter((c) => !board.fixed[c])
    .sort((a, b) => a - b)
    .flatMap((c) => [c, 0]);
  return set.length > 0 ? { set } : null;
}

/** What breaks up square `c`'s lettered chain: every square of its set, or
 * `c` alone where its chain is numbered from a given. */
function setMates(board: FillBoard, c: number): number[] {
  const n = board.values.length;
  const num = chainSlot.of(board);
  const set = setOfNumber(n, num[c]);
  if (set === 0) return [c];
  return Array.from({ length: n }, (_, i) => i).filter(
    (i) => setOfNumber(n, num[i]) === set,
  );
}

/** The edit a drag let go on square `to` (-1 off the board) makes. */
function droppedOn(
  module: FillModule,
  board: FillBoard,
  held: FollowDrag,
  to: number,
): Edit | null {
  const chains = chainsOf(module, board);
  const { from } = held.of;
  const before = !held.secondary;
  if (to === from) return null;
  if (to < 0) return unlinkEdit(board, chains, before ? [from] : setMates(board, from));
  const [a, z] = before ? [from, to] : [to, from];
  return mayLink(board, chains, a, z) ? linkEdit(chains, a, z) : null;
}

/** A press on the board: a drag from a number, after it with the left button
 * and before it with the right, where one can follow or precede it. */
function pressed(
  module: FillModule,
  board: FillBoard,
  ui: FillUi,
  ts: number,
  p: Point,
  button: number,
): UiUpdate | null {
  const before = button === LEFT_BUTTON;
  const slot = followUi.of(ui);
  if (ui.cursor.visible) {
    ui.cursor.visible = false;
    slot.drag = null;
  }
  const c = followSquareAt(board, ts, p);
  if (c < 0) return null;
  const given = chainsOf(module, board).given[c];
  // Nothing follows the last number, and nothing precedes the first.
  if (given === (before ? board.values.length : 1)) return null;
  slot.drag = beginDrag({ from: c }, p, button);
  return UI_UPDATE;
}

/** `x` unlinks the cursor's square, and `X` every square of its set. */
function unlinkKey(
  module: FillModule,
  board: FillBoard,
  ui: FillUi,
  button: number,
): Edit | UiUpdate | null {
  const key = String.fromCharCode(button);
  if ((key !== "x" && key !== "X") || !ui.cursor.visible) return null;
  const c = ui.cursor.y * board.w + ui.cursor.x;
  const chains = chainsOf(module, board);
  return unlinkEdit(board, chains, key === "x" ? [c] : setMates(board, c)) ?? UI_UPDATE;
}

/** What letting the drag go where its pointer is makes. */
function releasedOn(
  module: FillModule,
  board: FillBoard,
  ui: FillUi,
  ts: number,
): Edit | null {
  const held = liveDrag(followUi.of(ui).drag);
  if (held === null) return null;
  return droppedOn(
    module,
    board,
    held,
    followSquareAt(board, ts, { x: held.ex, y: held.ey }),
  );
}

export function followInput<D extends Tiled>(module: FillModule): FollowInput<D> {
  return {
    released: (board, ui, ts) => releasedOn(module, board, ui, ts),
    interpretMove(board, ui, ds, p, raw) {
      const ts = ds.tileSize;
      const { w, h } = board;
      const button = stripModifiers(raw);
      const slot = followUi.of(ui);
      const cursorAt = () => followMiddle(w, ts, ui.cursor.y * w + ui.cursor.x);
      const letGo = (): Edit | UiUpdate => {
        const edit = releasedOn(module, board, ui, ts);
        slot.drag = null;
        return edit ?? UI_UPDATE;
      };
      if (isCursorMove(button)) {
        const changed = moveCursor(ui.cursor, button, w, h);
        const held = liveDrag(slot.drag);
        if (held) {
          const { x, y } = cursorAt();
          moveDrag(held, x, y);
        }
        return changed || held ? UI_UPDATE : null;
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
        if (!ui.cursor.visible) {
          ui.cursor.visible = true;
          return UI_UPDATE;
        }
        if (liveDrag(slot.drag)) return letGo();
        slot.drag = beginDrag(
          { from: ui.cursor.y * w + ui.cursor.x },
          cursorAt(),
          button,
        );
        return UI_UPDATE;
      }
      if (button === LEFT_BUTTON || button === RIGHT_BUTTON)
        return pressed(module, board, ui, ts, p, button);
      if ((button === LEFT_DRAG || button === RIGHT_DRAG) && slot.drag) {
        moveDrag(slot.drag, p.x, p.y);
        return UI_UPDATE;
      }
      if ((button === LEFT_RELEASE || button === RIGHT_RELEASE) && slot.drag) {
        moveDrag(slot.drag, p.x, p.y);
        return letGo();
      }
      return unlinkKey(module, board, ui, button);
    },
    gesture(board, ds, move) {
      const chains = chainsOf(module, board);
      const set = move.set ?? [];
      const out: PointerAction[] = [];
      for (let i = 0; i < set.length; i += 2) {
        if (set[i + 1] === 0) continue;
        const to = chains.target(set[i], set[i + 1]);
        out.push(
          drag(
            followMiddle(board.w, ds.tileSize, set[i]),
            followMiddle(board.w, ds.tileSize, to),
          ),
        );
      }
      return out;
    },
  };
}
