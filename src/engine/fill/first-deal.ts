/**
 * An answer dealt at the first probe (`held: bitmap`), so that the cell
 * probed is never a death and opens its neighbors. The board before it holds
 * what the answer is dealt from, and no answer. The move that probes first
 * carries the answer it dealt, so that a save replays it whatever the deal has
 * since become; a board undone to before it deals afresh, round whichever
 * cell is probed then.
 */

import { type RandomState, randomCopy } from "../random/index.ts";
import {
  boardSizeOf,
  type Clues,
  type FillBoard,
  type FillModule,
  type LadderedFillModule,
  paramSpaceOf,
} from "./board.ts";
import { mendedAnswer } from "./deal/mend-held.ts";
import { encodeDesc } from "./desc.ts";
import { type FillDeal, type FillParams, givenOf } from "./game-id.ts";
import { probe, probedList, touching } from "./probe.ts";
import { isAnswerOf } from "./solving.ts";

/** The deal's segment that holds such an answer. */
function segmentOf(deal: FillDeal) {
  for (const seg of deal.id) if ("held" in seg && seg.held === "bitmap") return seg;
  throw new Error("first deal: the deal holds no answer dealt at a probe");
}

/** The desc of a board of the params `p` not probed yet: how many cells are
 * to hold the listed value, and what they are dealt from. */
export function seedDesc<C extends Clues<C>>(
  module: FillModule<C>,
  deal: FillDeal,
  p: FillParams,
  from: RandomState,
): string {
  const sp = paramSpaceOf(module, p);
  const given = givenOf(deal, p) as C;
  return encodeDesc(module, deal, sp, given, {
    squares: boardSizeOf(module, p),
    undealt: { dealtFrom: from },
  });
}

/** The cells of `board`'s answer that hold the listed value, dealt round a
 * first probe of cell `c` and mended until the ladder finishes the board from
 * it (`deal/mend-held.ts`): the same ones each time it is asked. */
export function dealRound<C>(
  module: LadderedFillModule<C>,
  deal: FillDeal,
  board: FillBoard<C>,
  c: number,
): readonly number[] {
  const { undealt, w, h } = board;
  if (undealt === null) throw new Error("first deal: the board is dealt already");
  const { count, of, rest } = segmentOf(deal);
  if (of === undefined || rest === undefined)
    throw new Error("first deal: the deal names no values to deal");
  const n = (board.dealt as Readonly<Record<string, number>>)[count];
  const clear = new Set([c, ...touching(w, h, c)]);
  const open = Array.from(board.values.keys()).filter((p) => !clear.has(p));
  if (n > open.length) throw new Error(`first deal: no room for ${n} round ${c}`);
  const answer = mendedAnswer({
    module,
    cells: board.values.length,
    n,
    of,
    rest,
    rs: randomCopy(undealt.dealtFrom),
    open,
    // The player's marks are no premise of the ladder that judges the deal.
    opened: (g) =>
      openedRound(module, { ...board, values: board.values.map(() => 0) }, g, c),
  });
  return open.filter((p) => answer[p] === of);
}

/** `board` holding `answer`, dealt round cell `c` and `c` probed, or `null`
 * where the answer breaks a rule or `c` does not open its neighbors. */
export function openedRound<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  answer: Int16Array,
  c: number,
): FillBoard<C> | null {
  const { probed } = module;
  if (probed === undefined) throw new Error("first deal: the board probes nothing");
  if (!isAnswerOf(module, board, answer)) return null;
  const opened = probe(module, { ...board, held: answer, undealt: null, first: c }, [
    c,
  ]);
  return opened.dead === null && probedList(probed, opened).valueAt[c] === probed.floods
    ? opened
    : null;
}

/** The board after the first probe of cell `c`, its answer the one `listed`
 * names: what a move that dealt it replays. */
export function firstProbe<C>(
  module: FillModule<C>,
  deal: FillDeal,
  board: FillBoard<C>,
  listed: readonly number[],
  at: readonly number[],
): FillBoard<C> {
  const seg = segmentOf(deal);
  const { of, rest } = seg;
  if (board.undealt === null) throw new Error("edit: the board is dealt already");
  if (of === undefined || rest === undefined || at.length !== 1)
    throw new Error("edit: an answer is dealt at one probe");
  const answer = new Int16Array(board.values.length).fill(rest);
  for (const p of listed) {
    if (!Number.isInteger(p) || p < 0 || p >= answer.length || answer[p] === of)
      throw new Error(`edit: no cell ${p} to deal`);
    answer[p] = of;
  }
  const opened = openedRound(module, board, answer, at[0]);
  if (opened === null) throw new Error("edit: no answer is dealt that way");
  return opened;
}
