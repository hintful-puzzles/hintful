import { BLACK, FREE, FREE_NAMES } from "../../engine/color/colors.ts";
import { surfaceGrid } from "../../engine/color/palette.ts";
import {
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../engine/color/roles.ts";
import type { Frame, GameDrawing } from "../../engine/contract/game.ts";
import { CELL, stepMarks } from "../../engine/contract/hint-words.ts";
import type { Color, Size } from "../../engine/contract/types.ts";
import { drawRectOutline } from "../../engine/render/draw.ts";
import { drawMarkSides, MARK_ALL } from "../../engine/render/hint-mark.ts";
import { NOTHING_TO_CLEAR } from "../../engine/render/ring.ts";
import { TileCache } from "../../engine/render/tile-cache.ts";
import { WIN_BODY, WIN_LEAD, winSlot } from "../../engine/render/win-wave.ts";
import { completed, fill } from "./solver.ts";
import {
  FILLX,
  FILLY,
  type FloodMove,
  type FloodParams,
  type FloodState,
  type FloodUi,
} from "./state.ts";

// --- tile-size-derived metrics ----------------------------------------

export const PREFERRED_TILE_SIZE = 32;

/** Never zero: a phone gives the offered boards a tile under 32, and the line
 * between two regions and the frame are drawn there too. */
const sepWidth = (ts: number) => Math.max(1, Math.floor(ts / 32));
const cursorInset = (ts: number) => Math.floor(ts / 8);
const border = (ts: number) => Math.floor(ts / 2);
const coord = (n: number, ts: number) => n * ts + border(ts);

export const DEFEAT_FLASH_FRAME = 0.1;

// --- color palette indices -------------------------------------------

/** A mark drawn on a tile: the cursor, the lost board's blink. Its own slot
 * and not the cursor role's, because it is read against a tile of any color. */
export const COL_MARK = FIRST_GAME_SLOT;
/** The line between two regions, and the frame round the field. */
export const COL_GRID = FIRST_GAME_SLOT + 1;
/** The ten tile colors: a square of color `c` (0 to 9) paints
 * `COL_TILE + c`. */
export const COL_TILE = FIRST_GAME_SLOT + 2;

/**
 * The ten tiles, as the hint says them: *"Fill with orange"*. Re-exported from
 * the palette rather than written here, because the sentence is a claim about
 * the board and only a word and a color from the same place keep it true.
 */
export const COLOR_NAMES = FREE_NAMES;

export function colors(defaultBackground: Color): Color[] {
  const out = rolePalette(defaultBackground);
  // `BLACK`, not `INK`: a mark on a tile is drawn against the tile, not the
  // board, and stays black under both schemes.
  out[COL_MARK] = BLACK;
  out[COL_GRID] = surfaceGrid(defaultBackground);
  for (let i = 0; i < 10; i++) out[COL_TILE + i] = FREE[i];
  return out;
}

export function computeSize(p: Pick<FloodParams, "w" | "h">, ts: number): Size {
  return { w: border(ts) * 2 + ts * p.w, h: border(ts) * 2 + ts * p.h };
}

// --- draw state -------------------------------------------------------

// Tile-flag bits, packed into the per-cell cache (upstream's `tile`).
const BORDER_L = 0x001;
const BORDER_R = 0x002;
const BORDER_U = 0x004;
const BORDER_D = 0x008;
const CORNER_UL = 0x010;
const CORNER_UR = 0x020;
const CORNER_DL = 0x040;
const CORNER_DR = 0x080;
const CURSOR = 0x100;
const BADFLASH = 0x200;
const SOLNNEXT = 0x400;
const LIT = 0x800;
/** With {@link LIT}: the highlight on this tile is its leading edge. */
const LIT_LEAD = 0x1000;
const OUTLINED = 0x2000;
const COLOR_SHIFT = 14;

export interface FloodDrawState {
  tileSize: number;
  /** What each square shows, as its packed tile. */
  tiles: TileCache;
}

export function newDrawState(state: FloodState, tileSize: number): FloodDrawState {
  return {
    tileSize,
    tiles: new TileCache(state.w * state.h),
  };
}

function drawTile(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  tile: number,
): void {
  const tx = coord(x, ts);
  const ty = coord(y, ts);
  const sep = sepWidth(ts);

  const color =
    tile & BADFLASH
      ? COL_MARK
      : tile & LIT
        ? winSlot(tile & LIT_LEAD ? WIN_LEAD : WIN_BODY)
        : (tile >> COLOR_SHIFT) + COL_TILE;
  dr.drawRect({ x: tx, y: ty, w: ts, h: ts }, color);

  if (sep > 0) {
    if (tile & BORDER_L) dr.drawRect({ x: tx, y: ty, w: sep, h: ts }, COL_GRID);
    if (tile & BORDER_R)
      dr.drawRect({ x: tx + ts - sep, y: ty, w: sep, h: ts }, COL_GRID);
    if (tile & BORDER_U) dr.drawRect({ x: tx, y: ty, w: ts, h: sep }, COL_GRID);
    if (tile & BORDER_D)
      dr.drawRect({ x: tx, y: ty + ts - sep, w: ts, h: sep }, COL_GRID);

    if (tile & CORNER_UL) dr.drawRect({ x: tx, y: ty, w: sep, h: sep }, COL_GRID);
    if (tile & CORNER_UR)
      dr.drawRect({ x: tx + ts - sep, y: ty, w: sep, h: sep }, COL_GRID);
    if (tile & CORNER_DL)
      dr.drawRect({ x: tx, y: ty + ts - sep, w: sep, h: sep }, COL_GRID);
    if (tile & CORNER_DR)
      dr.drawRect({ x: tx + ts - sep, y: ty + ts - sep, w: sep, h: sep }, COL_GRID);
  }

  if (tile & CURSOR) {
    const inset = cursorInset(ts);
    drawRectOutline(
      dr,
      tx + inset,
      ty + inset,
      ts - inset * 2,
      ts - inset * 2,
      COL_MARK,
    );
  }

  // Inside the separators, which this tile draws too, so a mark never
  // covers the line between two regions.
  const box = { x: tx + sep, y: ty + sep, w: ts - 2 * sep, h: ts - 2 * sep };
  const inner = Math.max(2, Math.floor(ts / 16));
  if (tile & SOLNNEXT) dr.drawRing(box, NOTHING_TO_CLEAR, inner);
  if (tile & OUTLINED)
    drawMarkSides(dr, { box, outer: 0, inner }, MARK_ALL, COL_HINT_OUTLINE);

  dr.drawUpdate({ x: tx, y: ty, w: ts, h: ts });
}

/** The frame round the field, one separator wide: as heavy as the line a
 * tile draws at a region's edge, and no heavier. */
function drawFrame(dr: GameDrawing, w: number, h: number, ts: number): void {
  const sep = sepWidth(ts);
  dr.drawRect(
    {
      x: coord(0, ts) - sep,
      y: coord(0, ts) - sep,
      w: ts * w + 2 * sep,
      h: ts * h + 2 * sep,
    },
    COL_GRID,
  );
}

/**
 * The squares filling with `color` would join to the controlled region: the
 * ones the hint rings. Found as upstream does: fill to that color, fill again in
 * an out-of-range sentinel, and keep what was originally that color. None when
 * the region is already that color.
 */
export function joinedBy(
  state: Pick<FloodState, "w" | "h" | "grid" | "colors">,
  color: number,
): number[] {
  const { w, h, grid: from } = state;
  if (from[FILLY * w + FILLX] === color) return [];
  const grid = Uint8Array.from(from);
  const queue = new Int32Array(w * h);
  fill(w, h, grid, FILLX, FILLY, color, queue);
  fill(w, h, grid, FILLX, FILLY, state.colors, queue);
  const out: number[] = [];
  for (let i = 0; i < w * h; i++)
    if (grid[i] === state.colors && from[i] === color) out.push(i);
  return out;
}

export function redraw(
  dr: GameDrawing,
  ds: FloodDrawState,
  frame: Frame<FloodState, FloodUi, FloodMove>,
): void {
  const { state, ui, flash, hint: activeHint } = frame;
  const ts = ds.tileSize;
  const { w, h, colors: ncolors } = state;

  if (ds.tiles.firstFrame()) drawFrame(dr, w, h, ts);

  // The defeat blink: the board in the mark color, but for its second frame.
  const blink = flash.time > 0 && Math.floor(flash.time / DEFEAT_FLASH_FRAME) !== 1;

  // Build the display grid (a mutable copy we may overlay onto).
  const grid = Uint8Array.from(state.grid);

  // Hint overlay: mark every square the next fill joins to the controlled
  // region (upstream's SOLNNEXT) with the out-of-range sentinel `ncolors`.
  let hintColor = 0;
  const next = activeHint?.move;
  const marks = stepMarks(activeHint);
  if (next?.type === "fill" && !completed(state.grid)) {
    hintColor = next.color;
    for (const p of marks.of("ring", CELL)) grid[p.y * w + p.x] = ncolors;
  }
  const outlined = new Set(marks.of("outline", CELL).map((p) => p.y * w + p.x));

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const pos = y * w + x;
      let tile =
        grid[pos] === ncolors
          ? (hintColor << COLOR_SHIFT) | SOLNNEXT
          : grid[pos] << COLOR_SHIFT;
      if (x === 0 || grid[pos - 1] !== grid[pos]) tile |= BORDER_L;
      if (x === w - 1 || grid[pos + 1] !== grid[pos]) tile |= BORDER_R;
      if (y === 0 || grid[pos - w] !== grid[pos]) tile |= BORDER_U;
      if (y === h - 1 || grid[pos + w] !== grid[pos]) tile |= BORDER_D;
      if (x === 0 || y === 0 || grid[pos - w - 1] !== grid[pos]) tile |= CORNER_UL;
      if (x === w - 1 || y === 0 || grid[pos - w + 1] !== grid[pos]) tile |= CORNER_UR;
      if (x === 0 || y === h - 1 || grid[pos + w - 1] !== grid[pos]) tile |= CORNER_DL;
      if (x === w - 1 || y === h - 1 || grid[pos + w + 1] !== grid[pos])
        tile |= CORNER_DR;
      if (ui.cursor.visible && ui.cursor.x === x && ui.cursor.y === y) tile |= CURSOR;
      if (outlined.has(pos)) tile |= OUTLINED;
      if (blink) tile |= BADFLASH;
      // The win flash spreads from the corner the fill starts in. A won board
      // is one region, so a tile's distance through it is the count of
      // squares across and down.
      const tone = flash.win(Math.abs(x - FILLX) + Math.abs(y - FILLY));
      if (tone) tile |= tone === WIN_LEAD ? LIT | LIT_LEAD : LIT;

      if (ds.tiles.changed(pos, tile)) drawTile(dr, ts, x, y, tile);
    }
  }
}
