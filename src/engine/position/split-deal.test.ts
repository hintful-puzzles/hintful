/** Boards split from one number, dealt on the `doubling` fixture. What the
 * planner proves of one is held to every order of merges in
 * `planners/merges.test.ts`. */

import { describe, expect, it } from "vitest";
import * as doubling from "../../generated/engine/testing/fixtures/doubling/doubling.compiled.ts";
import { descVerdict, loadDesc } from "../contract/desc-error.ts";
import { presetMenu } from "../game-id/param-label.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { positionGame } from "./game.ts";
import { merger } from "./planners/merges.ts";
import { splitBoard, splitStart, splitTier } from "./split-deal.ts";

const game = positionGame("doubling", doubling);
const plannerOf = (w: number, h: number) =>
  merger(
    doubling.planner,
    doubling.rules(describedSpace(doubling.units, w, h), {} as doubling.Dealt, []),
  );

describe("a board split from one number", () => {
  it("is full, of powers of two from 1, and can be merged back", () => {
    for (let n = 0; n < 60; n++) {
      const [w, h] = n % 2 === 0 ? [3, 3] : [4, 3];
      const number = splitBoard(w, h, randomNew(`split-${n}`));
      expect(Math.min(...number)).toBe(1);
      expect(number.every((v) => Number.isInteger(Math.log2(v)))).toBe(true);
      expect(plannerOf(w, h).find({ number }).kind).toBe("found");
    }
  });
});

describe("the board a game deals", () => {
  it.each(["3x3de", "3x3dn", "4x4de", "4x4dn"])(
    "has one way to finish, at its tier, on %s",
    (id) => {
      const p = game.decodeParams(id);
      const { ahead, most } = doubling.start;
      for (let n = 0; n < 15; n++) {
        const { desc } = game.newDesc(p, randomNew(`dealt-${id}-${n}`));
        const { number } = game.newState(p, desc).position;
        const planner = plannerOf(p.w, p.h);
        expect(planner.ways({ number }, 2)).toBe(1);
        const looked = planner.lookedAhead({ number })?.ahead ?? Number.NaN;
        expect(looked <= ahead[0]).toBe(p.diff === 0);
        expect(Math.max(...number)).toBeLessThanOrEqual(most);
      }
    },
  );

  it("is solved at its tier and above it, and one that cannot be finished at none", () => {
    if (!("tiers" in game.deal) || game.deal.tiers === undefined)
      throw new Error("a split deal of tiers has them");
    const { solveAtCap } = game.deal.tiers;
    const p = game.decodeParams("3x3dn");
    const { desc } = game.newDesc(p, randomNew("capped"));
    expect([0, 1].map((cap) => solveAtCap(p, desc, cap))).toEqual([
      "unsolved",
      "solved",
    ]);
    const small = game.decodeParams("2x2de");
    expect(solveAtCap(small, "1,2,2,4", 1)).toBe("impossible");
    expect(descVerdict(loadDesc(game, small, "1,1,1,1"))).toBeNull();
  });

  it("is dealt again past the most, of several ways, or at another tier", () => {
    const asked = { past: 0, ways: 0, tier: 0 };
    const start = { split: "number", most: 8, ahead: [1], deep: [1] };
    const values = splitStart(
      start,
      3,
      3,
      1,
      {
        oneWay: (v) => {
          if (v.some((x) => x > start.most)) asked.past++;
          return ++asked.ways > 3;
        },
        lookedAhead: () =>
          [null, { ahead: 1, deep: 1 }, { ahead: 1, deep: 2 }][asked.tier++],
      },
      randomNew("again"),
    );
    expect(asked).toEqual({ past: 0, ways: 6, tier: 3 });
    expect(Math.max(...values)).toBeLessThanOrEqual(8);
  });
});

describe("a tier of a split deal", () => {
  it("is offered at a size where the description says, and at every one elsewhere", () => {
    const offered = (presetMenu(game).submenu ?? []).map(({ title }) => title);
    expect(offered).toEqual([
      "3x3 Easy",
      "3x3 Normal",
      "4x4 Easy",
      "4x4 Normal",
      "5x5 Normal",
    ]);
  });

  it("is refused at a size it has no board at, where the ID names it", () => {
    const refused = (id: string, full: boolean) =>
      game.validateParams(game.decodeParams(id), full);
    expect(refused("2x2dn", true)).toBe("No 2x2 puzzle is Normal.");
    expect(refused("2x2dn", false)).toBeNull();
    expect(refused("2x2de", true)).toBeNull();
    expect(refused("3x2dn", true)).toBe("No 3x2 puzzle is Normal.");
    expect(refused("3x3dn", true)).toBeNull();
  });

  it("is the first whose most is enough, the last one's without end", () => {
    const tiers = { ahead: [1, 4], deep: [1, 3] };
    const at = (n: number) => splitTier(tiers, { ahead: n, deep: 1 });
    expect([0, 1, 2, 4, 5, 90].map(at)).toEqual([0, 0, 1, 1, 2, 2]);
    // One look ahead is enough to be past a tier, where it is a far one.
    const far = (n: number) => splitTier(tiers, { ahead: 1, deep: n });
    expect([1, 2, 3, 4].map(far)).toEqual([0, 1, 1, 2]);
    expect(splitTier({ ahead: [], deep: [] }, { ahead: 9, deep: 9 })).toBe(0);
  });
});
