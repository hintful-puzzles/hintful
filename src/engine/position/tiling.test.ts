/** The tilings a list board may be laid out as: as many tiles as the
 * formula says, in upstream's order, which a game ID indexes. */

import { describe, expect, it } from "vitest";
import {
  beyondSide,
  Direction,
  pixelOf,
  SIDE_WAYS,
  type Tile,
  tilesOf,
  tilingArea,
  tilingLayout,
  tilingRefusal,
  turns,
  wayOfStep,
  wayToward,
} from "./tiling.ts";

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

describe("a tile's sides", () => {
  const { Left, Right, Up, Down } = Direction;
  const [square] = tilesOf("squares", 2, 2);
  // The first triangle of a patch points down, its flat side up; the
  // second points up.
  const [down, up] = tilesOf("triangles", 1, 2);

  it("aim a press across the side whose sector it is in, parted at the corners", () => {
    const toward = (t: Tile, dx: number, dy: number) => wayToward(t, dx, dy);
    expect([toward(square, 1, 0.9), toward(square, 0.9, 1)]).toEqual([Right, Down]);
    expect([toward(square, -1, -0.9), toward(square, -0.9, -1)]).toEqual([Left, Up]);
    expect(toward(square, 0, 0)).toBeNull();
    // A triangle's thirds: on one pointing down, up crosses the flat side,
    // and a press a little either side of straight down the sloping one.
    expect([toward(down, 0, -1), toward(down, -0.1, 1), toward(down, 0.1, 1)]).toEqual([
      Up,
      Left,
      Right,
    ]);
    expect([toward(up, 0, 1), toward(up, -1, -0.1), toward(up, 1, -0.1)]).toEqual([
      Down,
      Left,
      Right,
    ]);
  });

  it("aim a key's step across the side that lies that way", () => {
    expect([wayOfStep(square, 1, 0), wayOfStep(square, 0, -1)]).toEqual([Right, Up]);
    // A square has no diagonal.
    expect(wayOfStep(square, 1, 1)).toBeNull();
    // A triangle's diagonal crosses the side it leans toward, and a step at
    // its corner crosses none.
    expect([wayOfStep(down, -1, -1), wayOfStep(down, 1, -1)]).toEqual([Up, Up]);
    expect([wayOfStep(down, -1, 1), wayOfStep(down, 1, 1)]).toEqual([Left, Right]);
    expect(wayOfStep(down, 0, 1)).toBeNull();
    expect([wayOfStep(up, -1, 1), wayOfStep(up, 1, -1)]).toEqual([Down, Right]);
    expect(wayOfStep(up, 0, -1)).toBeNull();
  });

  it.each([
    ["squares", 3, 3],
    ["triangles", 2, 2],
    ["triangles", 3, 0],
  ] as const)(
    "on %s %ix%i reflect a tile's center onto its neighbor's",
    (tiling, d1, d2) => {
      const tiles = tilesOf(tiling, d1, d2);
      let met = 0;
      for (const t of tiles)
        for (const way of SIDE_WAYS) {
          if (t.directions[way] === 0) continue;
          const { x, y } = beyondSide(t, way);
          const near = tiles.filter((n) => Math.hypot(n.x - x, n.y - y) < 1e-9);
          // Off the edge of the tiling there is none; else the one tile.
          expect(near.length).toBeLessThanOrEqual(1);
          met += near.length;
          if (near.length === 1) expect(near[0]).not.toBe(t);
        }
      expect(met).toBeGreaterThan(tiles.length);
    },
  );
});

describe("a tiling's layout", () => {
  it("lies in its box with its solid's border round it", () => {
    const tiled = { tiles: tilesOf("squares", 4, 3), border: 0.5 };
    const layout = tilingLayout(tiled, 10);
    expect(layout.size).toEqual({ w: 50, h: 40 });
    expect(pixelOf(layout, 10, tiled.tiles[0])).toEqual({ x: 10, y: 10 });
    expect(pixelOf(layout, 10, tiled.tiles[11])).toEqual({ x: 40, y: 30 });
  });
});
