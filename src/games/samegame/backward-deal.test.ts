// The engine's board built backward (`deal.backward`), on the `falling`
// fixture, against Same Game's own planner: every board it deals on a menu
// board is cleared by a line the search finds, and is the board the
// hand-written generator deals from the same random state.
import { describe, expect, it } from "vitest";
import { positionGame } from "../../engine/position/game.ts";
import { randomNew } from "../../engine/random/index.ts";
import * as falling from "../../generated/engine/testing/fixtures/falling/falling.compiled.ts";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
import { findClearing } from "./solver.ts";
import { menu, newDesc, newState } from "./state.ts";

// The fixture plans nothing until Same Game's planner (`clears`), so it borrows
// a planner it never asks: a deal reads no hint.
const born = positionGame("falling", {
  ...falling,
  planner: toggling.planner,
  rungs: toggling.rungs,
  STEPS: toggling.STEPS,
  voice: toggling.voice,
} as never);
const BOARDS = ["5x5c3", "5x10c3", "10x15c3", "10x15c4", "15x20c4"];
const SEEDS = 6;

describe("a board built backward", () => {
  it("is the board the hand-written generator deals, from the same seed", () => {
    for (const params of BOARDS)
      for (let n = 0; n < 3; n++) {
        const { desc } = born.newDesc(
          born.decodeParams(params),
          randomNew(`${params}${n}`),
        );
        const [w, h, c] = /^(\d+)x(\d+)c(\d)$/.exec(params)?.slice(1).map(Number) ?? [];
        const old = newDesc(
          { w, h, ncols: c, scoresub: 2 },
          randomNew(`${params}${n}`),
        );
        expect(desc).toBe(old.desc);
      }
  });

  it("is cleared by the planner, on every menu board", () => {
    const counted: string[] = [];
    for (const p of menu.boards)
      for (let n = 0; n < SEEDS; n++) {
        const { desc } = newDesc(p, randomNew(`planner-${p.w}x${p.h}-${n}`));
        const out = findClearing(newState(p, desc));
        counted.push(out.kind);
      }
    expect(counted).toHaveLength(menu.boards.length * SEEDS);
    expect(new Set(counted)).toEqual(new Set(["found"]));
  });

  it("fills every square with a color of the board", () => {
    const { desc } = born.newDesc(born.decodeParams("10x15c4"), randomNew("full"));
    const tiles = desc.split(",").map(Number);
    expect(tiles).toHaveLength(150);
    expect(tiles.every((t) => t >= 1 && t <= 4)).toBe(true);
  });
});
