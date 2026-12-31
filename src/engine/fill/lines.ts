/**
 * How the cells of a square board lie where its lines are drawn in another
 * order than they are stored in, row and column alike: what a view of the
 * board (`view.ts`) and whatever gives it its order read.
 */

import type { Point } from "../contract/types.ts";
import type { FillBoard } from "./board.ts";

/** How the cells of a board `w` wide lie in the view drawn in the order
 * `lines`: the board's cell each view's cell shows, and the other way. */
export class Seen {
  /** Each line's place. */
  readonly places: Int32Array;

  constructor(
    readonly lines: Int32Array,
    readonly w: number,
  ) {
    this.places = new Int32Array(lines.length);
    lines.forEach((l, i) => {
      this.places[l] = i;
    });
  }

  /** The board's cell view cell `c` shows. */
  boardCell = (c: number): number =>
    this.lines[Math.floor(c / this.w)] * this.w + this.lines[c % this.w];

  /** The view's cell that shows board cell `c`. */
  viewCell = (c: number): number =>
    this.places[Math.floor(c / this.w)] * this.w + this.places[c % this.w];

  boardPoint = <P extends Point>(p: P): P => ({
    ...p,
    x: this.lines[p.x],
    y: this.lines[p.y],
  });

  viewPoint = <P extends Point>(p: P): P => ({
    ...p,
    x: this.places[p.x],
    y: this.places[p.y],
  });
}

/** A board drawn in an order, as its view holds it: the line each place
 * shows. */
export type Viewed = FillBoard & { readonly lines: Int32Array };

/** The line drawn at place `i` of `b`: a view's line there, and on a board
 * drawn as it is stored, line `i`. */
export const shownLine = (b: FillBoard, i: number): number =>
  (b as Partial<Viewed>).lines?.[i] ?? i;
