/** The menu a description states, as `Game.menu`: what each board is offered
 * by is its own, told from a board of the same size by its settings. */

import { describe, expect, it } from "vitest";
import { presetBoards, type StatedMenu, startParams } from "./board-menu.ts";
import type { NumberSetting } from "./settings/number.ts";
import { SETTING_KINDS } from "./settings/settings.ts";

const limit: NumberSetting = {
  kind: "number",
  id: "limit",
  letter: "m",
  kw: "limit",
  name: "Limit",
  doc: "The most moves.",
  min: 0,
  default: 4,
};

const menu: StatedMenu = {
  boards: [
    { w: 3, h: 3, tiers: [0, 1], named: "Small" },
    { w: 3, h: 3, settings: { limit: 9 }, tiers: [0, 3], skips: [2] },
    { w: 5, h: 5 },
  ],
  default: { w: 5, h: 5, diff: 2 },
  variants: [{ w: 5, h: 5, diff: 1, variations: ["wrapped"] }],
  more: [{ w: 9, h: 9, settings: { limit: 0 } }],
};

const paramsOf = (b: (typeof menu)["default"]) =>
  startParams([limit], () => SETTING_KINDS.number, b);
const built = presetBoards(menu, paramsOf, (p) => JSON.stringify(p));
const [small, limited, large] = built.boards;

describe("a stated menu", () => {
  it("starts each board at what it names, and the rest at their defaults", () => {
    expect(paramsOf(menu.default)).toEqual({
      w: 5,
      h: 5,
      diff: 2,
      settings: { limit: 4 },
    });
    expect(limited.settings).toEqual({ limit: 9 });
    expect(built.variants).toEqual([
      { w: 5, h: 5, diff: 1, variations: ["wrapped"], settings: { limit: 4 } },
    ]);
    expect(built.more).toEqual([{ w: 9, h: 9, diff: 0, settings: { limit: 0 } }]);
  });

  it("offers two boards of one size each by its own tiers and name", () => {
    expect([small, limited, large].map((p) => built.tiers?.(p))).toEqual([
      [0, 1],
      [0, 3],
      null,
    ]);
    expect([small, limited, large].map((p) => built.skips?.(p))).toEqual([[], [2], []]);
    expect([small, limited, large].map((p) => built.title?.(p))).toEqual([
      "Small",
      null,
      null,
    ]);
  });

  it("states nothing its boards do not", () => {
    const bare = presetBoards(
      { boards: [{ w: 5, h: 5 }], default: { w: 5, h: 5 } },
      paramsOf,
      (p) => JSON.stringify(p),
    );
    expect(Object.keys(bare)).toEqual(["boards"]);
  });
});
