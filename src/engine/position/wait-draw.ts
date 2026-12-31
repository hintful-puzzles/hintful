/**
 * How a board of pieces that wait for others draws the marks between them
 * (`waits.ts`): a knot on each piece that waits, and the collection's path
 * arrow (`path-arrow.ts`) from that knot onto each piece it waits for, since
 * a mark the player cannot see at a glance is no help in planning. Where a
 * piece's knot sits, and what outline an arrow meets, is its board's.
 */

import { COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { stepMarks } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { liveDrag } from "../input/pointer.ts";
import { connection, type Outline, type Segment } from "../render/path-arrow.ts";
import type { PositionUi } from "./input.ts";
import { WAITS } from "./wait-input.ts";
import { WAIT, type Wait } from "./waits.ts";

/** A mark's arrow, where it runs in pixels. */
export interface WaitLine {
  readonly key: string;
  readonly segment: Segment;
  readonly color: number;
}

/** The knot on a piece that waits, round `at`, in pixels. */
export const knotOutline = (ts: number, at: Point) => ({
  disc: { at, r: Math.max(2, Math.round(ts / 6)) },
});

/** The line of `key` in `color` between `from` and `to`, where there is room
 * for one. Its key holds where it runs, so a tile it moves on is painted
 * again. */
export function waitLine(
  key: string,
  ts: number,
  from: Outline,
  to: Outline,
  color: number,
): WaitLine | null {
  const segment = connection(ts, from, to);
  if (segment === null) return null;
  const { tail, tip } = segment;
  const where = [tail.x, tail.y, tip.x, tip.y].map(Math.round).join(",");
  return { key: `${key}:${color}:${where}`, segment, color };
}

/** The marks drawn as lines, each list in its color: the player's in
 * `colors.wait`, the mistakes, the hint's, and the one a drag is aiming in
 * `colors.held`. */
export function marksShown(
  waits: readonly Wait[],
  mistakes: readonly Wait[],
  marked: Parameters<typeof stepMarks>[0],
  ui: PositionUi,
  colors: { readonly wait: number; readonly held: number },
): readonly (readonly [color: number, marks: readonly Wait[]])[] {
  return [
    [colors.wait, waits],
    [COL_ERROR, mistakes],
    [COL_HINT_OUTLINE, stepMarks(marked).of("outline", WAIT)],
    [colors.held, aimedMark(ui)],
  ];
}

/** The mark a drag let go where it is would make, or take off. */
function aimedMark(ui: PositionUi): readonly Wait[] {
  const pressed = liveDrag(WAITS.peek(ui).pressed);
  if (pressed === null || pressed.of.aim === null) return [];
  return [{ wait: pressed.of.path, on: pressed.of.aim }];
}

/** The piece held for a mark: the one dragged from, or picked. */
export function heldPiece(ui: PositionUi): number | null {
  const { picked = null, pressed: press = null } = WAITS.peek(ui);
  const pressed = liveDrag(press);
  return pressed?.dragged ? pressed.of.path : picked;
}

/** The piece the player holds a press on and has not dragged from, which
 * its board traces so it can be followed. */
export function pressedPiece(ui: PositionUi): number | null {
  const pressed = liveDrag(WAITS.peek(ui).pressed);
  return pressed === null || pressed.dragged ? null : pressed.of.path;
}
