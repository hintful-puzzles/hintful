/**
 * The deal of an answer thinned from a full one (`deal.sample`'s `thinned`,
 * upstream spokes.c's `spokes_generate`): every edge side by side and one
 * diagonal of each square of four hold a line, and then each is taken off, in
 * a random order, wherever both its squares keep one and the board its clues
 * make still has that one answer at the tier. It hides nothing.
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { randomUpto } from "../../random/index.ts";
import { DEALING_BUDGET } from "../../solve/answer-search.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { ThinnedSample } from "../sample.ts";
import { searchAgainst, searches } from "../search.ts";
import type { DealContext } from "./context.ts";

export function dealThinned<C extends Clues<C>>(
  cx: DealContext<C>,
  sample: ThinnedSample,
): { desc: string; aux: string } {
  const { module, deal, p, sp, rs, variations, finishes, board } = cx;
  const { value } = sample.thinned;
  const { w, h } = sp;
  const searched = searches(module) && p.diff === module.tiers.length - 1;
  const derive = (g: Uint8Array): C => module.deriveClues(g, sp, {}, cx.given);
  /** Whether the board answer `g` makes has no other answer the tier finds. */
  const kept = (g: Uint8Array): boolean => {
    const clues = derive(g);
    if (!module.isAnswer(g, sp, clues, variations)) return false;
    if (!searched) return finishes(clues, p.diff);
    return searchAgainst(module, board(clues), g, DEALING_BUDGET).kind === "one";
  };

  const attempt = retryLimit("fill: deal thinned");
  for (;;) {
    attempt();
    const g = new Uint8Array(sp.edges.length).fill(sample.rest);
    const degree = new Int32Array(w * h);
    const drawn: number[] = [];
    const draw = (a: number, b: number): void => {
      const e = sp.edgeOf(a, b);
      g[e] = value;
      degree[a]++;
      degree[b]++;
      drawn.push(e);
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w - 1; x++) draw(y * w + x, y * w + x + 1);
    for (let y = 0; y < h - 1; y++)
      for (let x = 0; x < w; x++) draw(y * w + x, (y + 1) * w + x);
    for (let y = 0; y < h - 1; y++)
      for (let x = 0; x < w - 1; x++) {
        const i = y * w + x;
        if (randomUpto(rs, 2)) draw(i, i + w + 1);
        else draw(i + 1, i + w);
      }
    shuffle(drawn, rs);
    for (const e of drawn) {
      const a = sp.edgeEnds[2 * e];
      const b = sp.edgeEnds[2 * e + 1];
      if (degree[a] === 1 || degree[b] === 1) continue;
      g[e] = sample.rest;
      if (kept(g)) {
        degree[a]--;
        degree[b]--;
      } else g[e] = value;
    }
    const clues = derive(g);
    // The full answer's board may itself have others, where none came off.
    if (!kept(g)) {
      drawRejected("fill: the thinned board stops short");
      continue;
    }
    if (p.diff > 0 && finishes(clues, p.diff - 1)) {
      drawRejected("fill: the tier below finishes the board");
      continue;
    }
    return { desc: encodeDesc(module, deal, sp, clues), aux: encodeAnswer(g) };
  }
}
