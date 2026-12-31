/**
 * A slide of a whole line of the grid, as the player makes it: a line, and how
 * far it goes and which way. The compiled move takes its distance round the
 * line, where one square back is all but one on, so it cannot say the way.
 */

import type { Point, Size } from "../contract/types.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { namedMove } from "./named-move.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";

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

/** `m`, where it is a line's slide and no other move. Only a compiled move has
 * a name, whatever its binders are called. */
export const asLineSlide = (m: unknown): LineSlide | null =>
  typeof m === "object" && m !== null && !("move" in m) && "slide" in m
    ? (m as LineSlide)
    : null;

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
  const move = namedMove<M>(slides, { [line]: slide, [to]: cells[on], [distance]: on });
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

/** The slide that took `before` to `after`, where `slid` did: it is the last
 * move of one of them, and something else, such as a Solve, may have changed
 * the board between the two. An undo's is the other way. */
export function slideBetween(
  before: { readonly position: Layers; readonly slid: LineSlide | null },
  after: { readonly position: Layers; readonly slid: LineSlide | null },
  back: boolean,
  sp: GridSpace,
): LineSlide | null {
  const { slid } = back ? before : after;
  if (slid === null) return null;
  const by = back ? -slid.by : slid.by;
  return slidWhole(before.position, after.position, sp.lineCells[slid.slide], by)
    ? { slide: slid.slide, by }
    : null;
}

/** The line through the square `at` that a step of `(dx, dy)` goes along:
 * `describedSpace` numbers the rows and then the columns. */
export const lineAlong = (at: Point, dx: number, { h }: Size): number =>
  dx === 0 ? h + at.x : at.y;

/** Where the arrow is that points the way `slide` goes: `arrowSlide`'s
 * inverse. */
export const arrowOf = ({ slide, by }: LineSlide, { w, h }: Size): Point =>
  slide < h ? { x: by < 0 ? -1 : w, y: slide } : { x: slide - h, y: by < 0 ? -1 : h };

/** Every place off the grid where an arrow may be, clockwise from above the
 * first column. */
export function arrowPlaces({ w, h }: Size): Point[] {
  const across = Array.from({ length: w }, (_, x) => x);
  const down = Array.from({ length: h }, (_, y) => y);
  return [
    ...across.map((x) => ({ x, y: -1 })),
    ...down.map((y) => ({ x: w, y })),
    ...across.map((x) => ({ x: w - 1 - x, y: h })),
    ...down.map((y) => ({ x: -1, y: h - 1 - y })),
  ];
}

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
