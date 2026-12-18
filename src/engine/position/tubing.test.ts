/**
 * A board whose grid is the sum of sizes the settings give, and a game ID
 * that writes each tube from its bottom up, on the `tubing` fixture: params
 * that write the first size bare (`7h4e2`), the sides they make, and a desc
 * of tubes split by commas.
 */

import { describe, expect, it } from "vitest";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { paramsError } from "../game-id/params.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";

const game = positionParts("tubing", tubing);
const refusal = (id: string, full = true) =>
  paramsError(game, game.decodeParams(id), full);

describe("params that write a size bare", () => {
  it.each([
    ["7h4e2", [9, 4]],
    ["4h4e2", [6, 4]],
    ["10h5e2", [12, 5]],
    ["5h4e1", [6, 4]],
    ["2h3e3", [5, 3]],
    ["1h1e1", [2, 1]],
  ] as const)(
    "reads %s and writes it back, its sides the sum of its sizes",
    (id, sides) => {
      const p = game.decodeParams(id);
      expect(game.encodeParams(p, true)).toBe(id);
      expect(game.encodeParams(p, false)).toBe(id);
      expect([p.w, p.h]).toEqual(sides);
    },
  );

  it("reads a size left out as its default", () => {
    for (const [id, full, sides] of [
      ["7", "7h4e2", [9, 4]],
      ["7e1", "7h4e1", [8, 4]],
      ["3h5", "3h5e2", [5, 5]],
    ] as const) {
      const p = game.decodeParams(id);
      expect(game.encodeParams(p, true)).toBe(full);
      expect([p.w, p.h]).toEqual(sides);
    }
  });

  it("makes its menu's sides from the sizes", () => {
    expect(game.menu.boards.map((p) => [p.w, p.h])).toEqual([
      [6, 4],
      [9, 4],
      [6, 4],
    ]);
  });

  it("refuses a size past its range, by the setting's own words", () => {
    expect(refusal("11h4e2")).toBe("Colors must be at most 10.");
    expect(refusal("7h4e4")).toBe("Empty tubes must be at most 3.");
    expect(refusal("7h4e2")).toBeNull();
  });

  it("changes the sides where a Custom field sets a size", () => {
    const p = game.decodeParams("7h4e2");
    const field = (kw: string) => {
      const f = game.paramConfig.find((i) => i.kw === kw);
      if (f === undefined || f.type !== "string") throw new Error(`no field ${kw}`);
      return f;
    };
    field("colors").set(p, "5");
    field("tube-size").set(p, "6");
    expect([p.w, p.h]).toEqual([7, 6]);
    expect(game.paramConfig.map((i) => i.kw)).toEqual(["colors", "tube-size", "spare"]);
  });
});

describe("a desc of tubes", () => {
  // Each is a board of its params: tubes, balls from the bottom up.
  const boards: [string, string][] = [
    ["3h4e2", "abca,bcab,cabc,,"],
    ["3h4e2", "abca,bcab,ca,bc,"],
    ["2h2e1", "ab,ba,"],
    ["1h3e1", "aaa,"],
  ];
  it.each(boards)("reads %s's %s and writes it back", (id, desc) => {
    const p = game.decodeParams(id);
    const s = game.newState(p, desc);
    expect(encodePosition(tubing.play.id, p.w, { ...s.board, ...s })).toBe(desc);
    expect(s.position.ball.length).toBe(p.w * p.h);
    // A tube's balls are written bottom up: the first tube's first letter is
    // the lowest slot of column 0.
    expect(s.position.ball[(p.h - 1) * p.w]).toBe(desc.charCodeAt(0) - 96);
  });

  it.each([
    ["3h4e2", "abca,bcab,cabc,,x"],
    ["3h4e2", "abca,bcab,cabc,"],
    ["3h4e2", "abca,bcab,cabcd,,"],
    ["3h4e2", "abc,bcab,cabc,,"],
    ["3h4e2", "abcab,bcab,cabc,,"],
    ["3h4e2", ""],
  ])("refuses %s's %s", (id, desc) => {
    expect(() => game.newState(game.decodeParams(id), desc)).toThrow();
  });
});
