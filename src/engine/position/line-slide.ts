/**
 * A slide of a whole line of the grid, as the player makes it: a line, and how
 * far it goes and which way. The compiled move takes its distance round the
 * line, where one square back is all but one on, so it cannot say the way.
 */

import type { Point, Size } from "../contract/types.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";

/** The move `slides`, whose binders are a `line`, the cell `to` that its
 * first cell's piece goes to, and `by`, that cell's place along it. */
export interface SlidingMove {
  readonly slides: string;
  readonly line: string;
  readonly to: string;
  readonly by: string;
  /** Whether a square slides its lines too, as the arrows at their ends do:
   * by a drag, and by the keys, whose cursor then walks the squares. */
  readonly squares?: true;
}

/** The line `slide` slid `by` squares: on where that is more than 0, right or
 * down, and back where it is less. It is never 0, nor a whole turn. */
export interface LineSlide {
  readonly slide: number;
  readonly by: number;
}

/** The compiled move that `m` is, or `null` where `m` is no slide of a line of
 * the grid, or the rules refuse it. A save's moves are read as they come, so
 * `m` may hold anything. */
export function compiledSlide<P extends Layers, M extends { readonly move: string }>(
  { slides, line, to, by: distance }: SlidingMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  p: P,
  { slide, by }: LineSlide,
): M | null {
  if (!sp.lines.includes(slide) || !Number.isInteger(by) || by === 0) return null;
  const cells = sp.lineCells[slide];
  if (Math.abs(by) >= cells.length) return null;
  const on = by < 0 ? by + cells.length : by;
  // The compiler holds the move to these three binders.
  const move = {
    move: slides,
    [line]: slide,
    [to]: cells[on],
    [distance]: on,
  } as unknown as M;
  return rules.legal(p, move) ? move : null;
}

/** Whether `after` is `before` with the line `cells` slid `by` squares round
 * itself, in each layer that changed, and nothing else changed. */
export function slidWhole(
  before: Layers,
  after: Layers,
  cells: readonly number[],
  by: number,
): boolean {
  const n = cells.length;
  return Object.entries(before).every(([name, was]) => {
    const now = after[name];
    if (now.every((v, c) => v === was[c])) return true;
    const expected = was.slice();
    cells.forEach((c, i) => {
      expected[cells[(i + by + n) % n]] = was[c];
    });
    return now.every((v, c) => v === expected[c]);
  });
}

/** The line through the square `at` that a step of `(dx, dy)` goes along:
 * `describedSpace` numbers the rows and then the columns. */
export const lineAlong = (at: Point, dx: number, { h }: Size): number =>
  dx === 0 ? h + at.x : at.y;

/** The slide that the arrow at `at` points, one square off the grid: its line
 * one square toward it. `null` where no line ends there. */
export function arrowSlide({ x, y }: Point, { w, h }: Size): LineSlide | null {
  const inRow = y >= 0 && y < h;
  const inColumn = x >= 0 && x < w;
  if (inRow && (x === -1 || x === w))
    return { slide: lineAlong({ x, y }, 1, { w, h }), by: x === -1 ? -1 : 1 };
  if (inColumn && (y === -1 || y === h))
    return { slide: lineAlong({ x, y }, 0, { w, h }), by: y === -1 ? -1 : 1 };
  return null;
}
