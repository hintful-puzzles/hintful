/** A choice that gives a size: the ruleset field, or a field of its own. */

import { describe, expect, it } from "vitest";
import { describeParams } from "../param-label.ts";
import { RULESET_KW } from "../ruleset.ts";
import { type ChoiceSetting, choice } from "./choice.ts";
import type { BoardParams, SettingContext } from "./setting.ts";

/** Same Game's scoring: `(n-1)²` or `(n-2)²`, the size 1 or 2. */
const scoring: ChoiceSetting = {
  kind: "choice",
  id: "sub",
  letter: "s",
  gives: "size",
  from: 1,
  default: 1,
  choices: [{ name: "(n-1)²", words: "alt. scoring" }, { name: "(n-2)²" }],
};

const cx: SettingContext = {
  deal: { settings: [scoring] },
  tiers: [],
  usual: () => 1,
};

const board = (sub: number): BoardParams => ({ w: 5, h: 5, diff: 0, sizes: { sub } });

describe("a choice of a size", () => {
  it("is the ruleset field where it has no field of its own", () => {
    const [item] = choice.items(scoring, cx);
    expect(item.kw).toBe(RULESET_KW);
    expect(describeParams({ paramConfig: [item] }, board(1))).toBe("(n-1)²: ");
  });

  it("with a field of its own, is that field, said where it is not the usual", () => {
    const own = {
      ...scoring,
      kw: "scoring-system",
      name: "Scoring system",
      doc: "How a group scores.",
    };
    const [item] = choice.items(own, { ...cx, deal: { settings: [own] } });
    expect(item).toMatchObject({
      kw: "scoring-system",
      name: "Scoring system",
      type: "choices",
      choices: ["(n-1)²", "(n-2)²"],
    });
    const paramConfig = [item];
    expect(describeParams({ paramConfig }, board(1))).toBe("alt. scoring");
    expect(describeParams({ paramConfig }, board(2))).toBe("");
    if (item.type !== "choices") throw new Error("no choices");
    const p = board(2);
    item.set(p, 0);
    expect(p.sizes?.["sub"]).toBe(1);
  });
});
