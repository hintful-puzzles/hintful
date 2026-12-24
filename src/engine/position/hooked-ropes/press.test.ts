import { describe, expect, it } from "vitest";
import { ropeBoard } from "../../testing/ropes.ts";
import type { PositionState } from "../board.ts";
import { pixelOn } from "./draw.ts";
import { hookedLayers } from "./layers.ts";
import { ropeAt } from "./press.ts";

const TS = 60;
type Pressed = Parameters<ReturnType<typeof ropeAt>>[0];

/** The first hole of the rope a press takes, `x`, `y` in holes, on two ropes
 * that cross at (1, 1), the one across from hole 4 and the one down from 1. */
function pressed(over: "0" | "1", x: number, y: number): number | null {
  const ropes = [
    [4, 7],
    [1, 13],
  ] as const;
  const position = { ...hookedLayers(ropeBoard(4, 4, ropes, over)) };
  const state = { board: { w: 4, h: 4 }, position } as unknown as PositionState<
    never,
    unknown
  > as Pressed;
  const at = ropeAt({ ropes: { pegs: "peg", tangle: "tangle" } });
  return at(state, { tileSize: TS }, pixelOn(TS)({ x, y }));
}

describe("a press on a board of ropes", () => {
  it("takes the top rope where two cross, though the pointer is nearer the other's middle", () => {
    expect(pressed("1", 1, 1.04)).toBe(4);
    expect(pressed("0", 1.04, 1)).toBe(1);
  });

  it("takes the nearer rope clear of a crossing, and none out of reach", () => {
    expect(pressed("1", 1.1, 1.3)).toBe(1);
    expect(pressed("0", 1.4, 1.1)).toBe(4);
    expect(pressed("1", 2, 2)).toBeNull();
  });
});
