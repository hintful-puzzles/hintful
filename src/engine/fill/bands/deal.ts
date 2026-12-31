/**
 * The deal of a board of rubber bands (`deal.sample`'s `bands`): bands laid
 * one on another (`generate/bands.ts`), the board kept where the asked tier
 * finishes it and the tier below does not. A board the ladder finishes has one
 * answer, the ladder being sound, so nothing counts them.
 */

import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { type BandLine, dealBands } from "../../generate/bands.ts";
import type { RandomState } from "../../random/index.ts";
import { linesCross } from "../../solve/describe-runtime/laid.ts";
import type { LaidLines } from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import { type Clues, spaceOf } from "../board.ts";
import { refusalOf } from "../deal/accept.ts";
import { type DealtFillModule, dealContext } from "../deal/context.ts";
import { encodeDesc } from "../desc.ts";
import type { FillDeal, FillParams } from "../game-id.ts";
import type { BandsSample } from "../sample.ts";
import { APART, JOINED, LINES } from "./bands.ts";

/** How many bands are tried for one, the one sharing most pegs laid: with one
 * try most boards of 5x5 with 8 bands are done at a glance (2026-12-24). */
const TRIES = 60;

/** The picture `bands` make, laid from the first up, its lines in the order of
 * their pegs, and each line's band. */
function pictureOf(
  bands: readonly (readonly BandLine[])[],
  w: number,
): { lines: LaidLines; band: number[] } {
  const all = bands
    .flatMap((lines, band) => lines.map((l) => ({ ...l, band })))
    .sort((p, q) => p.a - q.a || p.b - q.b);
  const above = all.map((): number[] => []);
  const lines = {
    n: all.length,
    a: all.map((l) => l.a),
    b: all.map((l) => l.b),
    above,
  };
  for (const [i, { band }] of all.entries())
    for (const [j, over] of all.entries())
      if (over.band > band && linesCross(w, lines, i, j)) above[i].push(j);
  return { lines, band: all.map((l) => l.band) };
}

export function dealLaid(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
  sample: BandsSample,
): { desc: string; aux: string } {
  const cx = dealContext(module, deal, p, rs);
  const refusal = refusalOf(cx);
  const { w, h } = p;
  const attempt = retryLimit("fill: deal");
  for (;;) {
    attempt();
    const count = cx.sizes[sample.bands.count];
    const bands = dealBands({ w, h, count, tries: TRIES }, rs);
    if (bands === null) {
      drawRejected("fill: no band fits beside those laid");
      continue;
    }
    const { lines, band } = pictureOf(bands, w);
    const clues = { ...cx.given, [LINES]: lines } as unknown as Clues;
    const sp = spaceOf(module, { w, h, dealt: clues, variations: cx.variations });
    const answer = Int16Array.from(sp.edges, (e) =>
      band[sp.edgeEnds[2 * e]] === band[sp.edgeEnds[2 * e + 1]] ? JOINED : APART,
    );
    const refused = refusal(clues, answer);
    if (refused !== null) {
      drawRejected(refused);
      continue;
    }
    return {
      desc: encodeDesc(module, deal, sp, clues, { squares: { w, h } }),
      aux: encodeAnswer(answer),
    };
  }
}
