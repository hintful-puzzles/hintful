/**
 * Where a held piece can be taken. A piece is the cells of a layer that hold
 * its number, and it is taken anywhere a line of one compiled move of that
 * piece alone brings it.
 */

import type { Point } from "../contract/types.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";

/** The move `carries`, which takes the piece of layer `pieces` whose first
 * cell is its binder `hold` one cell, toward that cell's neighbor `toward`. */
export interface CarryingMove {
  readonly carries: string;
  readonly pieces: string;
  readonly hold: string;
  readonly toward: string;
}

/** A piece taken from where its first cell is, `hold`, to where that cell
 * lands, `to`. The route is no part of it, so however a piece is taken to a
 * place, the move is the same. */
export interface Journey {
  readonly hold: number;
  readonly to: number;
}

/** A piece the player holds. */
export interface HeldPiece {
  /** Its first cell where it was picked up, and where it would be put down. */
  readonly from: number;
  readonly at: number;
  /** How far the cell it is held by is from its first cell. */
  readonly grip: Point;
  /** Each cell its first cell can be taken to, with the position there. */
  readonly reach: ReadonlyMap<number, Layers>;
}

/**
 * Each cell the first cell of the piece at `hold` can be taken to, its own
 * included, with the position there, reached by a shortest line. Empty where
 * `hold` is not the first cell of a piece. Each step is played by the rules,
 * so a move that does not take the piece whole, and nothing else, is an error
 * and never a wrong reach.
 */
export function reachOf<P extends Layers, M extends { readonly move: string }>(
  { carries, pieces, hold: holds, toward }: CarryingMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  start: P,
  hold: number,
): ReadonlyMap<number, P> {
  const reached = new Map<number, P>();
  const piece = start[pieces][hold];
  if (!piece || start[pieces].indexOf(piece) !== hold) return reached;
  reached.set(hold, start);
  // A map lists what is added to it while it is read, so this is the queue.
  for (const [from, p] of reached) {
    for (const to of sp.adj4[from]) {
      if (reached.has(to)) continue;
      // The compiler types a move by its binders, which these two are.
      const move = { move: carries, [holds]: from, [toward]: to } as unknown as M;
      if (!rules.legal(p, move)) continue;
      const next = rules.play(p, move);
      if (!takenWhole(p[pieces], next[pieces], piece, sp.w, from, to))
        throw new Error(`${carries}: piece ${piece} is not taken whole`);
      reached.set(to, next);
    }
  }
  return reached;
}

/** The one way a piece goes: along the rows or along the columns. */
export type Axis = "row" | "column";

/**
 * The one axis `rules` let the piece at `hold` be carried along on `alone`,
 * or `null` where they let it go along both or neither. `alone` is a bare
 * board but for the piece, so nothing in its way is taken for a rule.
 */
export function onlyAxis<P extends Layers, M extends { readonly move: string }>(
  { carries, hold: holds, toward }: CarryingMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  alone: P,
  hold: number,
): Axis | null {
  const goes = sp.adj4[hold].filter((to) =>
    rules.legal(alone, { move: carries, [holds]: hold, [toward]: to } as unknown as M),
  );
  const rowOf = (c: number): number => Math.floor(c / sp.w);
  const along = goes.filter((to) => rowOf(to) === rowOf(hold)).length;
  if (goes.length === 0) return null;
  return along === goes.length ? "row" : along === 0 ? "column" : null;
}

/** Whether `after` is `before` with each cell of `piece` moved as `from` is
 * to `to`, on a grid `w` wide, and nothing else changed. */
function takenWhole(
  before: Layers[string],
  after: Layers[string],
  piece: number,
  w: number,
  from: number,
  to: number,
): boolean {
  const dx = (to % w) - (from % w);
  const dy = Math.floor(to / w) - Math.floor(from / w);
  const expected = before.map((v) => (v === piece ? 0 : v));
  for (let c = 0; c < before.length; c++) {
    if (before[c] !== piece) continue;
    const x = (c % w) + dx;
    const landed = c + dy * w + dx;
    if (x < 0 || x >= w || landed < 0 || landed >= before.length) return false;
    // Another piece there would be overwritten.
    if (expected[landed] !== 0) return false;
    expected[landed] = piece;
  }
  return expected.every((v, c) => after[c] === v);
}
