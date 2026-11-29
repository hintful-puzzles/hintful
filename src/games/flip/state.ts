/** Flip's data model: params, state, moves and the `Ui`. */

import type { GridCursor } from "../../engine/input/pointer.ts";
import { describedSpace, perBoard } from "../../engine/solve/describe-runtime.ts";
import * as flip from "../../generated/games/flip/flip.compiled.ts";

// --- types ----------------------------------------------------------

export type MatrixType = "crosses" | "random";

export interface FlipParams {
  w: number;
  h: number;
  matrixType: MatrixType;
}

export interface FlipState {
  readonly w: number;
  readonly h: number;
  /** wh×wh GF(2) toggle matrix: row i is the set of lights cell i flips. It is
   * fixed for the game and shared by reference across its states (upstream
   * reference-counts it), so a move clones only the grid. */
  readonly matrix: Uint8Array;
  /** wh cells; 1 = unlit, still to be lit: the description's position. */
  readonly grid: Int32Array;
  readonly moves: number;
}

/** The board as the description deals it: its matrix's rows as the squares
 * each press flips, kept for the matrix's life. */
const dealtOf = perBoard(
  (matrix: Uint8Array, wh: number): flip.Dealt => ({
    flips: Array.from({ length: wh }, (_, i) =>
      Array.from({ length: wh }, (_, j) => j).filter((j) => matrix[i * wh + j] === 1),
    ),
  }),
);

/** The description's rules on `s`'s board. */
export function rulesOf(s: FlipState) {
  return flip.rules(
    describedSpace(flip.units, s.w, s.h),
    dealtOf(s.matrix, s.w * s.h),
    [],
  );
}

export type FlipMove =
  | { kind: "flip"; x: number; y: number }
  /** Solve: every press of the solution at once. */
  | { kind: "solution"; mask: number[] };

export interface FlipUi {
  cursor: GridCursor;
}
