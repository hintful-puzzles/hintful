/**
 * A search tier of a kind the deal exchanges rather than derives
 * (`deal.onceEach`, `deal.everySet`): a board the ladder finishes, its clues
 * then exchanged while the search still proves one answer, until the ladder
 * stops short. Either deal's exchanges leave the answer one.
 *
 * Separate's, measured 2026-10-10: stopping at the first swap that stops
 * the ladder left the hint less to do (27 edges of 60 undecided against 44
 * at 6x6 in fours), and a fill drawn at random and kept where it has one
 * answer needed a median of 85 positions at 6x6 in sixes against 13 to 23.
 */

import { dealUnreasonable } from "../../solve/answer-search.ts";
import { type ClueList, clueList } from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import { searchAgainst } from "../search.ts";
import type { DealContext } from "./context.ts";
import type { Draw } from "./search-tier.ts";

/** One exchange of clues: the cells whose values change places, pair by pair
 * in turn. */
export type Exchange = readonly (readonly [number, number])[];

/** A board of kind `kind` drawn for tier `from` and exchanged by
 * `exchanges` of its answer, to the search tier. */
export function dealSwapped<C extends Clues<C>>(
  cx: DealContext<C>,
  draw: Draw<C>,
  from: number,
  kind: string,
  exchanges: (g: Int16Array) => readonly Exchange[],
): { desc: string; aux: string } {
  const { module, p, finishes, board, sp } = cx;
  type Held = { g: Int16Array; clues: C };
  const got = dealUnreasonable<Held>({
    label: `fill: ${module.tiers[p.diff]} deal (${p.w}x${p.h})`,
    draw: () => draw(from),
    strip(b, one) {
      const list = b.clues[kind as keyof C] as ClueList;
      const v = Array.from(list.v);
      const swap = (moves: Exchange) => {
        for (const [x, y] of moves) {
          const [i, j] = [list.byAt[x], list.byAt[y]];
          [v[i], v[j]] = [v[j], v[i]];
        }
        b.clues = {
          ...b.clues,
          [kind]: clueList(Array.from(list.at), v, list.byAt.length),
        };
      };
      for (const moves of exchanges(b.g)) {
        swap(moves);
        if (!one()) swap([...moves].reverse());
      }
    },
    deduced: (b) => finishes(b.clues, p.diff - 1),
    answer: (b, budget) => searchAgainst(module, board(b.clues), b.g, budget),
  });
  return {
    desc: encodeDesc(module, cx.deal, sp, got.clues),
    aux: encodeAnswer(got.g),
  };
}
