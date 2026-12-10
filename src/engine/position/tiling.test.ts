/** The tilings a list board may be laid out as: as many tiles as the
 * formula says, in upstream's order, which a game ID indexes. */

import { describe, expect, it } from "vitest";
import { Direction, tilesOf, tilingArea, tilingRefusal, turns } from "./tiling.ts";

describe("a tiling", () => {
  it.each([
    ["squares", 4, 4],
    ["squares", 2, 7],
    ["triangles", 1, 2],
    ["triangles", 3, 0],
    ["triangles", 0, 3],
    ["triangles", 3, 3],
  ] as const)("of %s %ix%i has as many tiles as its area", (tiling, d1, d2) => {
    expect(tilesOf(tiling, d1, d2)).toHaveLength(tilingArea(tiling, d1, d2));
  });

  it("lists squares in reading order", () => {
    expect(tilesOf("squares", 3, 2).map((t) => [t.x, t.y])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ]);
  });

  it("lists a patch's triangles row by row, down-pointing first, in upstream's classes", () => {
    const tiles = tilesOf("triangles", 1, 2);
    expect(tiles.map((t) => (t.flip ? "v" : "^")).join("")).toBe("v^^vv^^^vvv^^");
    expect(tiles.map((t) => t.tetraClass).join("")).toBe("0311320202013");
    expect(tiles.map((t) => Math.round(t.x * 2)).join(",")).toBe(
      "0,-1,1,-1,1,-2,0,2,-2,0,2,-1,1",
    );
  });

  it("rolls a square four ways and a triangle three", () => {
    const [square] = tilesOf("squares", 2, 2);
    expect(square.directions.filter((d) => d !== 0)).toHaveLength(4);
    const [down] = tilesOf("triangles", 1, 1);
    expect(down.directions[Direction.Down]).toBe(0);
    expect(new Set(down.directions.filter((d) => d !== 0)).size).toBe(3);
  });

  it("refuses a grid of squares narrower than 2 and a patch with no side", () => {
    expect(tilingRefusal("squares", 2, 2)).toBeNull();
    expect(tilingRefusal("squares", 1, 3)).not.toBeNull();
    expect(tilingRefusal("triangles", 0, 1)).toBeNull();
    expect(tilingRefusal("triangles", 0, 0)).not.toBeNull();
  });

  it("turns squares alone", () => {
    expect(turns("squares")).toBe(true);
    expect(turns("triangles")).toBe(false);
  });
});
