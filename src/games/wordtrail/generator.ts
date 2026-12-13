/**
 * Wordtrail's generator: choose the words' lengths, lay a common word of
 * each length as a random trail on the grid, leave the squares no word
 * covers dark, and keep the board only if the ladder finishes it, which
 * proves that the letters divide into words only one way, each read only
 * one way.
 */

import { squareEdges } from "../../engine/board/square-edges.ts";
import { drawRejected } from "../../engine/contract/deal-census.ts";
import {
  type CappedSolve,
  solvableAtExactlyTier,
} from "../../engine/contract/difficulty.ts";
import { retryLimit } from "../../engine/contract/retry-limit.ts";
import { layWords } from "../../engine/generate/word-list/lay.ts";
import { trailsOf } from "../../engine/generate/word-list/trails.ts";
import type { RandomState } from "../../engine/random/index.ts";
import { solveWordtrail } from "./solver.ts";
import { encodeDesc, LONGEST, SHORTEST, type WordtrailParams } from "./state.ts";

export function newWordtrailDesc(
  p: WordtrailParams,
  rng: RandomState,
): { desc: string } {
  const attempt = retryLimit("wordtrail: generation");
  for (;;) {
    attempt();
    const laid = layWords(
      p.w,
      p.h,
      { count: p.words, shortest: SHORTEST, longest: LONGEST, cover: [0.6, 0.8] },
      rng,
    );
    if (typeof laid === "string") {
      drawRejected(laid);
      continue;
    }
    const { letters, trails } = laid;
    const lengths = trails.map((trail) => trail.length);
    const board = {
      w: p.w,
      h: p.h,
      letters,
      lengths,
      trails: trailsOf(p.w, p.h, letters, lengths),
      edges: new Uint8Array(squareEdges(p.w, p.h).edgeCount),
    };
    const capped: CappedSolve = (cap) =>
      solveWordtrail({ ...board, edges: board.edges.slice() }, cap);
    if (solvableAtExactlyTier(capped, p.diff))
      return { desc: encodeDesc({ letters, lengths }) };
  }
}
