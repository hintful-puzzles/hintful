/**
 * The ways a board's lines leave it, where its ID marks them on the lines'
 * numbers (`segments/numbers.ts`'s `ends`): which sides of which squares, and
 * what a player calls each.
 */

import { type Clues, type FillBoard, listOf } from "./board.ts";
import type { FillDeal } from "./game-id.ts";
import type { NumbersSegment } from "./segments/numbers.ts";

export type Ends = NonNullable<NumbersSegment["ends"]>;

/** The deal's declaration of where lines leave a board, `null` where they
 * never do. */
export function endsOf(deal?: FillDeal): Ends | null {
  for (const seg of deal?.id ?? [])
    if ("numbers" in seg && seg.ends !== undefined) return seg.ends;
  return null;
}

/** The side, as a tile numbers them (up, right, down, left), of each
 * direction `step` numbers (up, down, left, right). */
const SIDE_OF_STEP: readonly number[] = [-1, 0, 2, 3, 1];

export interface Exit {
  readonly cell: number;
  /** The side of the square the line leaves by. */
  readonly side: number;
}

/** Board `b`'s exits in the order a player letters them, from A: the rows'
 * by row, then the columns' by column. */
export function exitsOn<C extends Clues<C>>(ends: Ends, b: FillBoard<C>): Exit[] {
  const list = listOf(b.dealt, ends.kind as keyof C);
  const out = [...list.at].map((cell, k) => ({ cell, side: SIDE_OF_STEP[list.v[k]] }));
  const column = (e: Exit): number => (e.side % 2 === 0 ? 1 : 0);
  return out.sort(
    (p, q) =>
      column(p) - column(q) ||
      (column(p) === 0 ? p.cell - q.cell : (p.cell % b.w) - (q.cell % b.w)),
  );
}
