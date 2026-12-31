/**
 * A player's divider between two lines of a square board (`play.dividers`),
 * drawn as a wall across the board: on a board whose rows and columns stand
 * for the same things (upstream Group's elements), one divider rules the gap
 * between two rows and the gap between the same two columns. The board keeps,
 * for each line `a`, the line `b` its divider waits for, `-1` where it has
 * none, and draws it while `b` follows `a`. A press in the margin of line
 * labels between two labels toggles the divider there, and `|` and `-` the
 * one after the cursor's column or row.
 */

import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { LEFT_BUTTON, RIGHT_BUTTON } from "../../input/pointer.ts";
import { BOTTOM, LEFT, RIGHT, TOP } from "../../render/region-walls.ts";
import type { FillBoard } from "../board.ts";
import type { FillExtra } from "../extra.ts";
import { boardSlot, type ExtraPart, layerPlayed } from "../state.ts";
import {
  PASS,
  showsCursor,
  type TypedAnswer,
  type TypedPress,
} from "../typed-extra.ts";

/** Toggles the divider after line `a`, which waits for line `b`. */
export interface DividerMove {
  readonly type: "divider";
  readonly a: number;
  readonly b: number;
}

/** `|`: the divider after the cursor's column. */
export const KEY_BAR = 0x7c;
/** `-`: the divider after the cursor's row. */
export const KEY_MINUS = 0x2d;

/** For each line, the line its divider waits for, `-1` where it has none. */
export const dividersSlot = boardSlot<Int32Array>("dividers");

function isDividerShaped(move: unknown): move is DividerMove {
  if (typeof move !== "object" || move === null) return false;
  const m = move as Partial<Record<keyof DividerMove, unknown>>;
  return m.type === "divider" && Number.isInteger(m.a) && Number.isInteger(m.b);
}

/** The board after `move`: its divider set where it was not, and taken away
 * where it was. */
function applyDivider(board: FillBoard, move: DividerMove): FillBoard {
  const dividers = dividersSlot.peek(board);
  const lines = dividers?.length ?? 0;
  if (dividers === null || [move.a, move.b].some((l) => l < 0 || l >= lines))
    throw new Error(`divider: no lines ${move.a} and ${move.b}`);
  const next = dividers.slice();
  next[move.a] = next[move.a] === move.b ? -1 : move.b;
  return dividersSlot.put(board, next);
}

export const dividersPart: ExtraPart<Int32Array, DividerMove> = {
  name: "dividers",
  claims: (module) => module.play?.dividers === true,
  fresh: (_module, _sp, board) => new Int32Array(board.w).fill(-1),
  played: layerPlayed("dividers"),
  asDealt: (dividers) => dividers.slice().fill(-1),
  // Each between the two places whose lines it waits for.
  viewed: (dividers, lines) =>
    lines.map((l, i) =>
      i + 1 < lines.length && dividers[l] === lines[i + 1] ? i + 1 : -1,
    ),
  move: {
    shaped: isDividerShaped,
    apply: applyDivider,
    across: (move, line) => ({ ...move, a: line(move.a), b: line(move.b) }),
  },
};

/** The line drawn after line `a`: the next, since a board in an order is
 * drawn and pressed as its view, each line at its place (`view.ts`). */
const following = (a: number): number => a + 1;

/** Whether `dividers` has one drawn after line `a`. */
const ruledAfter = (dividers: Int32Array, a: number): boolean =>
  a >= 0 && dividers[a] === following(a);

/** The divider move for the gap after line `a`, of a board `n` lines across. */
const gapAfter = (a: number, n: number): DividerMove | null =>
  a < 0 || a + 1 >= n ? null : { type: "divider", a, b: following(a) };

/** The sides of cell `(x, y)` a divider runs along, as `regionWalls` numbers
 * a wall's. */
function dividerSides(board: FillBoard, x: number, y: number): number {
  const dividers = dividersSlot.peek(board);
  if (dividers === null) return 0;
  return (
    (ruledAfter(dividers, y - 1) ? TOP : 0) |
    (ruledAfter(dividers, x - 1) ? LEFT : 0) |
    (ruledAfter(dividers, y) ? BOTTOM : 0) |
    (ruledAfter(dividers, x) ? RIGHT : 0)
  );
}

/** The divider move a press at `p` makes on a board whose first cell lies
 * `origin` in from the canvas's top and left, a cell every `pitch`: in the
 * margin of labels before the columns' or the rows' start, the gap between
 * two labels nearest the press, as upstream Group's; `null` elsewhere, and on
 * a board with none. */
export function dividerAt(
  board: FillBoard,
  origin: number,
  pitch: number,
  p: Point,
): DividerMove | null {
  if (dividersSlot.peek(board) === null) return null;
  const across = (v: number, n: number) => v >= origin && v < origin + n * pitch;
  const nearest = (v: number) => Math.round((v - origin) / pitch) - 1;
  if (p.y < origin && across(p.x, board.w)) return gapAfter(nearest(p.x), board.w);
  if (p.x < origin && across(p.y, board.h)) return gapAfter(nearest(p.y), board.h);
  return null;
}

/** A press of either button between two labels, and `|` and `-`, the one after
 * the cursor's column and after its row. */
function interpret({ b, ui, p, button, origin, pitch }: TypedPress): TypedAnswer {
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON)
    return dividerAt(b, origin, pitch, p) ?? PASS;
  if (button !== KEY_BAR && button !== KEY_MINUS) return PASS;
  if (showsCursor(ui)) return UI_UPDATE;
  return button === KEY_BAR ? gapAfter(ui.cursor.x, b.w) : gapAfter(ui.cursor.y, b.h);
}

export const dividers: FillExtra = {
  has: (play) => play.dividers === true,
  colors: () => ({ walls: true }),
  typed: () => ({ interpret }),
  drawn: () => ({ walls: dividerSides }),
};
