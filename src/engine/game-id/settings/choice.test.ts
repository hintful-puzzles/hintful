/** A choice that gives a size: the ruleset field, or a field of its own. */

import { describe, expect, it } from "vitest";
import { modifiersOf } from "../modifier.ts";
import { describeParams } from "../param-label.ts";
import { RULESET_KW } from "../ruleset.ts";
import { type ChoiceSetting, choice, choiceRefusal } from "./choice.ts";
import { type BoardParams, gridSize, type SettingContext } from "./setting.ts";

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
  size: gridSize,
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

describe("a choice that bounds one rule", () => {
  it("is a modifier, which the help lists by its words, and says its rule as its doc", () => {
    const bounding: ChoiceSetting = {
      kind: "choice",
      id: "ends",
      from: 0,
      default: 0,
      kw: "fixed-ends",
      name: "Fixed ends",
      doc: "",
      modifier: { words: "fixed ends", rule: "some ends, or none, cannot be moved." },
      choices: [
        { name: "None", code: "" },
        { name: "Some", code: "s", words: "some fixed ends" },
      ],
    };
    const [item] = choice.items(bounding, { ...cx, usual: () => 0 });
    expect(modifiersOf({ paramConfig: [item] })).toEqual([bounding.modifier]);
    expect(item.doc).toBe("Some ends, or none, cannot be moved.");
    const p: BoardParams = { w: 5, h: 5, diff: 0, settings: { ends: 1 } };
    expect(describeParams({ paramConfig: [item] }, p)).toBe("some fixed ends");
  });
});

describe("a choice that takes only odd sides", () => {
  const cross: ChoiceSetting = {
    kind: "choice",
    id: "type",
    gives: "ruleset",
    from: 0,
    default: 0,
    choices: [{ name: "Cross", code: "cross", bounds: { odd: true } }],
  };
  const cxOdd: SettingContext = {
    deal: { settings: [cross] },
    tiers: [],
    usual: () => 0,
    size: gridSize,
  };
  const refusal = (w: number, h: number, full = true) =>
    choiceRefusal(cross, { w, h, diff: 0, settings: { type: 0 } }, full, cxOdd);

  it("refuses a side that is even, either side, in a full ID", () => {
    expect(refusal(7, 9)).toBeNull();
    expect(refusal(6, 7)).toBe("Cross: width and height must both be odd.");
    expect(refusal(7, 8)).toBe("Cross: width and height must both be odd.");
    expect(refusal(6, 6)).toBe("Cross: width and height must both be odd.");
    expect(refusal(6, 7, false)).toBeNull();
  });
});
