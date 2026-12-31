/**
 * The bottom of a tile: the grid line or the walls, its part's and the
 * extras', and the surface
 * inside them, the piece's own, the win flash's, a dealt cell's, a washed
 * cell's, the part's fill or an undecided cell's; under it the selection's
 * wash and a striped line's hatch, and the diagonals the board has as units.
 */

import { COL_ERROR } from "../../../color/roles.ts";
import type { Rect } from "../../../contract/types.ts";
import { regionFills } from "../../../generate/region-fill.ts";
import { hatchPeriod } from "../../../render/hatch.ts";
import {
  drawInsetWalls,
  drawWalledSquare,
  regionWalls,
} from "../../../render/region-walls.ts";
import { winSlot } from "../../../render/win-wave.ts";
import { type FillBoard, spaceOf } from "../../board.ts";
import { listOf, partitionOrNull } from "../../clues.ts";
import {
  type CellHighlight,
  drawCellBackground,
  HIGHLIGHT_ENTRY,
  HIGHLIGHT_NONE,
  HIGHLIGHT_NOTES,
} from "../../note-taking-cell.ts";
import type { GridDrawState } from "../../render.ts";
import { walledParts, walledPlayedWhole } from "../../walled.ts";
import { COL_CELL, COL_GRID, type FillPalette } from "../palette.ts";
import { REGION_SURFACES } from "../palette-slots.ts";
import type { FillSetup } from "../setup.ts";
import {
  ALONG_COLUMN,
  ALONG_ROW,
  CURSOR,
  ERR_AT,
  FINISHED,
  FIXED,
  HINT_LINE,
  NOTES_MODE,
  NUMBER_BROKEN,
  READ_WALL_BITS,
  READ_WALLS_SHIFT,
  RULED_SHIFT,
  RULED_SIDES,
  TINT_DARK,
  TINT_FILL,
  TINT_PIECE,
  TINT_SHAPE,
  TINT_SHAPE_SHIFT,
  TINT_SHAPED,
  type TileWords,
  toneOf,
  WASHED,
} from "../tile-word.ts";
import { coveredSide } from "./edge-values.ts";
import type { TileFrame } from "./layer.ts";

/** The cells with no letter on a board whose letters spell a clue
 * (`deal.spelled`), drawn dark, by index; `null` on any other board. */
export function darkOf({ darkBy }: FillSetup, b: FillBoard): Uint8Array | null {
  if (darkBy === null) return null;
  const { valueAt } = listOf(b.dealt, darkBy);
  return Uint8Array.from({ length: b.w * b.h }, (_, c) => (valueAt[c] < 0 ? 1 : 0));
}

/** Each cell's walls and the slot of its part's fill, where the board has
 * a partition drawn; and where it has them, its inset partition's walls
 * and the diagonals through it. */
export function partsOf(
  { module, inset, pal }: FillSetup,
  b: FillBoard,
): GridDrawState["parts"] {
  const of = walledParts(module, b);
  if (of === null) return null;
  const fills = regionFills(of, b.w, REGION_SURFACES.length);
  const sp = spaceOf(module, b);
  const diagonal = new Uint8Array(b.w * b.h);
  sp.diagonals.forEach((L, k) => {
    if (!sp.units.includes(L)) return;
    for (const c of sp.lineCells[L]) diagonal[c] |= 1 << k;
  });
  // A partition a variation adds is dealt only on a board with it on.
  const insetParts = inset === undefined ? null : partitionOrNull(b.dealt, inset);
  const plain = walledPlayedWhole(module);
  return {
    walls: regionWalls(b.w, b.h, of),
    fills: Uint8Array.from(of, (r) => (plain ? COL_CELL : pal.COL_REGION + fills[r])),
    inset: insetParts === null ? null : regionWalls(b.w, b.h, insetParts.of),
    diagonal,
  };
}

/** The sides of cell `(x, y)` the board's extras draw a wall along. */
export const ruledSides = (
  { extras }: FillSetup,
  b: FillBoard,
  x: number,
  y: number,
): number =>
  extras.reduce((sides, { drawn }) => sides | (drawn.walls?.(b, x, y) ?? 0), 0);

/** A part's walls and the sides `ruled` by the extras, `null` where a cell
 * has neither. */
const withRuled = (part: number | null, ruled: number): number | null =>
  part === null ? (ruled === 0 ? null : ruled) : part | ruled;

/** The walls a tile of words `t` draws, as {@link wallsAt} reads them off the
 * board. */
export const wallsDrawn = (t: Pick<TileWords, "part" | "lk">): number | null =>
  withRuled(t.part?.walls ?? null, (t.lk & RULED_SIDES) >> RULED_SHIFT);

/** Cell `(x, y)`'s walls, its part's and the extras', `null` where it has
 * neither. */
export function wallsAt(
  cx: FillSetup,
  ds: GridDrawState,
  b: FillBoard,
  x: number,
  y: number,
): number | null {
  return withRuled(ds.parts?.walls[y * b.w + x] ?? null, ruledSides(cx, b, x, y));
}

/** A cell's selection as drawn: a board that `washes` its cursor shows it as
 * the note-taking cell's highlight, where another draws the cursor's
 * corners. */
export const highlightOf = (
  washes: boolean,
  word: number,
  noteWord: number,
): CellHighlight =>
  toneOf(word) || !washes || (word & CURSOR) === 0
    ? HIGHLIGHT_NONE
    : noteWord & NOTES_MODE
      ? HIGHLIGHT_NOTES
      : HIGHLIGHT_ENTRY;

/** A sixth of a tile's stroke from each of the tile's corners that lies
 * inside a grid `boardW` wide, toward its middle: with its three neighbors'
 * a small cross at every corner inside the grid (`play.cornerCrosses`,
 * upstream abcd.c's diagonal mode). */
export function paintCornerCrosses(frame: TileFrame, boardW: number): void {
  const { dr, ts, tx, ty } = frame;
  const [x, y, h] = frame.at;
  const d = Math.floor(ts / 6);
  for (const [right, down] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const inside =
      (right === 0 ? x > 0 : x < boardW - 1) && (down === 0 ? y > 0 : y < h - 1);
    if (!inside) continue;
    const corner = { x: tx + right * ts, y: ty + down * ts };
    dr.drawLine(
      corner,
      { x: corner.x + (right === 0 ? d : -d), y: corner.y + (down === 0 ? d : -d) },
      COL_GRID,
      1,
    );
  }
}

/** A stroke corner to corner under the content of a square where a row
 * meets the same column (`play.leadingDiagonal`, upstream group.c's): a
 * guide to where a value is combined with itself, which no rule reads. */
export function paintLeadingDiagonal(frame: TileFrame): void {
  const { dr, ts, tx, ty } = frame;
  dr.drawLine({ x: tx, y: ty }, { x: tx + ts, y: ty + ts }, COL_GRID, 1);
}

/** The wash of a site a cell is along: a row's or a column's. A cell
 * selected for notes keeps its plain surface under the notes' triangle, a
 * gap in a site's wash as the selection's own is, so the notes stay in the
 * pencil's ink on the surface it is tuned for. */
function alongWash(
  pal: FillPalette,
  lineWord: number,
  highlight: CellHighlight,
): number | null {
  if (highlight === HIGHLIGHT_NOTES) return null;
  if (lineWord & ALONG_ROW) return pal.COL_ALONG_ROW;
  return lineWord & ALONG_COLUMN ? pal.COL_ALONG_COLUMN : null;
}

/** The ground a mark covering the square opens or leaves: a covered square
 * is lifted off the opened ones, and either is washed where it breaks a
 * rule. `null` where nothing covers it. */
function openedGround(
  pal: FillPalette,
  { ground, lineWord, word }: TileFrame,
): number | null {
  if (ground === null) return null;
  if (ground === "trapped") return COL_ERROR;
  if (ground === "open" ? lineWord & NUMBER_BROKEN : word & ERR_AT)
    return pal.COL_BROKEN;
  return ground === "open" ? COL_CELL : pal.COL_GIVEN;
}

/** The color a square's surface is painted, the first that holds: dark, the
 * win flash (a mark covering the square takes it, on the ground it had),
 * the covered ground, a tint, finished, a site's wash, a piece's surface,
 * a highlight, a given, an extra's bed, a wash, else its part's fill. */
function groundOf(
  pal: FillPalette,
  frame: TileFrame,
  highlight: CellHighlight,
): number {
  const { word, lineWord, tint, piece } = frame;
  const tone = toneOf(word);
  if (frame.dark) return pal.COL_DARK;
  if (tone && !frame.litLines && coveredSide(pal, frame.edgeWord) < 0)
    return winSlot(tone);
  const opened = openedGround(pal, frame);
  if (opened !== null) return opened;
  if ((tint & TINT_FILL) === TINT_DARK) return pal.COL_DARK_FINISHED;
  if ((tint & TINT_FILL) === TINT_SHAPED)
    return pal.COL_TINT + ((tint >> TINT_SHAPE_SHIFT) & TINT_SHAPE);
  if ((tint & TINT_FILL) > 0 && (tint & TINT_FILL) !== TINT_PIECE)
    return pal.COL_TINT + (tint & TINT_FILL) - 1;
  if (word & FINISHED) return pal.COL_FINISHED;
  const along = alongWash(pal, lineWord, highlight);
  if (along !== null) return along;
  if (piece !== null && piece.painter.surface !== null)
    return piece.slot[piece.painter.surface];
  if (frame.highlight >= 0 && !frame.faded)
    return pal.COL_HIGHLIGHT_PAINT + frame.highlight;
  if (word & FIXED) return pal.COL_GIVEN;
  if (frame.bed !== null) return frame.bed;
  if (lineWord & WASHED) return pal.COL_WASH;
  return frame.part?.fill ?? COL_CELL;
}

export function paintSurface(
  pal: FillPalette,
  frame: TileFrame,
  highlight: CellHighlight,
): void {
  const { dr, ts, tile, tx, ty, hintWord, lineWord, part } = frame;
  const [x, y, h] = frame.at;
  const { boardW } = frame.lay.f;
  const { listed } = frame.lay.m;
  const ground = groundOf(pal, frame, highlight);
  // Under the content, so the piece stays whole.
  const lay = (surface: Rect) => {
    drawCellBackground(dr, surface, highlight, pal.COL_HIGHLIGHT, ground);
    if (hintWord & HINT_LINE) dr.drawHatch(surface, hatchPeriod(ts));
  };

  // An extra's wall is drawn as a part's, with one beside it or none, and so
  // is a wall read off the values.
  const ruled =
    ((lineWord & RULED_SIDES) >> RULED_SHIFT) |
    ((frame.tint >> READ_WALLS_SHIFT) & READ_WALL_BITS);
  if (frame.lattice) lay(tile);
  else if (part === null && ruled === 0) {
    dr.drawRect(tile, COL_GRID);
    // A board of lists doubles every fifth line inside it, to count along
    // a list by (upstream pattern.c's `grid_square`).
    const ruled = (i: number, n: number, at: 0 | 4) =>
      listed && i % 5 === at && (at === 0 ? i > 0 : i < n - 1) ? 1 : 0;
    const [l, t] = [ruled(x, boardW, 0), ruled(y, h, 0)];
    const [r, b] = [ruled(x, boardW, 4), ruled(y, h, 4)];
    lay({ x: tx + 1 + l, y: ty + 1 + t, w: ts - 1 - l - r, h: ts - 1 - t - b });
  } else {
    drawWalledSquare(
      dr,
      ts,
      tile,
      (part?.walls ?? 0) | ruled,
      { grid: COL_GRID, wall: pal.COL_WALL },
      lay,
    );
    if (part === null) return;
    // The diagonals a board has as units, corner to corner under the
    // content (upstream solo.c's X).
    if (part.diagonal & 1)
      dr.drawLine({ x: tx, y: ty }, { x: tx + ts, y: ty + ts }, COL_GRID, 1);
    if (part.diagonal & 2)
      dr.drawLine({ x: tx + ts, y: ty }, { x: tx, y: ty + ts }, COL_GRID, 1);
    // A part's clue sits inside the inset outline, clear of its dashes.
    if (part.inset >= 0) drawInsetWalls(dr, ts, tile, part.inset, pal.COL_WALL);
  }
}
