/**
 * The walk of a mend that goes by the ladder: from a board drawn, a move at a
 * time, each kept where the ladder then has no more left to do, until it
 * finishes the board at the asked tier and not at the tier below. What a move
 * is belongs to the mend (`clumps.ts`, `redrawn.ts`).
 */

import { countMend, drawRejected, MENDED } from "../../contract/deal-census.ts";
import { randomUpto } from "../../random/index.ts";
import type { Clues } from "../clues.ts";
import type { DealContext } from "./context.ts";

/** One move in this many may leave the ladder more to do, by up to
 * {@link WORSE_BY}. */
const WORSE_ONE_IN = 8;
const WORSE_BY = 3;

/** A board on the way: its answer, its clues, the squares the ladder at the
 * asked tier leaves open, and how much it has left to do, 0 where none is. */
export interface Standing {
  readonly g: Int16Array;
  readonly clues: Clues;
  readonly open: readonly number[];
  readonly left: number;
}

/** The board a move at or beside one of `cells` makes; `null` where it breaks
 * a rule or a bound, or moves nothing. */
export type MendMove = (at: Standing, cells: readonly number[]) => Standing | null;

/** Says how a mend that left `open` squares open at the fewest ended, to a
 * deal's census. */
const ended = (cx: DealContext, why: string, open: number): void =>
  countMend({ why, open, cells: cx.sp.cells.length });

/** `from` moved until the ladder leaves none of it open; `null` after `stall`
 * moves with no new best. */
function finished(
  cx: DealContext,
  from: Standing,
  moved: MendMove,
  stall: number,
): Standing | null {
  const { rs, spent } = cx;
  let at = from;
  let best = at;
  for (let since = 0; at.open.length > 0; since++) {
    if (since >= stall) {
      ended(cx, "stalled, too many moves without a new best", best.open.length);
      return drawRejected("fill: the mend stopped coming closer");
    }
    spent.moves++;
    const next = moved(at, at.open);
    const worse = randomUpto(rs, WORSE_ONE_IN) === 0 ? WORSE_BY : 0;
    if (next === null || next.left > at.left + worse) continue;
    at = next;
    if (at.left < best.left) {
      best = at;
      since = -1;
    }
  }
  return at;
}

/**
 * `from` mended until the ladder finishes its board at `tier` and not at the
 * tier below; `null` where it is to be drawn again.
 *
 * A board the tier below finishes too is walked on, each move keeping it
 * finished, for as many moves as the deal has spent mending: where boards come
 * right quickly a fresh draw is as cheap.
 */
export function mendToTier(
  cx: DealContext,
  from: Standing,
  moved: MendMove,
  tier: number,
  stall: number,
): Standing | null {
  let at = finished(cx, from, moved, stall);
  if (at === null) return null;
  const tooEasy = ({ clues }: Standing) => tier > 0 && cx.finishes(clues, tier - 1);
  let easy = tooEasy(at);
  for (let walk = cx.spent.moves; easy; walk--) {
    if (walk <= 0) {
      ended(cx, "too easy, its walk to a harder board spent", 0);
      return drawRejected("fill: the tier below finishes the board mended");
    }
    const next = moved(at, cx.sp.cells);
    if (next === null || next.open.length > 0) continue;
    at = next;
    easy = tooEasy(at);
  }
  ended(cx, MENDED, 0);
  return at;
}
