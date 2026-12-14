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
import { type RandomState, randomUpto } from "../../random/index.ts";
import { DEALING_BUDGET, dealUnreasonable } from "../../solve/answer-search.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { ThinnedSample } from "../sample.ts";
import { searchAgainst, searches } from "../search.ts";
import type { DealContext } from "./context.ts";
import type { Draw } from "./search-tier.ts";

/** The full answer of the space `sp`, a king's: what the deal thins. */
export function fullAnswer(
  sample: ThinnedSample,
  sp: GridSpace,
  rs: RandomState,
): Int16Array {
  const { w, h } = sp;
  const g = new Int16Array(sp.edges.length).fill(sample.rest);
  const draw = (a: number, b: number): void => {
    g[sp.edgeOf(a, b)] = sample.thinned.value;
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
  return g;
}

/** Take each line of answer `g` off in a random order, wherever both its
 * squares keep one and `keeps` holds of the answer left. */
function thin(
  { value }: ThinnedSample["thinned"],
  rest: number,
  sp: GridSpace,
  g: Int16Array,
  rs: RandomState,
  keeps: () => boolean,
): void {
  const lines = sp.edges.filter((e) => g[e] === value);
  const ends = (e: number) => [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
  const degree = new Int32Array(sp.cells.length);
  for (const e of lines) for (const c of ends(e)) degree[c]++;
  const order = [...lines];
  shuffle(order, rs);
  for (const e of order) {
    if (ends(e).some((c) => degree[c] === 1)) continue;
    g[e] = rest;
    if (keeps()) for (const c of ends(e)) degree[c]--;
    else g[e] = value;
  }
}

export function dealThinned<C extends Clues<C>>(
  cx: DealContext<C>,
  sample: ThinnedSample,
  draw: Draw<C>,
): { desc: string; aux: string } {
  const { module, deal, p, sp, rs, finishes, board } = cx;
  const derive = (g: Int16Array): C => module.deriveClues(g, sp, {}, cx.given);
  const dealtAs = (g: Int16Array) => ({
    desc: encodeDesc(module, deal, sp, derive(g)),
    aux: encodeAnswer(g),
  });
  const strip = (g: Int16Array, keeps: () => boolean): void =>
    thin(sample.thinned, sample.rest, sp, g, rs, keeps);

  if (searches(module) && p.diff === module.tiers.length - 1) {
    const answer = (g: Int16Array) =>
      searchAgainst(module, board(derive(g)), g, DEALING_BUDGET);
    // Thinned as it is drawn: the full answer's board may have several
    // answers where the board thinned from it has one.
    const got = dealUnreasonable<Int16Array>({
      label: `fill: ${module.tiers[p.diff]} deal (${p.w}x${p.h})`,
      draw: () => {
        const g = draw(p.diff)?.g ?? null;
        if (g !== null) strip(g, () => answer(g).kind === "one");
        return g;
      },
      deduced: (g) => finishes(derive(g), p.diff - 1),
      answer,
    });
    return dealtAs(got);
  }

  const attempt = retryLimit("fill: deal thinned");
  for (;;) {
    attempt();
    const g = draw(p.diff)?.g;
    if (g === undefined) continue;
    /** Whether the ladder finishes the board the answer left makes, at the
     * answer left: an answer the rules refuse would be another board's. */
    const kept = (): boolean => {
      const clues = derive(g);
      return module.isAnswer(g, sp, clues, cx.variations) && finishes(clues, p.diff);
    };
    strip(g, kept);
    // The full answer's board may itself have others, where none came off.
    if (!kept()) {
      drawRejected("fill: the thinned board stops short");
      continue;
    }
    if (p.diff > 0 && finishes(derive(g), p.diff - 1)) {
      drawRejected("fill: the tier below finishes the board");
      continue;
    }
    return dealtAs(g);
  }
}
