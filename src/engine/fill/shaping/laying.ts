/** What differs between the boards whose shapes are laid: which shapes there are,
 * and what laying one, or tapping with one in hand, does to the board. */

import type { Polyominoes } from "../../board/polyominoes.ts";
import type { Point } from "../../contract/types.ts";
import type { FillBoard } from "../board.ts";
import type { Edit } from "../edit.ts";

/** One way of a shape: its squares, from the least across and down. */
export type Way = Polyominoes["lyings"][number]["cells"];

export interface Laying {
  /** The shapes' letters, which are their keys. A shape is known by its place
   * here. */
  readonly letters: string;
  /** Each shape's ways to lie, the first as it is drawn on its key. */
  readonly ways: readonly (readonly Way[])[];
  /** What the key that puts a shape back is called: what a press then draws. */
  readonly back: string;
  /** Whether the cursor walks the half grid, and not the squares. */
  readonly halfGrid: boolean;
  /** The squares way `way` of `shape` goes on, held with its middle at `at`,
   * in squares from the grid's corner; `null` where it goes on none. */
  placedAt(b: FillBoard, shape: number, way: number, at: Point): number[] | null;
  /** Laying a shape on the squares `G`, `null` where it lies there already. */
  layEdit(b: FillBoard, G: readonly number[]): Edit | null;
  /** What passing over the squares `path` with `shape` in hand writes, on a
   * board whose squares take its letter. With `closes`, the pass is over. */
  readonly pencil?: (
    b: FillBoard,
    shape: number,
    path: readonly number[],
    closes: boolean,
  ) => Edit | null;
  /** Taking up the piece on square `c`, `null` where none lies there: what a
   * tap does, on a board whose squares take no letter. */
  readonly takeUp?: (b: FillBoard, c: number) => Edit | null;
}

/** The ways of the shapes `letters` of `set`. */
export const waysOf = (set: Polyominoes, letters: string): Way[][] =>
  [...letters].map((letter) =>
    set.lyings.flatMap(({ shape, cells }) =>
      set.letters[shape] === letter ? [cells] : [],
    ),
  );

/** How far off the grid, in squares, a piece is still held over it. */
const REACH = 0.75;

/** Whether a piece held at `at` is over no part of the grid. */
export const offGrid = ({ w, h }: FillBoard, at: Point): boolean =>
  at.x < -REACH || at.y < -REACH || at.x > w + REACH || at.y > h + REACH;
