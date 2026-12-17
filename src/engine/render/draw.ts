/** Shared `GameDrawing` primitives. */
import { COL_ERROR } from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { DrawTextOptions, Point, Rect } from "../contract/types.ts";
import { drawArrowHead } from "./path-arrow.ts";
import { MARK_EDGE_PX } from "./ring.ts";

/**
 * The text options for a glyph centered in a tile — the digit in a Sudoku
 * cell, the letter in an ABCD cell, the number on a Fifteen tile.
 *
 * **Takes only the size, and grows no other parameter.** How a glyph is
 * centered in a tile is not something a puzzle decides, so a call site that
 * named the alignment would have to be read to find out it asked for the same
 * thing as every other. A game drawing fixed-width or non-centered text writes
 * the options it needs instead, which is where the choice is real.
 */
export function glyphFont(size: number): DrawTextOptions {
  return { align: "center", baseline: "mathematical", fontType: "variable", size };
}

/** How far a strike through a note of `size` reaches either side of its
 * center, across and down ({@link drawStrike}): half a digit's width, so the X
 * is as wide as the note it crosses, one size for every note of that size,
 * and as clear of the cell's edge and its neighbors as the note is (owner,
 * 2026-10-26, on Xs clamped cell by cell: "some of the Xs being bigger than
 * the others"). */
export const strikeReach = (size: number): number =>
  Math.max(3, Math.round(size * 0.28));

/** How thick a strike through a note of `size` is: a fifth of it, heavy
 * enough to read over the digit it crosses (owner, 2026-12-11: "a thick
 * crossout"), with the app's edge round each stroke. */
const strikeThickness = (size: number): number => Math.max(2, Math.round(size / 5));

/** How far round a note of `size` a strike through it reaches, edge and
 * round caps included: the room it is cleared of a hint's stripes in
 * (`DrawTextOptions.clearRadius`), so the X reads on the bare ground. */
export const strikeClearance = (size: number): number =>
  strikeReach(size) * Math.SQRT2 + strikeThickness(size) / 2 + MARK_EDGE_PX + 1;

/**
 * A hint's strike through a note at `center` of `size` (its font size, or the
 * extent of a note that is a shape), in `ink`, the palette's slot of the
 * strike's own ink (`HINT_STRIKE`).
 * A glyph is crossed with an X, the owner's pick from drawn alternatives
 * (2026-10-26): a bar along it "is still quite difficult to see", while one
 * stroke of an X always cuts across the stripes, which run "/". A note that is
 * a shape, not a glyph, is struck once, on the `slant` that crosses them, "\".
 *
 * `within` is the box the note is drawn in, the tile's clip. A note's own
 * width keeps the X inside it, so this is only a guard: should a note sit
 * nearer the edge than that, the arms are shortened, all four alike, rather
 * than cut off square at the cell's border (owner, 2026-10-26: "it seems to be
 * clipping behind the cell borders").
 */
export function drawStrike(
  dr: GameDrawing,
  center: Point,
  size: number,
  ink: number,
  within: Rect,
  { slant = false }: { slant?: boolean } = {},
): void {
  const thickness = strikeThickness(size);
  const { x, y } = center;
  // A round cap sticks out half the stroke past the end, and the app's edge
  // (`MARK_EDGE_PX`) and a pixel of air more keep it off the border, where it
  // would read as cut off.
  const margin = thickness / 2 + MARK_EDGE_PX + 1;
  const r = Math.min(
    strikeReach(size),
    x - within.x - margin,
    within.x + within.w - x - margin,
    y - within.y - margin,
    within.y + within.h - y - margin,
  );
  dr.drawLine({ x: x - r, y: y - r }, { x: x + r, y: y + r }, ink, thickness);
  if (!slant)
    dr.drawLine({ x: x - r, y: y + r }, { x: x + r, y: y - r }, ink, thickness);
}

/** Outer pixel bounds of a beveled frame; edges are inclusive pixels. */
export interface BevelBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Draw the upstream recessed bevel that frames a playfield: a `highlight`
 * wedge along the bottom and right edges and a `lowlight` wedge along the top
 * and left, each a filled pentagon inset by `inset` (the tile size). Lit from
 * the top-left, a frame that is sunk catches the light on the two edges that
 * face it. The two pentagons share their two diagonal vertices, so together
 * they bevel the whole border. Winding is irrelevant to the fill, so a single
 * canonical ordering reproduces every caller's pixels.
 *
 * Keyed on the outer pixel bounds rather than `(w, h, hw)`, so a game that
 * derives its edges its own way fits the same helper.
 */
export function drawRecessedBorder(
  dr: GameDrawing,
  bounds: BevelBounds,
  inset: number,
  highlight: number,
  lowlight: number,
): void {
  const { left, top, right, bottom } = bounds;

  // Highlight wedge: holds the bottom-right corner.
  dr.drawPolygon(
    [
      { x: right, y: bottom },
      { x: right, y: top },
      { x: right - inset, y: top + inset },
      { x: left + inset, y: bottom - inset },
      { x: left, y: bottom },
    ],
    highlight,
    highlight,
  );

  // Lowlight wedge: holds the top-left corner, the frame's other half.
  dr.drawPolygon(
    [
      { x: left, y: top },
      { x: right, y: top },
      { x: right - inset, y: top + inset },
      { x: left + inset, y: bottom - inset },
      { x: left, y: bottom },
    ],
    lowlight,
    lowlight,
  );
}

/**
 * How wide the raised bevel's border reads at a given tile size: one formula,
 * so the same visual idiom has the same border in every game that draws it.
 *
 * **The `max(1, …)` is not optional.** Without it the width reaches 0 at small
 * tile sizes, at which point the inner rect covers both triangles completely
 * and the bevel *disappears* rather than thinning.
 */
export function raisedBevelWidth(tileSize: number): number {
  return Math.max(1, Math.floor(tileSize / 16));
}

/**
 * A raised tile: the bevel around `body`, then `face` over its middle, leaving
 * a border of {@link raisedBevelWidth} on all four sides.
 *
 * **`body` is the pixels the tile covers and nothing else.** A game that keeps
 * a grid line at the tile's top and left passes the box inside it,
 * `{ x: tx + 1, y: ty + 1, w: ts - 1, h: ts - 1 }`. Beveling the whole tile
 * and clipping the line off instead takes a pixel from the right and bottom
 * borders only, and at a width of one they are gone.
 *
 * The width comes from `tileSize` and not from the body, so a tile with a grid
 * line and one without have the same border at the same tile size. Pass
 * `highlight` and `lowlight` the other way round for a tile that is pressed in.
 */
export function drawRaisedTile(
  dr: GameDrawing,
  body: Rect,
  tileSize: number,
  face: number,
  highlight: number,
  lowlight: number,
): void {
  const { x, y, w, h } = body;
  const hw = raisedBevelWidth(tileSize);
  // The triangles' edges are antialiased, and reach past the body at its
  // corners. Over no ground and unclipped, each repaint would blend onto the
  // last, and a repainted tile would not be the one first painted.
  dr.clip(body);
  dr.drawRect(body, lowlight);
  drawRaisedBevel(
    dr,
    { left: x, top: y, right: x + w - 1, bottom: y + h - 1 },
    highlight,
    lowlight,
  );
  dr.unclip();
  dr.drawRect({ x: x + hw, y: y + hw, w: w - 2 * hw, h: h - 2 * hw }, face);
}

/**
 * The raised block alone: a `lowlight` triangle over the bottom-right half and
 * a `highlight` triangle over the top-left. {@link drawRecessedBorder}'s
 * sibling, in the opposite direction. A tile with a face over its middle is
 * {@link drawRaisedTile}; this is for a relief that is not one.
 *
 * Lowlight is drawn first, then highlight. The two share their diagonal, so the
 * order decides a hairline, fixed here so it is one decision.
 */
export function drawRaisedBevel(
  dr: GameDrawing,
  bounds: BevelBounds,
  highlight: number,
  lowlight: number,
): void {
  const { left, top, right, bottom } = bounds;
  dr.drawPolygon(
    [
      { x: right, y: bottom },
      { x: right, y: top },
      { x: left, y: bottom },
    ],
    lowlight,
    lowlight,
  );
  dr.drawPolygon(
    [
      { x: left, y: top },
      { x: right, y: top },
      { x: left, y: bottom },
    ],
    highlight,
    highlight,
  );
}

/**
 * Upstream `draw_rect_outline`: a rectangle border as four lines, inclusive
 * corners from `(x, y)` to `(x + w - 1, y + h - 1)`. Upstream's is always a
 * hairline; `thickness` is this port's addition.
 */
export function drawRectOutline(
  dr: GameDrawing,
  { x, y, w, h }: Rect,
  color: number,
  thickness = 1,
): void {
  const r = x + w - 1;
  const b = y + h - 1;
  dr.drawLine({ x, y }, { x: r, y }, color, thickness);
  dr.drawLine({ x: r, y }, { x: r, y: b }, color, thickness);
  dr.drawLine({ x: r, y: b }, { x, y: b }, color, thickness);
  dr.drawLine({ x, y: b }, { x, y }, color, thickness);
}

/**
 * A rectangle outline `thickness` pixels wide, drawn as four filled rects:
 * the collection's "this is wrong" frame, and upstream's
 * `*_draw_err_rectangle` in every game that has one.
 *
 * **What stays with the game** is the two things it actually chooses: how thick
 * the frame is (`ts/10`, `ts/16`, or its own) and whether it is inset from the
 * cell (by `ts/20`, say, or flush to a span). Pass the rect
 * you want framed and the thickness you want — this only draws it.
 *
 * The four rects are emitted top, left, bottom, right. All four are one color,
 * so the order cannot affect the composited frame; it is fixed only so that a
 * recording is stable.
 */
export function drawThickRectOutline(
  dr: GameDrawing,
  { x, y, w, h }: Rect,
  thickness: number,
  color: number,
): void {
  dr.drawRect({ x, y, w, h: thickness }, color);
  dr.drawRect({ x, y, w: thickness, h }, color);
  dr.drawRect({ x, y: y + h - thickness, w, h: thickness }, color);
  dr.drawRect({ x: x + w - thickness, y, w: thickness, h }, color);
}

/** Check & Save's mark on a cell it found wrong: a red outline inset from the
 * edges of its face, `ts` wide at `(tx, ty)`. */
export function drawMistake(dr: GameDrawing, ts: number, tx: number, ty: number): void {
  const thick = Math.max(1, Math.floor(ts / 16));
  const inset = Math.max(2, Math.floor(ts / 8));
  const span = ts - 2 * inset;
  const frame = { x: tx + inset, y: ty + inset, w: span, h: span };
  drawThickRectOutline(dr, frame, thick, COL_ERROR);
}

/**
 * A closed polygon stroked `scale` of the way from `center` to each corner: an
 * outline that sits **inside** a cell of any shape and never on its edges,
 * where a border, a wall or a neighbor's outline lives. Loopy's clue outline
 * and Ascent's hint marks, whose cells are faces of a tiling and hexagons, where
 * `hint-mark.ts`'s square bands cannot go.
 *
 * Corners are rounded after scaling, so a square cell's stroke lands on whole
 * pixels. One `drawLine` per side, in corner order.
 */
export function strokeScaledPolygon(
  dr: GameDrawing,
  corners: readonly Point[],
  center: Point,
  scale: number,
  color: number,
  thickness: number,
): void {
  const at = corners.map((p) => ({
    x: Math.round(center.x + (p.x - center.x) * scale),
    y: Math.round(center.y + (p.y - center.y) * scale),
  }));
  for (let i = 0; i < at.length; i++)
    dr.drawLine(at[i], at[(i + 1) % at.length], color, thickness);
}

/**
 * A hint's arrow for a move from one tile to another: from the edge of the
 * piece centered at `a` to just short of the center `b`, with a filled head, in
 * `color`. Sized by the tile `ts`, so it reads alike at every board size. A
 * move spanning several tiles is drawn by each of them under its own clip, so
 * every tile paints its own piece (docs/rendering.md § "A warm frame
 * must match a fresh one").
 */
export function drawMoveArrow(
  dr: GameDrawing,
  ts: number,
  a: Point,
  b: Point,
  color: number,
): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const at = (p: Point, d: number): Point => ({
    x: Math.round(p.x + ux * d),
    y: Math.round(p.y + uy * d),
  });
  const tip = at(b, -Math.floor(ts / 4));
  const head = Math.max(4, Math.floor(ts / 4));
  const base = at(tip, -head);
  dr.drawLine(at(a, Math.floor(ts / 3)), base, color, Math.max(2, Math.floor(ts / 12)));
  const size = { length: head, width: 2 * Math.floor(head / 2) };
  drawArrowHead(dr, tip, { x: ux, y: uy }, size, color);
}

/**
 * Upstream `misc.c draw_rect_corners`: four L-shaped corner brackets on the
 * square of radius `r` centered at `(cx, cy)`, each arm reaching halfway along
 * its side: the collection's standard "keyboard cursor is here" mark. The
 * emitted line order is upstream's.
 *
 * `thickness` defaults to upstream's hairline. Raise it on a board whose
 * materials are mid-tone rather than ink-on-paper, where a one-pixel stroke has
 * nothing to carry it: Slide scales it with the tile, because its floor, blocks
 * and walls are four shades of the same gray.
 */
export function drawRectCorners(
  dr: GameDrawing,
  cx: number,
  cy: number,
  r: number,
  color: number,
  thickness = 1,
): void {
  const hr = Math.floor(r / 2);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const px = cx + sx * r;
      const py = cy + sy * r;
      dr.drawLine({ x: px, y: py }, { x: px, y: cy + sy * hr }, color, thickness);
      dr.drawLine({ x: px, y: py }, { x: cx + sx * hr, y: py }, color, thickness);
    }
  }
}

/** {@link drawRectCorners} round a box that is not square, such as a word:
 * the cursor's corners at the box's own, each arm half its shorter side, so
 * nothing is drawn outside it. */
export function drawBoxCorners(
  dr: GameDrawing,
  box: Rect,
  color: number,
  thickness = 1,
): void {
  const arm = Math.floor(Math.min(box.w, box.h) / 2);
  for (const [px, sx] of [
    [box.x, 1],
    [box.x + box.w - 1, -1],
  ])
    for (const [py, sy] of [
      [box.y, 1],
      [box.y + box.h - 1, -1],
    ]) {
      dr.drawLine({ x: px, y: py }, { x: px, y: py + sy * arm }, color, thickness);
      dr.drawLine({ x: px, y: py }, { x: px + sx * arm, y: py }, color, thickness);
    }
}
