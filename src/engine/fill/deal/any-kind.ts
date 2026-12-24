/**
 * One clue a place, picked at random (`deal.oneKind`, `pick: any`): of the
 * kinds the answer makes at an element, one is kept, each as likely, so a board
 * mixes them evenly and the hide has no element with two to thin.
 */

import { type RandomState, randomUpto } from "../../random/index.ts";
import { type ClueList, clueList } from "../../solve/describe-runtime.ts";
import type { Clues } from "../board.ts";
import type { FillDeal } from "../game-id.ts";

/** `derived` with one clue of `deal.anyKind`'s kinds at each element that has
 * any. */
export function anyKindEach(deal: FillDeal, derived: Clues, rs: RandomState): Clues {
  const kinds = deal.anyKind;
  if (kinds === undefined) return derived;
  const lists = kinds.map((k) => derived[k] as ClueList);
  const places = lists[0].byAt.length;
  const kept = kinds.map(() => ({ at: [] as number[], v: [] as number[] }));
  for (let e = 0; e < places; e++) {
    const there = lists.flatMap((l, n) => (l.byAt[e] < 0 ? [] : [n]));
    if (there.length === 0) continue;
    const n = there[randomUpto(rs, there.length)];
    kept[n].at.push(e);
    kept[n].v.push(lists[n].v[lists[n].byAt[e]]);
  }
  return {
    ...derived,
    ...Object.fromEntries(
      kinds.map((k, n) => [k, clueList(kept[n].at, kept[n].v, places)]),
    ),
  };
}
