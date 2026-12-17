/**
 * The heavy walls round the regions a board deals, drawn square by square
 * (Star Battle, Norinori). A square is a grid-colored box under a surface
 * one pixel smaller, so the thin grid lines are what shows between surfaces.
 * Where a side of it faces another region, or the edge of the board, the
 * square paints its half of a heavy wall inside its own box, and the two
 * halves make the region's border. Each square paints only its own box, so a
 * tile cache repaints one square without touching its neighbors.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Rect } from "../contract/types.ts";

/** Half the width of a region's border, less the grid line it is laid over:
 * what a square paints of it beyond that line. */
export const wallHalf = (ts: number): number => Math.max(1, Math.round(ts / 28));

// The sides of a square that face another region or the edge of the board,
// and the corners where two other squares' walls meet at a square that has
// neither.
export const TOP = 1;
export const LEFT = 2;
export const BOTTOM = 4;
export const RIGHT = 8;
const CORNER_SHIFT = 4;

/** The walls of every square of a `w` by `h` board, one byte a square: its
 * side bits and, above them, its top left, top right, bottom left and bottom
 * right corners. A board never changes them, so a draw state keeps them. */
export function regionWalls(
  w: number,
  h: number,
  regions: ArrayLike<number>,
): Uint8Array {
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? -1 : regions[y * w + x];
  return Uint8Array.from({ length: w * h }, (_, i) => {
    const r = regions[i];
    const x = i % w;
    const y = (i - x) / w;
    let sides = 0;
    if (at(x, y - 1) !== r) sides |= TOP;
    if (at(x - 1, y) !== r) sides |= LEFT;
    if (at(x, y + 1) !== r) sides |= BOTTOM;
    if (at(x + 1, y) !== r) sides |= RIGHT;
    let walls = sides;
    [
      [-1, -1, TOP | LEFT],
      [1, -1, TOP | RIGHT],
      [-1, 1, BOTTOM | LEFT],
      [1, 1, BOTTOM | RIGHT],
    ].forEach(([dx, dy, pair], k) => {
      if (!(sides & pair) && at(x + dx, y + dy) !== r) walls |= 1 << (CORNER_SHIFT + k);
    });
    return walls;
  });
}

/** The walls of every square of a `w` by `h` board as `regionWalls` numbers
 * them, where the walls are drawn pair by pair: `walled(a, b)` says whether
 * one lies between the squares `a` and `b` side by side, and the board's rim
 * is always one. */
export function pairWalls(
  w: number,
  h: number,
  walled: (a: number, b: number) => boolean,
  rim = true,
): Uint8Array {
  const sides = Uint8Array.from({ length: w * h }, (_, i) => {
    const x = i % w;
    const y = (i - x) / w;
    return (
      ((y === 0 ? rim : walled(i - w, i)) ? TOP : 0) |
      ((x === 0 ? rim : walled(i - 1, i)) ? LEFT : 0) |
      ((y === h - 1 ? rim : walled(i, i + w)) ? BOTTOM : 0) |
      ((x === w - 1 ? rim : walled(i, i + 1)) ? RIGHT : 0)
    );
  });
  // A corner two other squares' walls reach, where this one has neither: the
  // square beside it has a wall along the same row of corners, or the square
  // above or below has one along the same column.
  return sides.map((own, i) => {
    let walls = own;
    [
      [-1, -1, TOP, LEFT],
      [1, -1, TOP, RIGHT],
      [-1, 1, BOTTOM, LEFT],
      [1, 1, BOTTOM, RIGHT],
    ].forEach(([dx, dy, across, along], k) => {
      if (own & (across | along)) return;
      // With no rim, a side the board ends on is unwalled, and there is no
      // square beyond it.
      const x = (i % w) + dx;
      const y = Math.floor(i / w) + dy;
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      if (sides[i + dx] & across || sides[i + dy * w] & along)
        walls |= 1 << (CORNER_SHIFT + k);
    });
    return walls;
  });
}

/** A square's box, its top left at `(px, py)`, and the surface left of it
 * inside its walls. */
export function walledBoxes(
  ts: number,
  px: number,
  py: number,
  walls: number,
): [Rect, Rect] {
  const g = wallHalf(ts);
  const x0 = px + 1 + (walls & LEFT ? g : 0);
  const y0 = py + 1 + (walls & TOP ? g : 0);
  const x1 = px + ts - (walls & RIGHT ? g : 0);
  const y1 = py + ts - (walls & BOTTOM ? g : 0);
  return [
    { x: px, y: py, w: ts, h: ts },
    { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
  ];
}

/**
 * Paint a square's box: the grid color, its halves of the walls, the surface
 * `paint` lays inside them, and then the corners, which overlap that surface.
 * The square's own thin lines are its top and left; the board's frame closes
 * the rest. A wall on the top or left covers the line, and one on the bottom
 * or right stops short of the neighbor's.
 */
export function drawWalledSquare(
  dr: GameDrawing,
  ts: number,
  box: Rect,
  walls: number,
  colors: { grid: number; wall: number },
  paint: (surface: Rect) => void,
): void {
  const g = wallHalf(ts);
  const { x: px, y: py } = box;
  const [, surface] = walledBoxes(ts, px, py, walls);
  const far = ts - g;
  dr.drawRect(box, colors.grid);
  if (walls & TOP) dr.drawRect({ x: px, y: py, w: ts, h: 1 + g }, colors.wall);
  if (walls & LEFT) dr.drawRect({ x: px, y: py, w: 1 + g, h: ts }, colors.wall);
  if (walls & BOTTOM) dr.drawRect({ x: px, y: py + far, w: ts, h: g }, colors.wall);
  if (walls & RIGHT) dr.drawRect({ x: px + far, y: py, w: g, h: ts }, colors.wall);
  paint(surface);
  // A corner where the walls of two other squares meet, in the order
  // `regionWalls` numbers them.
  const corners = [
    { x: px, y: py, w: 1 + g, h: 1 + g },
    { x: px + far, y: py, w: g, h: 1 + g },
    { x: px, y: py + far, w: 1 + g, h: g },
    { x: px + far, y: py + far, w: g, h: g },
  ];
  corners.forEach((corner, k) => {
    if (walls & (1 << (CORNER_SHIFT + k))) dr.drawRect(corner, colors.wall);
  });
}

/** How far inside a square the outline of a second partition runs. */
export const insetOf = (ts: number): number => Math.max(3, Math.round(ts / 9));

/**
 * The outline of a second partition's part, dashed and inset inside each
 * square by `insetOf` (upstream solo.c's Killer cages within its blocks):
 * a side of the square facing another part, by `regionWalls`' bits, runs
 * inset, and one facing its own part runs on to the square's edge to meet
 * its neighbor's; a corner where only the diagonal neighbor is another
 * part turns inside it. The dashes keep step with the board, so a line
 * reads as one across squares.
 */
export function drawInsetWalls(
  dr: GameDrawing,
  ts: number,
  box: Rect,
  walls: number,
  color: number,
): void {
  const t = insetOf(ts);
  const [a, c] = [box.x, box.y];
  const [b, d] = [a + ts, c + ts];
  const pen = { ts, color };
  const along = (x0: number, x1: number, y: number) =>
    dashes(dr, { from: x0, to: x1, at: y, across: true }, pen);
  const down = (y0: number, y1: number, x: number) =>
    dashes(dr, { from: y0, to: y1, at: x, across: false }, pen);
  const [top, left, bottom, right] = [
    walls & TOP,
    walls & LEFT,
    walls & BOTTOM,
    walls & RIGHT,
  ];
  const [x0, x1] = [left ? a + t : a, right ? b - t : b];
  const [y0, y1] = [top ? c + t : c, bottom ? d - t : d];
  if (top) along(x0, x1, c + t);
  if (bottom) along(x0, x1, d - t);
  if (left) down(y0, y1, a + t);
  if (right) down(y0, y1, b - t);
  const corner = (k: number) => (walls & (1 << (CORNER_SHIFT + k))) !== 0;
  if (corner(0)) {
    along(a, a + t, c + t);
    down(c, c + t, a + t);
  }
  if (corner(1)) {
    along(b - t, b, c + t);
    down(c, c + t, b - t);
  }
  if (corner(2)) {
    along(a, a + t, d - t);
    down(d - t, d, a + t);
  }
  if (corner(3)) {
    along(b - t, b, d - t);
    down(d - t, d, b - t);
  }
}

/** The dashes of a line from `from` to `to` at `at` across the board, or
 * down it, each a tenth of a square and as far apart, counted from the
 * board's origin so neighbors' dashes line up. */
function dashes(
  dr: GameDrawing,
  { from, to, at, across }: { from: number; to: number; at: number; across: boolean },
  { ts, color }: { ts: number; color: number },
): void {
  const dash = Math.max(2, Math.round(ts / 10));
  for (let s = Math.floor(from / (2 * dash)) * 2 * dash; s < to; s += 2 * dash) {
    const lo = Math.max(s, from);
    const hi = Math.min(s + dash, to);
    if (hi <= lo) continue;
    dr.drawRect(
      across ? { x: lo, y: at, w: hi - lo, h: 1 } : { x: at, y: lo, w: 1, h: hi - lo },
      color,
    );
  }
}
