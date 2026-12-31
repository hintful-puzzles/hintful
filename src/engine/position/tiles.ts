/**
 * A planning game's arranged layer drawn as raised numbered tiles in a
 * recessed well (`render/numbered-tile.ts`), each followed from its cell
 * before a move to its cell after it, with the cursor, the win flash and the
 * hint's marks on the tiles they name and the squares it rings. Where the board's lines slide, a line
 * that does goes round the edge, and each has its arrows at its ends.
 */

import { cellCorner } from "../board/geometry.ts";
import { bevelOn, mkhighlight } from "../color/color-mkhighlight.ts";
import { cellSurface, INK, TILE_FACE } from "../color/palette.ts";
import { FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { type MarkKind, SQUARE, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Size } from "../contract/types.ts";
import { drawRecessedBorder, raisedBevelWidth } from "../render/draw.ts";
import {
  drawNumberedTile,
  outlineTileFace,
  ringTileFace,
} from "../render/numbered-tile.ts";
import { TileCache } from "../render/tile-cache.ts";
import {
  type Flash,
  sweepStep,
  WIN_NONE,
  type WinTone,
  winSlot,
} from "../render/win-wave.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  drawArrows,
  drawMovingLine,
  MOVING,
  motionOf,
  progressOf,
  type SlidingLines,
} from "./line-draw.ts";
import { arrowPlaces } from "./line-slide.ts";
import type { Layers } from "./position-runtime.ts";
import { arrowBorder, border, type PositionDrawState } from "./render.ts";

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

export const COL_TEXT = FIRST_GAME_SLOT;
export const COL_HIGHLIGHT = FIRST_GAME_SLOT + 1;
export const COL_LOWLIGHT = FIRST_GAME_SLOT + 2;
/** A tile's face. */
export const COL_TILE = FIRST_GAME_SLOT + 3;
export const COL_WELL = FIRST_GAME_SLOT + 4;
/** An arrow: a mid gray in both schemes. */
const COL_ARROW = FIRST_GAME_SLOT + 5;

const ARROW_INKS = { plain: COL_ARROW, outline: COL_TEXT };

const INKS = {
  text: COL_TEXT,
  highlight: COL_HIGHLIGHT,
  lowlight: COL_LOWLIGHT,
};

/** A tile's edges, right way up in each scheme. */
export const TILE_BEVEL = bevelOn(TILE_FACE);

export function tilesColors(defaultBackground: Color): Color[] {
  const { background, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(background);
  out[COL_TEXT] = INK;
  out[COL_HIGHLIGHT] = TILE_BEVEL.highlight;
  out[COL_LOWLIGHT] = TILE_BEVEL.lowlight;
  out[COL_TILE] = TILE_FACE;
  out[COL_WELL] = cellSurface(background);
  out[COL_ARROW] = lowlight;
  return out;
}

export const newTilesDrawState = (
  { w, h }: Size,
  tileSize: number,
): PositionDrawState => ({
  tileSize,
  // The arrows' places come after the cells.
  tiles: new TileCache(w * h + arrowPlaces({ w, h }).length, { words: 2 }),
});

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

/** A cell a frame repaints: the tile in it, whether the tile moves there,
 * and whether the cursor is on it. */
interface PaintedTile {
  c: number;
  value: number;
  moving: boolean;
  under: boolean;
}

/** Each cell's win tone, and the cells whose key changed or whose tile is
 * disturbed: the ringed squares among them, and those not on a sliding line,
 * which are painted. */
function tilesChanged(
  ds: PositionDrawState,
  on: {
    w: number;
    h: number;
    was: Layers[string];
    values: Layers[string];
    hole?: number;
    crossed: ReadonlySet<number>;
    onLine: ReadonlySet<number>;
    cursorAt: Point | null;
    flash: Flash;
    marks: { ringed: Set<number>; outlined: Set<number>; squares: Set<number> };
  },
): { tones: WinTone[]; ringedSquares: number[]; painted: PaintedTile[] } {
  const { w, h, was, values, hole, crossed, onLine, cursorAt, flash } = on;
  const { ringed, outlined, squares } = on.marks;
  const tones: WinTone[] = [];
  const ringedSquares: number[] = [];
  const painted: PaintedTile[] = [];
  for (let c = 0; c < w * h; c++) {
    const value = values[c];
    const moving = was[c] !== value;
    const disturbed = moving || crossed.has(c) || onLine.has(c);
    const x = c % w;
    const y = Math.floor(c / w);
    const under = cursorAt?.x === x && cursorAt.y === y;
    const tone = value === hole ? WIN_NONE : flash.win(sweepStep(x, y));
    tones.push(tone);
    const marked = (ringed.has(value) ? 1 : 0) | (outlined.has(value) ? 2 : 0);
    const changed = ds.tiles.changed(
      c,
      disturbed ? MOVING : value,
      tone | (marked << 2) | (under ? 16 : 0) | (squares.has(c) ? 32 : 0),
    );
    if ((changed || disturbed) && squares.has(c)) ringedSquares.push(c);
    if ((changed || disturbed) && !onLine.has(c))
      painted.push({ c, value, moving, under });
  }
  return { tones, ringedSquares, painted };
}

/** Rings the squares `cells`. A square's ring stays where it is, and a tile on
 * its way goes under it. */
function ringSquares(
  dr: GameDrawing,
  ts: number,
  cells: readonly number[],
  cornerOf: (c: number) => Point,
  valueAt: (c: number) => number | null,
): void {
  for (const c of cells) {
    const at = cornerOf(c);
    ringTileFace(dr, ts, at, valueAt(c));
    dr.drawUpdate({ ...at, w: ts, h: ts });
  }
}

/** The bevel sunk round the well, whose top left corner is `b` in. */
export function drawWell(dr: GameDrawing, { w, h }: Size, b: number, ts: number): void {
  const hw = raisedBevelWidth(ts);
  const edge = { left: b - hw, top: b - hw };
  const far = { right: b + w * ts + hw - 1, bottom: b + h * ts + hw - 1 };
  drawRecessedBorder(dr, { ...edge, ...far }, ts, COL_HIGHLIGHT, COL_LOWLIGHT);
}

/** Where a tile on its way from `from` to `to` is. */
const between = (from: Point, to: Point, progress: number): Point => ({
  x: from.x + Math.floor(progress * (to.x - from.x)),
  y: from.y + Math.floor(progress * (to.y - from.y)),
});

/** Paint the board of tiles `draw` describes, whose lines `sliding` says
 * slide, where they do. */
export function redrawTiles<P extends Layers, B, M>(
  draw: TilesDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
  sliding: SlidingLines | null,
): void {
  const { prev, state, ui, animTime, flash, hint } = frame;
  const { layer, hole } = draw.tiles;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = (sliding === null ? border : arrowBorder)(ts);
  if (ds.tiles.firstFrame()) drawWell(dr, { w, h }, b, ts);

  const values = state.position[layer];
  // A line on its way is all that moves: a drag shows no move before it.
  const motion = sliding && motionOf(sliding, frame, ts);
  const was = prev === null || motion !== null ? values : prev.position[layer];
  const kind = pieceKind(draw);
  const marks = stepMarks(hint);
  const ringed = new Set(marks.of("ring", kind));
  const outlined = new Set(marks.of("outline", kind));
  const squares = new Set(marks.of("ring", SQUARE));
  const cornerOf = (c: number): Point => cellCorner(c, w, ts, b);

  const { cursor } = ui;
  const cursorAt = cursor?.visible === true ? cursor : null;
  /** Paint the tile `value`, its top left corner at `at`. */
  const drawTile = (at: Point, value: number, tone: WinTone, under: boolean): void => {
    if (value !== hole) {
      const still = under ? COL_LOWLIGHT : COL_TILE;
      const face = tone ? winSlot(tone) : still;
      drawNumberedTile(dr, ts, at, value, { face, ringed: ringed.has(value) }, INKS);
    }
    if (outlined.has(value)) outlineTileFace(dr, ts, at);
  };

  const onLine = new Set(motion?.cells);
  const { tones, ringedSquares, painted } = tilesChanged(ds, {
    w,
    h,
    was,
    values,
    hole,
    crossed: crossedCells(was, values, w, hole),
    onLine,
    cursorAt,
    flash,
    marks: { ringed, outlined, squares },
  });
  // A tile at rest is under one that crosses it.
  painted.sort((a, b) => Number(a.moving) - Number(b.moving));

  // Every cell a tile is leaving or entering is emptied before any tile is
  // painted, so a line of them slides over the well and over no old tile.
  for (const { c, value, moving, under } of painted)
    if (moving || value === hole)
      dr.drawRect({ ...cornerOf(c), w: ts, h: ts }, under ? COL_LOWLIGHT : COL_WELL);

  const progress = progressOf(animTime);
  for (const { c, value, moving, under } of painted) {
    const to = cornerOf(c);
    const at =
      moving && value !== hole
        ? between(cornerOf(was.indexOf(value)), to, progress)
        : to;
    drawTile(at, value, tones[c], under && !moving);
    dr.drawUpdate({ ...at, w: ts, h: ts });
    if (moving) dr.drawUpdate({ ...to, w: ts, h: ts });
  }

  if (motion !== null)
    drawMovingLine(dr, motion, ts, { ground: COL_WELL }, cornerOf, (at, c) =>
      drawTile(at, values[c], tones[c], false),
    );
  ringSquares(dr, ts, ringedSquares, cornerOf, (c) =>
    values[c] === hole ? null : values[c],
  );
  if (sliding !== null) drawArrows(sliding, dr, ds, frame, ringed.size > 0, ARROW_INKS);
}
