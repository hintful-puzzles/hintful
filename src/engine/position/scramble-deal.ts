/** A planning game's start scrambled from its finished board: each of one kind
 * of move played or not, at random. */

import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { finishedOf, type StartKind } from "./start.ts";

/** The start a deal scrambles: each legal move named `move` is played with
 * `odds`. */
export interface Scramble {
  readonly move: string;
  readonly odds: number;
}

/** The resolution a move's odds are drawn at. */
const ODDS = 1 << 16;

/** A position `scramble` reaches from the finished one, itself unfinished. */
function scrambled<P extends Layers, M extends { readonly move: string }>(
  { move, odds }: Scramble,
  finished: P,
  rules: PositionRules<P, M>,
  rng: RandomState,
): P {
  const moves = rules.moves(finished).filter((m) => m.move === move);
  const attempt = retryLimit("position: an unfinished start");
  for (;;) {
    attempt();
    let p = finished;
    for (const m of moves)
      if (randomUpto(rng, ODDS) < odds * ODDS && rules.legal(p, m))
        p = rules.play(p, m);
    if (!rules.finished(p)) return p;
  }
}

export const scrambleKind: StartKind<Scramble> = {
  deal: (start, d) => ({
    position: scrambled(start, finishedOf(d), d.rulesWith(), d.rng),
  }),
  room: null,
  tiers: null,
  finish: null,
};
