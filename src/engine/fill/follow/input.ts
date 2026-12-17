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
  CURSOR_SELECT,
  CURSOR_SELECT2,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  moveCursor,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../../input/pointer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";
import { type Chains, chainFrom, chainsOf, setOfNumber } from "./follow.ts";

/** How far in from the canvas's top and left the first square lies. */
export const FOLLOW_BORDER = 1;

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

/** A drag from a square: where it began, whether that square is the one
 * before, and where the pointer is, in pixels. */
export interface FollowDrag {
  readonly from: number;
  readonly before: boolean;
  at: Point;
}

/** What a board of linked chains keeps in the `Ui`: the drag from a square,
 * `null` where none is under way. */
export const followUi = modeSlot<{ drag: FollowDrag | null }>("follow");

export interface FollowInput<C, D> {
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The edit letting the live drag go would make, `null` for none. */
  released(board: FillBoard<C>, ui: FillUi, ts: number): Edit | null;
  /** The drag that makes a hint step's link. */
  gesture(board: FillBoard<C>, ds: D, move: Edit): PointerAction[];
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
function mayLink<C>(
  board: FillBoard<C>,
  chains: Chains,
  from: number,
  to: number,
): boolean {
  if (from === to || chains.valueTo(from, to) === 0) return false;
  const n = board.values.length;
  if (chains.given[from] === n || chains.given[to] === 1) return false;
  // One chain already, or a loop made by linking them.
  let head = from;
  for (let k = 0; k < n && chains.prev[head] >= 0; k++) head = chains.prev[head];
  if (chainFrom(chains, head).includes(to)) return false;
  const [a, z] = [board.chain?.[from] ?? 0, board.chain?.[to] ?? 0];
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
function unlinkEdit<C>(
  board: FillBoard<C>,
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
function setMates<C>(board: FillBoard<C>, c: number): number[] {
  const n = board.values.length;
  const num = board.chain ?? new Int32Array(n);
  const set = setOfNumber(n, num[c]);
  if (set === 0) return [c];
  return Array.from({ length: n }, (_, i) => i).filter(
    (i) => setOfNumber(n, num[i]) === set,
  );
}

/** The edit a drag let go on square `to` (-1 off the board) makes. */
function droppedOn<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  held: FollowDrag,
  to: number,
): Edit | null {
  const chains = chainsOf(module, board);
  const { from, before } = held;
  if (to === from) return null;
  if (to < 0) return unlinkEdit(board, chains, before ? [from] : setMates(board, from));
  const [a, z] = before ? [from, to] : [to, from];
  return mayLink(board, chains, a, z) ? linkEdit(chains, a, z) : null;
}

/** A press on the board: a drag from a number, after it with the left button
 * and before it with the right, where one can follow or precede it. */
function pressed<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  ui: FillUi,
  ts: number,
  p: Point,
  before: boolean,
): UiUpdate | null {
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
  slot.drag = { from: c, before, at: { ...p } };
  return UI_UPDATE;
}

/** `x` unlinks the cursor's square, and `X` every square of its set. */
function unlinkKey<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  ui: FillUi,
  button: number,
): Edit | UiUpdate | null {
  const key = String.fromCharCode(button);
  if ((key !== "x" && key !== "X") || !ui.cursor.visible) return null;
  const c = ui.cursor.y * board.w + ui.cursor.x;
  const chains = chainsOf(module, board);
  return unlinkEdit(board, chains, key === "x" ? [c] : setMates(board, c)) ?? UI_UPDATE;
}

export function followInput<C, D extends Tiled>(
  module: FillModule<C>,
): FollowInput<C, D> {
  const released = (board: FillBoard<C>, ui: FillUi, ts: number): Edit | null => {
    const held = followUi.of(ui).drag;
    return held === null
      ? null
      : droppedOn(module, board, held, followSquareAt(board, ts, held.at));
  };

  return {
    released,
    interpretMove(board, ui, ds, p, raw) {
      const ts = ds.tileSize;
      const { w, h } = board;
      const button = stripModifiers(raw);
      const slot = followUi.of(ui);
      const cursorAt = () => followMiddle(w, ts, ui.cursor.y * w + ui.cursor.x);
      const letGo = (): Edit | UiUpdate => {
        const edit = released(board, ui, ts);
        slot.drag = null;
        return edit ?? UI_UPDATE;
      };
      if (isCursorMove(button)) {
        const changed = moveCursor(ui.cursor, button, w, h);
        if (slot.drag) slot.drag.at = cursorAt();
        return changed || slot.drag ? UI_UPDATE : null;
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
        if (!ui.cursor.visible) {
          ui.cursor.visible = true;
          return UI_UPDATE;
        }
        if (slot.drag) return letGo();
        slot.drag = {
          from: ui.cursor.y * w + ui.cursor.x,
          before: button === CURSOR_SELECT,
          at: cursorAt(),
        };
        return UI_UPDATE;
      }
      if (button === LEFT_BUTTON || button === RIGHT_BUTTON)
        return pressed(module, board, ui, ts, p, button === LEFT_BUTTON);
      if ((button === LEFT_DRAG || button === RIGHT_DRAG) && slot.drag) {
        slot.drag.at = { ...p };
        return UI_UPDATE;
      }
      if ((button === LEFT_RELEASE || button === RIGHT_RELEASE) && slot.drag) {
        slot.drag.at = { ...p };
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
