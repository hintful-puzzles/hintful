/**
 * A clue that is a number and an arrow (a clue's `arrowed`), as its one value
 * holds both: four times the number, plus the arrow's direction less one, the
 * direction as `step` numbers it. This is the one place that says so to the
 * engine; a description reads the two with `/ 4` and `mod 4 + 1`.
 */

import { ray, step } from "../solve/describe-runtime/lines.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";

/** The directions in order, up, down, left and right, as the ID writes them,
 * as text does, and as steps across the grid. */
export const ARROW_LETTERS = "UDLR";
const ARROW_TEXT = "^v<>";
const ARROW_STEPS = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
] as const;

/** A direction, as `step` numbers it from 1. */
export type ArrowWay = 1 | 2 | 3 | 4;
export const ARROW_WAYS: readonly ArrowWay[] = [1, 2, 3, 4];

export const arrowValue = (n: number, way: ArrowWay): number => 4 * n + way - 1;
export const arrowNumber = (v: number): number => v >> 2;
export const arrowWay = (v: number): ArrowWay => ((v & 3) + 1) as ArrowWay;

/** The clue as text: its number, then its arrow. */
export const arrowText = (v: number): string =>
  `${arrowNumber(v)}${ARROW_TEXT[arrowWay(v) - 1]}`;

/** The step across the grid the arrow points. */
export const arrowStep = (v: number): readonly [number, number] =>
  ARROW_STEPS[arrowWay(v) - 1];

/** The squares the arrow of a clue at `at` points at, nearest first. */
export function arrowSees(sp: GridSpace, at: number, v: number): readonly number[] {
  return ray(sp, at, step(sp, at, arrowWay(v)));
}
