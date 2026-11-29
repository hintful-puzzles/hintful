/**
 * A planning game's arranged layer drawn as raised numbered tiles in a
 * recessed well (`render/numbered-tile.ts`), each followed from its cell
 * before a move to its cell after it, with the win flash and the hint's marks
 * on the tiles they name.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { cellSurface, givenSurface, INK } from "../color/palette.ts";
import { FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { type MarkKind, stepMarks } from "../contract/hint-words.ts";
import type { Color, PaletteScheme, Point, Size } from "../contract/types.ts";
import { drawRecessedBorder, raisedBevelWidth } from "../render/draw.ts";
import { drawNumberedTile, outlineTileFace } from "../render/numbered-tile.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import type { border, PositionDrawState } from "./render.ts";

/** What a board of tiles draws. */
export interface TilesDraw {
  readonly tiles: {
    /** The layer, an arrangement of each of its values on one cell. */
    readonly layer: string;
    /** The value that is no tile, but the empty well. */
    readonly hole?: number;
    /** What a tile's marks name it as. */
    readonly sort: string;
  };
}

/** A tile by its number, wherever it stands: what a mark on it names. */
export const pieceKind = ({ tiles }: TilesDraw): MarkKind<number> => ({
  name: tiles.sort,
  key: String,
});

const COL_TEXT = FIRST_GAME_SLOT;
const COL_HIGHLIGHT = FIRST_GAME_SLOT + 1;
const COL_LOWLIGHT = FIRST_GAME_SLOT + 2;
/** A tile's face: the lifted surface, so what the player moves stands off the
 * well in both schemes. */
const COL_TILE = FIRST_GAME_SLOT + 3;
const COL_WELL = FIRST_GAME_SLOT + 4;

const INKS = { text: COL_TEXT, highlight: COL_HIGHLIGHT, lowlight: COL_LOWLIGHT };

/** How long a move's tiles take to reach their cells. */
export const SLIDE_TIME = 0.13;

export const tilesScheme: Partial<PaletteScheme> = {
  darkSwaps: [[COL_HIGHLIGHT, COL_LOWLIGHT]],
};

export function tilesColors(defaultBackground: Color): Color[] {
  const { background, highlight, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(background);
  out[COL_TEXT] = INK;
  out[COL_HIGHLIGHT] = highlight;
  out[COL_LOWLIGHT] = lowlight;
  out[COL_TILE] = givenSurface(background);
  out[COL_WELL] = cellSurface(background);
  return out;
}

export const newTilesDrawState = (
  { w, h }: Size,
  tileSize: number,
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h, { words: 2 }) });

/** The cache key of a cell whose tile is on its way to it, or that a moving
 * tile may be over. No value is negative, so the first settled frame paints
 * the cell again. */
const MOVING = -2;

/**
 * Every cell a tile may be over on its way from its cell in `was` to its cell
 * in `values`: each one touching the straight line between them is in the
 * rectangle they are corners of. A slide's are all cells that change, but
 * Solve and its undo take tiles across ones that do not.
 */
function crossedCells(
  was: Layers[string],
  values: Layers[string],
  w: number,
  hole?: number,
): ReadonlySet<number> {
  const crossed = new Set<number>();
  for (let to = 0; to < values.length; to++) {
    if (was[to] === values[to] || values[to] === hole) continue;
    const from = was.indexOf(values[to]);
    const [x0, x1] = [from % w, to % w].sort((a, b) => a - b);
    const [y0, y1] = [Math.floor(from / w), Math.floor(to / w)].sort((a, b) => a - b);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) crossed.add(y * w + x);
  }
  return crossed;
}

/** Paint the board of tiles `draw` describes. */
export function redrawTiles<P extends Layers, B, M>(
  draw: TilesDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  { prev, state, animTime, flash, hint }: Frame<PositionState<P, B>, PositionUi, M>,
  inset: typeof border,
): void {
  const { layer, hole } = draw.tiles;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = inset(ts);
  if (ds.tiles.firstFrame()) {
    const hw = raisedBevelWidth(ts);
    const edge = { left: b - hw, top: b - hw };
    const far = { right: b + w * ts + hw - 1, bottom: b + h * ts + hw - 1 };
    drawRecessedBorder(dr, { ...edge, ...far }, ts, COL_HIGHLIGHT, COL_LOWLIGHT);
  }

  const values = state.position[layer];
  const was = prev === null ? values : prev.position[layer];
  const kind = pieceKind(draw);
  const marks = stepMarks(hint);
  const ringed = new Set(marks.of("ring", kind));
  const outlined = new Set(marks.of("outline", kind));
  const cornerOf = (c: number): Point => ({
    x: b + (c % w) * ts,
    y: b + Math.floor(c / w) * ts,
  });

  const crossed = crossedCells(was, values, w, hole);
  const painted: { c: number; value: number; moving: boolean; tone: WinTone }[] = [];
  for (let c = 0; c < w * h; c++) {
    const value = values[c];
    const moving = was[c] !== value;
    const disturbed = moving || crossed.has(c);
    const tone =
      value === hole ? WIN_NONE : flash.win(sweepStep(c % w, Math.floor(c / w)));
    const marked = (ringed.has(value) ? 1 : 0) | (outlined.has(value) ? 2 : 0);
    const changed = ds.tiles.changed(
      c,
      disturbed ? MOVING : value,
      tone | (marked << 2),
    );
    if (changed || disturbed) painted.push({ c, value, moving, tone });
  }
  // A tile at rest is under one that crosses it.
  painted.sort((a, b) => Number(a.moving) - Number(b.moving));

  // Every cell a tile is leaving or entering is emptied before any tile is
  // painted, so a line of them slides over the well and over no old tile.
  for (const { c, value, moving } of painted)
    if (moving || value === hole)
      dr.drawRect({ ...cornerOf(c), w: ts, h: ts }, COL_WELL);

  const progress = Math.max(0, Math.min(1, animTime / SLIDE_TIME));
  for (const { c, value, moving, tone } of painted) {
    const to = cornerOf(c);
    let at = to;
    if (value !== hole) {
      if (moving) {
        const from = cornerOf(was.indexOf(value));
        at = {
          x: from.x + Math.floor(progress * (to.x - from.x)),
          y: from.y + Math.floor(progress * (to.y - from.y)),
        };
      }
      const face = tone ? winSlot(tone) : COL_TILE;
      drawNumberedTile(dr, ts, at, value, face, INKS, ringed.has(value));
    }
    if (outlined.has(value)) outlineTileFace(dr, ts, at);
    dr.drawUpdate({ ...at, w: ts, h: ts });
    if (moving) dr.drawUpdate({ ...to, w: ts, h: ts });
  }
}
