/**
 * The start a deal unplays, on the `pushing` fixture: a level walled round,
 * its open ground one piece, as many crates as goals, and kept only where the
 * planner's search finishes it. Until Sokoban's flip deletes its generator,
 * `sokoban-planner.test.ts` holds the deal to it level for level.
 */

import { describe, expect, it } from "vitest";
import * as pushing from "../../generated/engine/testing/fixtures/pushing/pushing.compiled.ts";
import { randomNew } from "../random/index.ts";
import { seeded } from "../testing/dealt.ts";
import type { PositionState } from "./board.ts";
import { positionGame } from "./game.ts";
import { finishesWithin } from "./planners/pushes.ts";
import { type Unplay, unplayed, unplayTries } from "./unplay.ts";

const game = positionGame("pushing", pushing);
type State = PositionState<pushing.Position, pushing.Dealt>;
const how = pushing.planner;
const start: Unplay = pushing.start;

const SIZES: readonly (readonly [number, number])[] = [
  [5, 5],
  [7, 6],
  [10, 9],
];

const dealt = (w: number, h: number, seed: string): State => {
  const p = game.decodeParams(`${w}x${h}`);
  return seeded(game, p, seed).state as State;
};

/** The squares of `kind` that are no wall, reached from `from` by steps to
 * the four neighbors over squares that are no wall. */
function region(kind: Int32Array, w: number, from: number): Set<number> {
  const seen = new Set([from]);
  for (const c of seen)
    for (const d of [c - w, c + w, c % w > 0 ? c - 1 : -1, c % w < w - 1 ? c + 1 : -1])
      if (d >= 0 && d < kind.length && kind[d] !== 1) seen.add(d);
  return seen;
}

describe("a start unplayed, on `pushing`", () => {
  it("deals a level walled round, its ground one piece and a goal for each crate", () => {
    let levels = 0;
    for (const [w, h] of SIZES)
      for (let n = 0; n < 15; n++) {
        const { kind, goal, crate, man } = dealt(
          w,
          h,
          `unplay-shape-${w}-${n}`,
        ).position;
        for (let c = 0; c < w * h; c++) {
          const [x, y] = [c % w, Math.floor(c / w)];
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) expect(kind[c]).toBe(1);
          expect([0, 1]).toContain(kind[c]);
          if (kind[c] === 1) expect(goal[c] + crate[c] + man[c]).toBe(0);
        }
        const token = man.indexOf(1);
        expect(crate[token]).toBe(0);
        const open = kind.filter((k) => k === 0).length;
        expect(region(kind, w, token).size).toBe(open);
        const crates = crate.filter((v) => v === 1).length;
        expect(crates).toBeGreaterThan(0);
        expect(goal.filter((v) => v === 1).length).toBe(crates);
        levels++;
      }
    expect(levels).toBe(45);
  });

  it("keeps a level only where the planner's search finishes it", () => {
    // A budget at which about one level in three is past the search (300
    // gave 161 of 300, 600 gave 21), so a deal that kept the first level
    // would keep one it cannot finish about 13 times in these 40.
    const tight = { ...start, budget: 400 };
    let kept = 0;
    for (let n = 0; n < 40; n++) {
      const p = unplayed<pushing.Position>(
        tight,
        how,
        9,
        8,
        randomNew(`unplay-keep-${n}`),
      );
      expect(finishesWithin(how, 9, 8, p, tight.budget), `seed ${n}`).toBe(true);
      kept++;
    }
    expect(kept).toBe(40);
  });

  it("keeps the last level after so many tries, though the search finishes none", () => {
    const hopeless = { ...start, budget: 1 };
    const p = unplayed<pushing.Position>(
      hopeless,
      how,
      10,
      9,
      randomNew("unplay-last"),
    );
    expect(p.crate.some((v) => v === 1)).toBe(true);
    expect(unplayTries(10 * 9)).toBe(8);
    expect(unplayTries(16 * 20)).toBe(8);
    expect(unplayTries(30 * 30)).toBe(60);
  });

  it("deals what upstream's generator deals from the same draws", () => {
    // The level the hand-written Sokoban dealt from this seed, in the same
    // table of letters: its walls inside the ring are rock no route carved.
    expect(
      game.newDesc(game.decodeParams("10x12"), randomNew("unplay-10-12-0")).desc,
    ).toBe(
      "w13tftbs2w3s3bubtw3s2bsbtsw3st2s3w3tbsbsbtw4tbs3w5t2bsbstw4sbfsbtw2tbs4btw4sbtbtw12",
    );
  });
});
