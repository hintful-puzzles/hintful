/**
 * A board of beveled blocks of several squares: the painters of one square of
 * a block, of the wall and of a gate (upstream slide.c's `draw_piecepart` and
 * `draw_wallpart`). Their materials are `color/materials.ts`'s.
 *
 * `draw_piecepart` is a close transcription rather than a rewrite. Its own
 * author wrote "there's a lot of very fiddly logic here and all I could really
 * think to do was give it my best shot and then test it and correct all the
 * typos": a 5×5 subdivision of the square with up to five cases per section.
 * So the `section` calls below stay 1:1 with the C and auditable against it.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";

// --- material ---------------------------------------------------------

/** A material's palette slots. */
export interface Material {
  readonly face: number;
  readonly highlight: number;
  readonly lowlight: number;
}

/** The material whose face is slot `face`, its highlight and its lowlight the
 * next two. */
export const materialAt = (face: number): Material => ({
  face,
  highlight: face + 1,
  lowlight: face + 2,
});

// --- geometry ---------------------------------------------------------

/** The gap round a block, inside its squares. */
const gapWidth = (ts: number): number => 1 + Math.floor(ts / 20);
/** How wide a block's or the wall's bevel is. */
export const blockBevelWidth = (ts: number): number => 1 + Math.floor(ts / 16);

// --- which sides of a square are its shape's edge ---------------------

const LEFT = 0x01;
const TOP = 0x02;
const RIGHT = 0x04;
const BOTTOM = 0x08;
const TOP_LEFT = 0x10;
const TOP_RIGHT = 0x20;
const BOTTOM_LEFT = 0x40;
const BOTTOM_RIGHT = 0x80;

/** How many bits {@link shapeEdges} takes. */
export const SHAPE_EDGE_BITS = 8;

/**
 * Which of a square's four sides and four corners face something that is not
 * part of its own shape, `joined` saying whether the square `(dx, dy)` from it
 * is (upstream `find_piecepart`). A corner's bit means "the diagonal neighbor
 * is not ours though both adjoining sides are": a concave notch.
 */
export function shapeEdges(joined: (dx: number, dy: number) => boolean): number {
  let edges = 0;
  if (!joined(-1, 0)) edges |= LEFT;
  if (!joined(0, -1)) edges |= TOP;
  if (!joined(1, 0)) edges |= RIGHT;
  if (!joined(0, 1)) edges |= BOTTOM;
  if (!(edges & (TOP | LEFT)) && !joined(-1, -1)) edges |= TOP_LEFT;
  if (!(edges & (TOP | RIGHT)) && !joined(1, -1)) edges |= TOP_RIGHT;
  if (!(edges & (BOTTOM | LEFT)) && !joined(-1, 1)) edges |= BOTTOM_LEFT;
  if (!(edges & (BOTTOM | RIGHT)) && !joined(1, 1)) edges |= BOTTOM_RIGHT;
  return edges;
}

const hasAll = (edges: number, mask: number): boolean => (edges & mask) === mask;

// --- painters ---------------------------------------------------------

const TYPE_MASK = 0xf000;
const COL_MASK = 0x0fff;
const TYPE_RECT = 0x0000;
const TYPE_TLCIRC = 0x4000;
const TYPE_TRCIRC = 0x5000;
const TYPE_BLCIRC = 0x6000;
const TYPE_BRCIRC = 0x7000;
/** Passed as a color to mean "leave this section alone". */
const SKIP = -1;

/**
 * Fill one rectangular section of a square (upstream `maybe_rect`). `coltype`
 * is a palette index optionally ORed with a `TYPE_*CIRC` code, which asks for
 * a rounded corner: a quadrant of a circle inscribed in the section, with the
 * center at whichever corner the code names. `SKIP` draws nothing.
 *
 * With two colors, the quadrant is split along its diagonal by walking
 * Bresenham's circle directly and filling a horizontal and a vertical span per
 * step, because the drawing API has no draw-sector primitive.
 */
function section(dr: GameDrawing, rect: Rect, coltype: number, col2: number): void {
  if (coltype === SKIP) return;
  const color = coltype & COL_MASK;
  const type = coltype & TYPE_MASK;

  if (type === TYPE_RECT) {
    dr.drawRect(rect, color);
    return;
  }

  dr.clip(rect);

  const r = rect.w - 1;
  const cx = rect.x + (type & 0x1000 ? r : 0);
  const cy = rect.y + (type & 0x2000 ? r : 0);

  if (col2 === SKIP || col2 === coltype) {
    dr.drawCircle({ x: cx, y: cy }, r, color, color);
  } else {
    const xm = type & 0x1000 ? -1 : 1;
    const ym = type & 0x2000 ? -1 : 1;
    let by = r;
    let bx = 0;
    let bd = 0;
    while (by >= bx) {
      const x1 = cx + xm * bx;
      const y1 = cy + ym * bx;
      const x2 = cx + xm * by;
      const y2 = cy + ym * by;
      dr.drawRect(
        { x: Math.min(x1, x2), y: y1, w: Math.abs(x1 - x2) + 1, h: 1 },
        color,
      );
      dr.drawRect({ x: x1, y: Math.min(y1, y2), w: 1, h: Math.abs(y1 - y2) + 1 }, col2);

      bd += 2 * bx + 1;
      const bd2 = bd - (2 * by - 1);
      if (Math.abs(bd2) < Math.abs(bd)) {
        bd = bd2;
        by--;
      }
      bx++;
    }
  }

  dr.unclip();
}

/**
 * A wall square, its top left corner at `at` (upstream `draw_wallpart`). Walls
 * fill their square edge to edge, so adjacent walls read as one continuous
 * mass, with a bevel on each side that faces something other than a wall and
 * a mitered diagonal where a highlight and a lowlight edge meet.
 */
export function drawWallSquare(
  dr: GameDrawing,
  ts: number,
  { x: tx, y: ty }: Point,
  edges: number,
  { face: cc, highlight: ch, lowlight: cl }: Material,
): void {
  const hw = blockBevelWidth(ts);

  dr.drawRect({ x: tx, y: ty, w: ts, h: ts }, cc);
  if (edges & LEFT) dr.drawRect({ x: tx, y: ty, w: hw, h: ts }, ch);
  if (edges & RIGHT) dr.drawRect({ x: tx + ts - hw, y: ty, w: hw, h: ts }, cl);
  if (edges & TOP) dr.drawRect({ x: tx, y: ty, w: ts, h: hw }, ch);
  if (edges & BOTTOM) dr.drawRect({ x: tx, y: ty + ts - hw, w: ts, h: hw }, cl);

  /** One `hw`-square corner at `(x, y)`: filled `under`, with the triangle
   * drawn `over` it. */
  const miter = (
    x: number,
    y: number,
    triangle: Point[],
    under: number,
    over: number,
  ) => {
    const corner = { x, y, w: hw, h: hw };
    dr.drawRect(corner, under);
    dr.clip(corner);
    dr.drawPolygon(triangle, over, over);
    dr.unclip();
  };
  const bottomLeftTriangle: Point[] = [
    { x: tx - 1, y: ty + ts - hw - 1 },
    { x: tx + hw, y: ty + ts - hw - 1 },
    { x: tx - 1, y: ty + ts },
  ];
  const topRightTriangle: Point[] = [
    { x: tx + ts - hw - 1, y: ty - 1 },
    { x: tx + ts, y: ty - 1 },
    { x: tx + ts - hw - 1, y: ty + hw },
  ];

  if (hasAll(edges, BOTTOM | LEFT)) miter(tx, ty + ts - hw, bottomLeftTriangle, cl, ch);
  else if (edges & BOTTOM_LEFT) miter(tx, ty + ts - hw, bottomLeftTriangle, ch, cl);

  if (hasAll(edges, TOP | RIGHT)) miter(tx + ts - hw, ty, topRightTriangle, cl, ch);
  else if (edges & TOP_RIGHT) miter(tx + ts - hw, ty, topRightTriangle, ch, cl);

  if (edges & TOP_LEFT) dr.drawRect({ x: tx, y: ty, w: hw, h: hw }, ch);
  if (edges & BOTTOM_RIGHT)
    dr.drawRect({ x: tx + ts - hw, y: ty + ts - hw, w: hw, h: hw }, cl);
}

/**
 * One square of a block, its top left corner at `at` (upstream
 * `draw_piecepart`, transcribed 1:1: the module header says why).
 *
 * Blocks do not fill their squares: there is a gap around the block's outer
 * edges, then a bevel, and rounded corners. The square is ruled into 25
 * sections by four horizontal and four vertical lines (at the gap and at the
 * gap and the bevel from each side), and each section is decided separately
 * from `edges`.
 */
export function drawBlockSquare(
  dr: GameDrawing,
  ts: number,
  { x: tx, y: ty }: Point,
  edges: number,
  { face: cc, highlight: ch, lowlight: cl }: Material,
): void {
  const bw = gapWidth(ts);
  const hw = blockBevelWidth(ts);

  const x = [tx, tx + bw, tx + bw + hw, ts + tx - bw - hw, ts + tx - bw, tx + ts];
  const y = [ty, ty + bw, ty + bw + hw, ts + ty - bw - hw, ts + ty - bw, ty + ts];

  const mr = (p: number, q: number, coltype: number, col2 = SKIP): void =>
    section(
      dr,
      { x: x[p], y: y[q], w: x[p + 1] - x[p], h: y[q + 1] - y[q] },
      coltype,
      col2,
    );

  const lb = edges & LEFT;
  const rb = edges & RIGHT;
  const piece: Piece = { mr, edges, cc, ch, cl };
  topRows(piece);
  mr(0, 2, lb ? SKIP : cc);
  mr(1, 2, lb ? ch : cc);
  mr(2, 2, cc);
  mr(3, 2, rb ? cl : cc);
  mr(4, 2, rb ? SKIP : cc);
  bottomRows(piece);
}

/** What a square of a block decides each of its sections from: the painter
 * of section `(p, q)` of the 5×5, the square's edges and its colors. */
interface Piece {
  readonly mr: (p: number, q: number, coltype: number, col2?: number) => void;
  readonly edges: number;
  readonly cc: number;
  readonly ch: number;
  readonly cl: number;
}

/** The top two rows of sections of a block's square. */
function topRows(piece: Piece): void {
  topGapRow(piece);
  topBevelRow(piece);
}

/** The top row of sections, in the gap above the block. */
function topGapRow({ mr, edges, cc, ch, cl }: Piece): void {
  const tb = edges & TOP;
  const lb = edges & LEFT;
  const rb = edges & RIGHT;
  const tl = edges & TOP_LEFT;
  const tr = edges & TOP_RIGHT;
  mr(0, 0, edges & (TOP_LEFT | TOP | LEFT) ? SKIP : cc);
  mr(1, 0, tl ? ch : tb ? SKIP : lb ? ch : cc);
  mr(2, 0, tb ? SKIP : cc);
  mr(3, 0, tr ? cl : tb ? SKIP : rb ? cl : cc);
  mr(4, 0, edges & (TOP_RIGHT | TOP | RIGHT) ? SKIP : cc);
}

/** The second row of sections, along the block's top bevel. */
function topBevelRow({ mr, edges, cc, ch, cl }: Piece): void {
  const tb = edges & TOP;
  const lb = edges & LEFT;
  const rb = edges & RIGHT;
  const tl = edges & TOP_LEFT;
  const tr = edges & TOP_RIGHT;
  mr(0, 1, tl ? ch : lb ? SKIP : tb ? ch : cc);
  mr(1, 1, tl ? cc : SKIP);
  mr(
    1,
    1,
    tl
      ? ch | TYPE_TLCIRC
      : hasAll(edges, TOP | LEFT)
        ? ch | TYPE_BRCIRC
        : tb || lb
          ? ch
          : cc,
  );
  mr(2, 1, tb ? ch : cc);
  mr(3, 1, tr ? cc : SKIP);
  mr(
    3,
    1,
    (edges & (TOP | RIGHT)) === TOP
      ? ch
      : (edges & (TOP | RIGHT)) === RIGHT
        ? cl
        : hasAll(edges, TOP | RIGHT)
          ? cl | TYPE_BLCIRC
          : tr
            ? cl | TYPE_TRCIRC
            : cc,
    ch,
  );
  mr(4, 1, tr ? ch : rb ? SKIP : tb ? ch : cc);
}

/** The bottom two rows of sections of a block's square. */
function bottomRows(piece: Piece): void {
  bottomBevelRow(piece);
  bottomGapRow(piece);
}

/** The fourth row of sections, along the block's bottom bevel. */
function bottomBevelRow({ mr, edges, cc, ch, cl }: Piece): void {
  const bb = edges & BOTTOM;
  const lb = edges & LEFT;
  const rb = edges & RIGHT;
  const bl = edges & BOTTOM_LEFT;
  const br = edges & BOTTOM_RIGHT;
  mr(0, 3, bl ? cl : lb ? SKIP : bb ? cl : cc);
  mr(1, 3, bl ? cc : SKIP);
  mr(
    1,
    3,
    (edges & (BOTTOM | LEFT)) === BOTTOM
      ? cl
      : (edges & (BOTTOM | LEFT)) === LEFT
        ? ch
        : hasAll(edges, BOTTOM | LEFT)
          ? ch | TYPE_TRCIRC
          : bl
            ? ch | TYPE_BLCIRC
            : cc,
    cl,
  );
  mr(2, 3, bb ? cl : cc);
  mr(3, 3, br ? cc : SKIP);
  mr(
    3,
    3,
    br
      ? cl | TYPE_BRCIRC
      : hasAll(edges, BOTTOM | RIGHT)
        ? cl | TYPE_TLCIRC
        : bb || rb
          ? cl
          : cc,
  );
  mr(4, 3, br ? cl : rb ? SKIP : bb ? cl : cc);
}

/** The bottom row of sections, in the gap below the block. */
function bottomGapRow({ mr, edges, cc, ch, cl }: Piece): void {
  const bb = edges & BOTTOM;
  const lb = edges & LEFT;
  const rb = edges & RIGHT;
  const bl = edges & BOTTOM_LEFT;
  const br = edges & BOTTOM_RIGHT;
  mr(0, 4, edges & (BOTTOM_LEFT | BOTTOM | LEFT) ? SKIP : cc);
  mr(1, 4, bl ? ch : bb ? SKIP : lb ? ch : cc);
  mr(2, 4, bb ? SKIP : cc);
  mr(3, 4, br ? cl : bb ? SKIP : rb ? cl : cc);
  mr(4, 4, edges & (BOTTOM_RIGHT | BOTTOM | RIGHT) ? SKIP : cc);
}

/**
 * A square of a gate, which only some blocks may cross, its top left corner at
 * `at`: a dashed outline round the gate's whole region, along the sides of
 * this square that `edges` says face out of it, in `color`, the wall's. A gate
 * is a gap in the wall, and its boundary is crossed rather than obeyed. Dashes
 * are the whole message: a solid line reads as a wall.
 *
 * It replaces upstream's "cattle grid" (a lattice of thick bars over the whole
 * square), which its author called "disgusting" and asked to have replaced.
 * Marking the boundary instead of filling the square stays legible as squares
 * get small, where a texture turns to mud, and lies on top of the target's
 * tint without either obscuring the other, which a second fill could not.
 */
export function drawGateSquare(
  dr: GameDrawing,
  ts: number,
  { x: tx, y: ty }: Point,
  edges: number,
  color: number,
): void {
  const thickness = Math.max(2, Math.floor(ts / 16));
  // Four dashes a side are enough to read as dashed at the smallest size a
  // board is laid out at, and are phase-aligned to the square, so a run of
  // gate squares makes one continuous dashed line.
  const dashes = 4;
  const period = ts / dashes;
  const dash = Math.max(2, Math.round(period * 0.55));

  const side = (horizontal: boolean, x0: number, y0: number): void => {
    for (let i = 0; i < dashes; i++) {
      const at = Math.round(i * period);
      const len = Math.min(dash, ts - at);
      dr.drawRect(
        horizontal
          ? { x: x0 + at, y: y0, w: len, h: thickness }
          : { x: x0, y: y0 + at, w: thickness, h: len },
        color,
      );
    }
  };

  if (edges & TOP) side(true, tx, ty);
  if (edges & BOTTOM) side(true, tx, ty + ts - thickness);
  if (edges & LEFT) side(false, tx, ty);
  if (edges & RIGHT) side(false, tx + ts - thickness, ty);
}
