/**
 * The tilings a list board's cells may be laid out as (`space.tiles`): a
 * grid of squares, or a patch of triangles, each sized by two numbers, its
 * tiles listed in upstream cube.c's order (`enum_grid_squares`), which a
 * game ID's index into them reads. Changing the order changes every such ID.
 *
 * A patch of triangles is six-sided, its top edge `d1` triangles long and its
 * bottom edge `d2`, or one large triangle where either is 0.
 */

/** What a list board's cells may be laid out as. */
export type Tiling = "squares" | "triangles";

/** The tiling the faces of each regular solid make, by its name, lowercase:
 * a solid rolls over the tiles its own faces tile. */
export const SOLID_TILINGS: Readonly<Record<string, Tiling>> = {
  tetrahedron: "triangles",
  cube: "squares",
  octahedron: "triangles",
  icosahedron: "triangles",
};

/** The ways a key may roll toward, in cube.c's `enum` order. */
export const Direction = {
  Left: 0,
  Right: 1,
  Up: 2,
  Down: 3,
  UpLeft: 4,
  UpRight: 5,
  DownLeft: 6,
  DownRight: 7,
} as const;
/** A way, by its number: any index into a tile's `directions`. */
export type Direction = number;

/** One tile, in grid units, a square's side or a triangle's 1 long. */
export interface Tile {
  /** Its center. */
  x: number;
  y: number;
  npoints: number;
  /** npoints * 2 corner coordinates. */
  points: number[];
  /** 8 entries, by `Direction`: the corners of the side a roll that way
   * crosses, as a bitmask; 0 where it crosses none. */
  directions: number[];
  /** Whether it is a triangle pointing down. */
  flip: boolean;
  /** Which of four classes of triangle it is, those a tetrahedron's faces
   * each rest on alone. */
  tetraClass: number;
}

/** How many tiles a tiling of sides `d1` and `d2` has. */
export function tilingArea(tiling: Tiling, d1: number, d2: number): number {
  if (tiling === "squares") return d1 * d2;
  return d1 * d1 + d2 * d2 + 4 * d1 * d2;
}

/** Why a tiling of sides `d1` and `d2` is no board, or `null`: upstream's
 * bounds, a grid of squares at least two each way and a patch of triangles
 * with a side. */
export function tilingRefusal(tiling: Tiling, d1: number, d2: number): string | null {
  if (tiling === "squares")
    return d1 <= 1 || d2 <= 1 ? "Both grid dimensions must be greater than one." : null;
  return d1 <= 0 && d2 <= 0
    ? "At least one grid dimension must be greater than zero."
    : null;
}

/** Whether a tiling's two sides exchanged are it turned on its side: a
 * patch of triangles with them exchanged is the same patch upside down. */
export const turns = (tiling: Tiling): boolean => tiling === "squares";

/** The tiles of a tiling of sides `d1` and `d2`, in their order. */
export function tilesOf(tiling: Tiling, d1: number, d2: number): Tile[] {
  const out: Tile[] = [];

  if (tiling === "squares") {
    for (let y = 0; y < d2; y++) {
      for (let x = 0; x < d1; x++) {
        const directions = new Array(8).fill(0);
        directions[Direction.Left] = 0x03; // points 0,1
        directions[Direction.Right] = 0x0c; // points 2,3
        directions[Direction.Up] = 0x09; // points 0,3
        directions[Direction.Down] = 0x06; // points 1,2
        // No diagonals in a square.
        out.push({
          x,
          y,
          npoints: 4,
          points: [
            x - 0.5,
            y - 0.5,
            x - 0.5,
            y + 0.5,
            x + 0.5,
            y + 0.5,
            x + 0.5,
            y - 0.5,
          ],
          directions,
          flip: false,
          tetraClass: 0,
        });
      }
    }
    return out;
  }

  const triangleHeight = Math.sqrt(3) / 2.0;
  let firstix = -1;

  for (let row = 0; row < d1 + d2; row++) {
    let other: number;
    let rowlen: number;
    if (row < d2) {
      other = +1;
      rowlen = row + d1;
    } else {
      other = -1;
      rowlen = 2 * d2 + d1 - row;
    }

    // Down-pointing triangles.
    for (let i = 0; i < rowlen; i++) {
      let ix = 2 * i - (rowlen - 1);
      const x = ix * 0.5;
      const y = triangleHeight * row;

      const directions = new Array(8).fill(0);
      directions[Direction.Left] = 0x03; // 0,1
      directions[Direction.Right] = 0x06; // 1,2
      directions[Direction.Up] = 0x05; // 0,2
      // No Down; both up-diagonals go up, the down-diagonals left and right.
      directions[Direction.UpLeft] = directions[Direction.UpRight] =
        directions[Direction.Up];
      directions[Direction.DownLeft] = directions[Direction.Left];
      directions[Direction.DownRight] = directions[Direction.Right];

      if (firstix < 0) firstix = ix & 3;
      ix -= firstix;

      out.push({
        x,
        y: y + triangleHeight / 3,
        npoints: 3,
        points: [x - 0.5, y, x, y + triangleHeight, x + 0.5, y],
        directions,
        flip: true,
        tetraClass: ((row + (ix & 1)) & 2) ^ (ix & 3),
      });
    }

    // Up-pointing triangles.
    for (let i = 0; i < rowlen + other; i++) {
      let ix = 2 * i - (rowlen + other - 1);
      const x = ix * 0.5;
      const y = triangleHeight * row;

      const directions = new Array(8).fill(0);
      directions[Direction.Left] = 0x06; // 1,2
      directions[Direction.Right] = 0x03; // 0,1
      directions[Direction.Down] = 0x05; // 0,2
      // No Up; both down-diagonals go down, the up-diagonals left and right.
      directions[Direction.DownLeft] = directions[Direction.DownRight] =
        directions[Direction.Down];
      directions[Direction.UpLeft] = directions[Direction.Left];
      directions[Direction.UpRight] = directions[Direction.Right];

      if (firstix < 0) firstix = (ix - 1) & 3;
      ix -= firstix;

      out.push({
        x,
        y: y + (2 * triangleHeight) / 3,
        npoints: 3,
        points: [x + 0.5, y + triangleHeight, x, y, x - 0.5, y + triangleHeight],
        directions,
        flip: false,
        tetraClass: ((row + (ix & 1)) & 2) ^ (ix & 3),
      });
    }
  }

  return out;
}

/** The box round tiles, in grid units. Mirrors `find_bbox`. */
export interface Bbox {
  l: number;
  r: number;
  u: number;
  d: number;
}

export function findBbox(tiles: readonly Tile[]): Bbox {
  const bb: Bbox = {
    l: Number.POSITIVE_INFINITY,
    r: Number.NEGATIVE_INFINITY,
    u: Number.POSITIVE_INFINITY,
    d: Number.NEGATIVE_INFINITY,
  };
  for (const t of tiles) {
    for (let i = 0; i < t.npoints; i++) {
      const px = t.points[i * 2];
      const py = t.points[i * 2 + 1];
      if (bb.l > px) bb.l = px;
      if (bb.r < px) bb.r = px;
      if (bb.u > py) bb.u = py;
      if (bb.d < py) bb.d = py;
    }
  }
  return bb;
}
