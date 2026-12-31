/**
 * A loop sampled as a deal (`deal.sample`'s `loop`), on the `threading`
 * fixture: one loop through the cells, and the growth's lean toward the
 * sites its compiled module counts.
 */

import { describe, expect, it } from "vitest";
import * as threading from "../../generated/engine/testing/fixtures/threading/threading.compiled.ts";
import { FACE_BLACK, FACE_WHITE } from "../generate/loopgen.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { paramSpaceOf } from "./board.ts";
import { loopBias, sampleLoop } from "./deal/loop-sample.ts";
import type { LoopSample } from "./sample.ts";

const sample: LoopSample = {
  loop: { value: 1, toward: { number: 0, bead: [1, 2] } },
  rest: 2,
};
const sites = threading.loopSites;
const sp = paramSpaceOf(threading, { w: 6, h: 5 });

/** Each cell's lines on the answer `g`. */
const degrees = (s: GridSpace, g: Int16Array): number[] =>
  s.cells.map((c) => s.adj4Edges[c].filter((e) => g[e] === 1).length);

/** The cells of `g`'s lines reached from the first of them. */
function reached(s: GridSpace, g: Int16Array): number {
  const start = degrees(s, g).findIndex((n) => n > 0);
  const seen = new Set([start]);
  for (const c of seen)
    s.adj4[c].forEach((n, i) => {
      if (g[s.adj4Edges[c][i]] === 1) seen.add(n);
    });
  return seen.size;
}

describe("a loop sampled as a deal", () => {
  it("is one loop through the cells, every other edge the rest", () => {
    for (let seed = 0; seed < 50; seed++) {
      const g = sampleLoop(sample, sp, randomNew(`loop ${seed}`), sites);
      const on = degrees(sp, g).filter((n) => n > 0);
      expect(on.every((n) => n === 2)).toBe(true);
      expect(reached(sp, g)).toBe(on.length);
      expect(sp.edges.every((e) => g[e] === 1 || g[e] === 2)).toBe(true);
    }
  });

  it("leans to loops holding more of the sites", () => {
    // The squares off the loop, which the growth alone leaves few of: it
    // colors first the face with fewest neighbors of its color.
    const count = (toward: boolean) => {
      let n = 0;
      for (let seed = 0; seed < 50; seed++) {
        const g = sampleLoop(
          toward ? sample : { loop: { value: 1 }, rest: 2 },
          sp,
          randomNew(`lean ${seed}`),
          sites,
        );
        n += degrees(sp, g).filter((d) => d === 0).length;
      }
      return n;
    };
    expect(count(true)).toBeGreaterThan(count(false));
  });

  it("scores a face as a whole read of the board colored so would", () => {
    // Sites that read a cell's neighbors, as Pearl's black pearl does: the
    // fixture's own read their cell alone.
    const sites = (g: Int16Array, s: GridSpace, at: number) => {
      const d = degrees(s, g);
      return s.adj4[at].filter((n) => d[n] === 2).length;
    };
    const rs = randomNew("bias");
    const faces = (sp.w - 1) * (sp.h - 1);
    const board = new Int8Array(faces).fill(FACE_BLACK);
    const kept = loopBias(sample, sp, sites);
    kept.colored(board, 0);
    let changed = 0;
    for (let turn = 0; turn < 200; turn++) {
      const face = randomUpto(rs, faces);
      const color = board[face] === FACE_WHITE ? FACE_BLACK : FACE_WHITE;
      const would = kept.score(board, face, color);
      const after = board.slice();
      after[face] = color;
      // A function of its own, so that it counts afresh.
      const whole = loopBias(sample, sp, (g, s, at) => sites(g, s, at));
      whole.colored(after, 0);
      expect(would).toBe(whole.score(after, 0, after[0]));
      // Half are asked of and left, so a score that kept what it tried shows.
      if (randomUpto(rs, 2) === 0) {
        board[face] = color;
        kept.colored(board, face);
      }
      if (would > 0) changed++;
    }
    // Scores of nothing would agree whatever was read.
    expect(changed).toBeGreaterThan(100);
  });
});
