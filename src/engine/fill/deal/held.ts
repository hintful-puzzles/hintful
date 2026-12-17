/**
 * The deal of a board that holds its answer (`id`'s `held`): the answer the
 * sample draws, written into the desc beside the clues the board is dealt.
 * Its clues are not asked to give it, so nothing is hidden or graded.
 */

import { retryLimit } from "../../contract/retry-limit.ts";
import { encodeAnswer } from "../answer.ts";
import { boardSizeOf, type Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { DealContext } from "./context.ts";
import type { Draw } from "./search-tier.ts";

export function dealHeld<C extends Clues<C>>(
  cx: DealContext<C>,
  draw: Draw<C>,
): { desc: string; aux: string } {
  const { module, deal, p, sp } = cx;
  const attempt = retryLimit("fill: deal held");
  for (;;) {
    attempt();
    const drawn = draw(p.diff);
    if (drawn === null) continue;
    const size = boardSizeOf(module, p);
    return {
      desc: encodeDesc(module, deal, sp, drawn.clues, {
        squares: size,
        answer: drawn.g,
      }),
      aux: encodeAnswer(drawn.g),
    };
  }
}
