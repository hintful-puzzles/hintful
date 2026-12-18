/** A solid's rolls over the tiling its faces tile: where each lands, and
 * which face's paint each face carries after it. */

import { describe, expect, it } from "vitest";
import { rollTables, solidTiles } from "./rolls.ts";
import { lowestFace, SOLIDS, SolidType } from "./solids.ts";
import { SIDE_WAYS } from "./tiling.ts";

/** Each solid on its menu board's tiling, upstream's sides. */
const BOARDS = [
  [SolidType.Cube, 4, 4],
  [SolidType.Tetrahedron, 1, 2],
  [SolidType.Octahedron, 2, 2],
  [SolidType.Icosahedron, 3, 3],
] as const;

describe("a solid's rolls over its tiling", () => {
  it("are a square's neighbors on a grid, none off it", () => {
    const solid = SOLIDS[SolidType.Cube];
    const { dest, source } = rollTables(solidTiles(solid, 3, 2), solid);
    // Each face's source rolled right and rolled down from the first square,
    // by upstream's numbering of the cube's faces.
    expect(source[0]).toEqual([[], [3, 0, 1, 2, 4, 5], [], [0, 4, 2, 5, 3, 1]]);
    // Left, right, up, down from the first square, the middle of the top
    // row and the last square.
    expect(dest[0]).toEqual([-1, 1, -1, 3]);
    expect(dest[1]).toEqual([0, 2, -1, 4]);
    expect(dest[5]).toEqual([4, -1, 2, -1]);
  });

  it.each(BOARDS)(
    "of solid %i on %ix%i: each lands on a tile it rolls back from, the paint as it was",
    (type, d1, d2) => {
      const solid = SOLIDS[type];
      const tiles = solidTiles(solid, d1, d2);
      const { dest, source, down } = rollTables(tiles, solid);
      expect(down).toBe(lowestFace(solid));
      let rolls = 0;
      for (const [s, ways] of dest.entries())
        for (const [r, t] of ways.entries()) {
          if (t < 0) {
            expect(source[s][r]).toEqual([]);
            continue;
          }
          rolls++;
          // Each face takes one face's paint, and every face's is taken.
          expect([...source[s][r]].sort((a, b) => a - b)).toEqual(
            Array.from({ length: solid.nfaces }, (_, f) => f),
          );
          const back = dest[t].indexOf(s);
          expect(back).toBeGreaterThanOrEqual(0);
          for (let f = 0; f < solid.nfaces; f++)
            expect(source[s][r][source[t][back][f]]).toBe(f);
        }
      // A tile on a patch has three sides, a square four, each crossed by a
      // roll unless it is the tiling's edge.
      expect(rolls).toBeGreaterThan(tiles.length);
      expect(dest.every((ways) => ways.length === SIDE_WAYS.length)).toBe(true);
    },
  );

  it("are read off the same tiles once a board", () => {
    const solid = SOLIDS[SolidType.Octahedron];
    expect(solidTiles(solid, 2, 2)).toBe(solidTiles(solid, 2, 2));
    expect(rollTables(solidTiles(solid, 2, 2), solid)).toBe(
      rollTables(solidTiles(solid, 2, 2), solid),
    );
  });
});
