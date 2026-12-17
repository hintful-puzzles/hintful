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
  return tiling === "squares" ? squareTiles(d1, d2) : triangleTiles(d1, d2);
}

function squareTile(x: number, y: number): Tile {
  const directions = new Array(8).fill(0);
  directions[Direction.Left] = 0x03; // points 0,1
  directions[Direction.Right] = 0x0c; // points 2,3
  directions[Direction.Up] = 0x09; // points 0,3
  directions[Direction.Down] = 0x06; // points 1,2
  // No diagonals in a square.
  const [left, right, top, bottom] = [x - 0.5, x + 0.5, y - 0.5, y + 0.5];
  return {
    x,
    y,
    npoints: 4,
    points: [left, top, left, bottom, right, bottom, right, top],
    directions,
    flip: false,
    tetraClass: 0,
  };
}

function squareTiles(d1: number, d2: number): Tile[] {
  const out: Tile[] = [];
  for (let y = 0; y < d2; y++) for (let x = 0; x < d1; x++) out.push(squareTile(x, y));
  return out;
}

const TRIANGLE_HEIGHT = Math.sqrt(3) / 2.0;

/** The down-pointing triangle at `x` in `row`. */
function downTriangle(x: number, row: number, tetraClass: number): Tile {
  const y = TRIANGLE_HEIGHT * row;
  const directions = new Array(8).fill(0);
  directions[Direction.Left] = 0x03; // 0,1
  directions[Direction.Right] = 0x06; // 1,2
  directions[Direction.Up] = 0x05; // 0,2
  // No Down; both up-diagonals go up, the down-diagonals left and right.
  directions[Direction.UpLeft] = directions[Direction.UpRight] =
    directions[Direction.Up];
  directions[Direction.DownLeft] = directions[Direction.Left];
  directions[Direction.DownRight] = directions[Direction.Right];
  return {
    x,
    y: y + TRIANGLE_HEIGHT / 3,
    npoints: 3,
    points: [x - 0.5, y, x, y + TRIANGLE_HEIGHT, x + 0.5, y],
    directions,
    flip: true,
    tetraClass,
  };
}

/** The up-pointing triangle at `x` in `row`. */
function upTriangle(x: number, row: number, tetraClass: number): Tile {
  const y = TRIANGLE_HEIGHT * row;
  const directions = new Array(8).fill(0);
  directions[Direction.Left] = 0x06; // 1,2
  directions[Direction.Right] = 0x03; // 0,1
  directions[Direction.Down] = 0x05; // 0,2
  // No Up; both down-diagonals go down, the up-diagonals left and right.
  directions[Direction.DownLeft] = directions[Direction.DownRight] =
    directions[Direction.Down];
  directions[Direction.UpLeft] = directions[Direction.Left];
  directions[Direction.UpRight] = directions[Direction.Right];
  return {
    x,
    y: y + (2 * TRIANGLE_HEIGHT) / 3,
    npoints: 3,
    points: [x + 0.5, y + TRIANGLE_HEIGHT, x, y, x - 0.5, y + TRIANGLE_HEIGHT],
    directions,
    flip: false,
    tetraClass,
  };
}

function triangleTiles(d1: number, d2: number): Tile[] {
  const out: Tile[] = [];
  let firstix = -1;
  /** A triangle's class, from its place `ix` in `row`, counted from the first
   * triangle's: that one's `ix`, less `lead`, sets where the count starts. */
  const classOf = (row: number, ix: number, lead: number): number => {
    if (firstix < 0) firstix = (ix - lead) & 3;
    const from = ix - firstix;
    return ((row + (from & 1)) & 2) ^ (from & 3);
  };
  for (let row = 0; row < d1 + d2; row++) {
    const other = row < d2 ? +1 : -1;
    const rowlen = row < d2 ? row + d1 : 2 * d2 + d1 - row;
    for (let i = 0; i < rowlen; i++) {
      const ix = 2 * i - (rowlen - 1);
      out.push(downTriangle(ix * 0.5, row, classOf(row, ix, 0)));
    }
    for (let i = 0; i < rowlen + other; i++) {
      const ix = 2 * i - (rowlen + other - 1);
      out.push(upTriangle(ix * 0.5, row, classOf(row, ix, 1)));
    }
  }
  return out;
}

/** The ways across a side, in the order a roll table and an aim on a tiling
 * number them: across the side to the left, right, up or down. A diagonal
 * is one of these on a triangle, and none on a square. */
export const SIDE_WAYS = [
  Direction.Left,
  Direction.Right,
  Direction.Up,
  Direction.Down,
] as const;

/** The way across the side whose corners are `mask`, or `null` for none. */
const wayOfMask = (tile: Tile, mask: number): Direction | null =>
  mask === 0 ? null : (SIDE_WAYS.find((w) => tile.directions[w] === mask) ?? null);

/** The way of eight a step names, by `dy + 1` then `dx + 1`: the middle,
 * a step nowhere, names none. */
const STEP_WAYS: readonly (readonly (Direction | null)[])[] = [
  [Direction.UpLeft, Direction.Up, Direction.UpRight],
  [Direction.Left, null, Direction.Right],
  [Direction.DownLeft, Direction.Down, Direction.DownRight],
];

/** The way across a side of `tile` a step of a key names (`dx`, `dy` each
 * -1, 0 or 1), or `null` where it names no side: a square has no diagonal,
 * and a triangle's diagonal crosses the side it leans toward. */
export function wayOfStep(tile: Tile, dx: number, dy: number): Direction | null {
  const way = STEP_WAYS[dy + 1]?.[dx + 1] ?? null;
  return way === null ? null : wayOfMask(tile, tile.directions[way]);
}

/** The corners of `tile`'s side `i`: corner `i` and the next. */
function sideCorners(tile: Tile, i: number) {
  const j = (i + 1) % tile.npoints;
  const { points: p } = tile;
  return {
    a: { x: p[2 * i], y: p[2 * i + 1] },
    b: { x: p[2 * j], y: p[2 * j + 1] },
    mask: (1 << i) | (1 << j),
  };
}

/** The way across the side of `tile` that a ray from its center along
 * (`dx`, `dy`) crosses, or `null` for no ray: a press is aimed across the
 * side whose sector it falls in, the sectors parted by the rays to the
 * corners, as upstream cube.c parts a square in quarters and a triangle in
 * thirds. */
export function wayToward(tile: Tile, dx: number, dy: number): Direction | null {
  if (dx === 0 && dy === 0) return null;
  const cross = (ux: number, uy: number, vx: number, vy: number) => ux * vy - uy * vx;
  for (let i = 0; i < tile.npoints; i++) {
    const { a, b, mask } = sideCorners(tile, i);
    const [ax, ay, bx, by] = [a.x - tile.x, a.y - tile.y, b.x - tile.x, b.y - tile.y];
    const turn = Math.sign(cross(ax, ay, bx, by));
    if (turn * cross(ax, ay, dx, dy) >= 0 && turn * cross(dx, dy, bx, by) >= 0)
      return wayOfMask(tile, mask);
  }
  return null;
}

/** `tile`'s center reflected across its side `way`, in grid units: the
 * center of the tile a roll that way lands on, on both tilings. */
export function beyondSide(tile: Tile, way: Direction): { x: number; y: number } {
  for (let i = 0; i < tile.npoints; i++) {
    const { a, b, mask } = sideCorners(tile, i);
    if (tile.directions[way] !== mask) continue;
    const [ex, ey] = [b.x - a.x, b.y - a.y];
    const t = ((tile.x - a.x) * ex + (tile.y - a.y) * ey) / (ex * ex + ey * ey);
    return { x: 2 * (a.x + t * ex) - tile.x, y: 2 * (a.y + t * ey) - tile.y };
  }
  throw new Error(`tiling: no side ${way}`);
}

/** The box round tiles, in grid units. Mirrors `find_bbox`. */
interface Bbox {
  l: number;
  r: number;
  u: number;
  d: number;
}

/** A tiling's tiles, and the margin round them its solid needs, in grid
 * units. */
export interface Tiled {
  readonly tiles: readonly Tile[];
  readonly border: number;
}

/** Where a tiled board lies on the canvas, a grid unit `ts` pixels: its
 * size, and the pixel of grid point 0, 0. Mirrors cube.c's `compute_size`
 * and the origin its `game_set_size` keeps. */
export interface TilingLayout {
  readonly size: { readonly w: number; readonly h: number };
  readonly ox: number;
  readonly oy: number;
}

/** Each tiling's box, read once: a press reads the layout, and a custom
 * board may have thousands of tiles. */
const boxes = new WeakMap<readonly Tile[], Bbox>();

export function tilingLayout({ tiles, border }: Tiled, ts: number): TilingLayout {
  let bb = boxes.get(tiles);
  if (bb === undefined) {
    bb = findBbox(tiles);
    boxes.set(tiles, bb);
  }
  return {
    size: {
      w: Math.trunc((bb.r - bb.l + 2 * border) * ts),
      h: Math.trunc((bb.d - bb.u + 2 * border) * ts),
    },
    ox: Math.trunc(-(bb.l - border) * ts),
    oy: Math.trunc(-(bb.u - border) * ts),
  };
}

/** The pixel of grid point `at` on `layout`. */
export const pixelOf = (
  layout: TilingLayout,
  ts: number,
  at: { readonly x: number; readonly y: number },
): { x: number; y: number } => ({
  x: Math.trunc(at.x * ts) + layout.ox,
  y: Math.trunc(at.y * ts) + layout.oy,
});

function findBbox(tiles: readonly Tile[]): Bbox {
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
