/**
 * The links a board of buttons draws between a cell and a clue beside it (`buttons.ts`): which cells may hold one, the link two neighbors make, and the edit a drag makes of it.
 */

import { type GridDrag, LEFT_BUTTON } from "../../input/pointer.ts";
import { type ClueList, clueAt } from "../../solve/describe-runtime.ts";
import { type FillBoard, listOf } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import type { ButtonPlay } from "./buttons.ts";

/** The clues a link joins a cell to, where the board has links. */
export function cluesOf<C>(play: ButtonPlay, b: FillBoard<C>): ClueList | null {
  const { links } = play;
  return links === undefined ? null : listOf(b.dealt, links.clue as keyof C);
}

/** Whether cell `c` may hold the link's near end: open, or the primary value,
 * and not dealt. */
export function linkable<C>(primary: number, b: FillBoard<C>, c: number): boolean {
  return !b.fixed[c] && (b.values[c] === 0 || b.values[c] === primary);
}

/** The link two orthogonal neighbors `a` and `z` make, as its near cell and
 * the clue's index, or `null` where they make none. */
export function joining<C>(
  play: ButtonPlay,
  b: FillBoard<C>,
  a: number,
  z: number,
): { c: number; q: number } | null {
  const clues = cluesOf(play, b);
  if (clues === null) return null;
  const ax = a % b.w;
  const zx = z % b.w;
  if (Math.abs(ax - zx) + Math.abs((a - ax) / b.w - (z - zx) / b.w) !== 1) return null;
  for (const [c, t] of [
    [a, z],
    [z, a],
  ]) {
    if (clueAt(clues, t) < 0 || !linkable(play.primary, b, c)) continue;
    return { c, q: clues.at.indexOf(t) };
  }
  return null;
}

/** The link edit joining cell `c` to the clue `q`'s cell, or parting them. */
export function linkEdit<C>(
  primary: number,
  b: FillBoard<C>,
  c: number,
  q: number,
): Edit {
  if (b.mark[c] === q) return { mark: [c, -1] };
  // A link pairs: the clue lets go of any other cell that named it.
  const mark: number[] = [];
  for (let o = 0; o < b.mark.length; o++)
    if (o !== c && b.mark[o] === q) mark.push(o, -1);
  mark.push(c, q);
  return b.values[c] === 0 ? { set: [c, primary], mark } : { mark };
}

/** The link the live drag draws: a left drag between a cell and the clue
 * beside it. */
export function dragLink<C>(
  play: ButtonPlay,
  b: FillBoard<C>,
  ui: FillUi,
  drag: GridDrag,
): Edit | null {
  const { sx, sy, ex, ey } = drag;
  if (ui.dragButton !== LEFT_BUTTON) return null;
  const got = joining(play, b, sy * b.w + sx, ey * b.w + ex);
  return got === null ? null : linkEdit(play.primary, b, got.c, got.q);
}
