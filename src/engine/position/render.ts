/**
 * A planning game's drawing where its description draws a `pair`: a layer of
 * two values as the two-state pair on a quiet surface (`render/piece.ts`), a
 * relation as a diagram on each piece, the cursor, the win flash and the
 * hint's marks.
 */

import { coord } from "../board/geometry.ts";
import { BLACK, TWO, WHITE } from "../color/colors.ts";
import { cellSurface, surfaceGrid } from "../color/palette.ts";
import {
  COL_CURSOR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { drawThickRectOutline } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import {
  drawCellRing,
  drawMarkSides,
  type MarkBand,
  MarkOutlines,
} from "../render/hint-mark.ts";
import { drawPiece, type PairIndex, TWO_SHAPES } from "../render/piece.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import type { PositionGesture, PositionUi } from "./input.ts";

/** What a board of the pair draws. */
export interface PairDraw {
  /** The layer of 0 and 1 drawn as the pair, `first` being the value its
   * first piece shows, and each value's character in the text format. */
  readonly pair: {
    readonly layer: string;
    readonly first: 0 | 1;
    readonly glyphs: { readonly 0: string; readonly 1: string };
  };
  /** The relation drawn on each cell's piece. */
  readonly diagram?: string;
}

export interface PositionDrawState {
  readonly tileSize: number;
  /** Per cell, the bits {@link drawnKey} packs. */
  readonly tiles: TileCache;
  /** Per tile, the lines of marks across it, which no word holds, on a board
   * of paths. */
  readonly lines?: string[];
}

const COL_SURFACE = FIRST_GAME_SLOT;
const COL_GRID = FIRST_GAME_SLOT + 1;
/** The pair's two pieces, in its order, then the diagram on each. */
const COL_PIECE = FIRST_GAME_SLOT + 2;
const COL_DIAGRAM = FIRST_GAME_SLOT + 4;

export const PREFERRED_TILE_SIZE = 48;
/** How long a piece takes to change into the other. */
export const CHANGE_TIME = 0.25;

/** The board's inset: half a tile on every side. */
export const border = (tileSize: number): number => tileSize >> 1;

/** The inset of a board whose lines slide: a tile, which an arrow fills. */
export const arrowBorder = (tileSize: number): number => tileSize;

/** The inset of the board played by `gesture`. */
export const borderOf = (gesture: PositionGesture): typeof border =>
  "slides" in gesture ? arrowBorder : border;

/** The cells in cell `c`'s set of the dealt relation named `relation`, which
 * the compiler holds to be one. */
export const membersOf = <B>(
  board: PositionBoard<B>,
  relation: string,
  c: number,
): readonly number[] =>
  (board.dealt as Readonly<Record<string, readonly (readonly number[])[]>>)[relation][
    c
  ];

export function positionColors(background: Color): Color[] {
  const ret = rolePalette(background);
  ret[COL_SURFACE] = cellSurface(background);
  ret[COL_GRID] = surfaceGrid(background);
  ret[COL_PIECE] = TWO[0];
  ret[COL_PIECE + 1] = TWO[1];
  // Pinned and not ink or paper: each diagram is read against a piece whose
  // own lightness barely moves between the schemes, the lighter of the pair
  // taking the dark one.
  ret[COL_DIAGRAM] = WHITE;
  ret[COL_DIAGRAM + 1] = BLACK;
  return ret;
}

/** The middle of the square at `at`, which may be off the grid, in pixels. */
export function middleAt(
  inset: typeof border,
  tileSize: number,
  { x, y }: Point,
): Point {
  const half = Math.floor(tileSize / 2);
  const b = inset(tileSize);
  return { x: coord(x, tileSize, b) + half, y: coord(y, tileSize, b) + half };
}

export function positionSize({ w, h }: Size, tileSize: number, inset = border): Size {
  const b = inset(tileSize);
  return { w: tileSize * w + 2 * b, h: tileSize * h + 2 * b };
}

export const newPositionDrawState = (
  { w, h }: Size,
  tileSize: number,
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h) });

/** What one tile shows. */
interface Tile {
  /** The piece the cell holds. */
  readonly piece: PairIndex;
  /** How far the cell is through its change from the other piece, or `null`
   * where it is not changing. */
  readonly changing: number | null;
  readonly cursor: boolean;
  readonly stripes: boolean;
  readonly tone: WinTone;
}

/** A tile's cache key, beside its hint mark sides (a byte). A tile that is
 * changing is painted on every frame, so its progress is not in it. */
const drawnKey = (t: Tile, sides: number): number =>
  t.piece |
  (t.changing === null ? 0 : 2) |
  (t.cursor ? 4 : 0) |
  (t.stripes ? 8 : 0) |
  (t.tone << 4) |
  (sides << 6);

/** Paint the board `draw` describes. */
export function redrawPosition<P extends Layers, B, M>(
  draw: PairDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { prev, state, ui, animTime, flash, hint } = frame;
  const { board } = state;
  const { w, h } = board;
  const ts = ds.tileSize;
  const b = border(ts);
  if (ds.tiles.firstFrame()) drawGrid(dr, w, h, ts);

  const { layer, first } = draw.pair;
  const values = state.position[layer];
  const was = animTime > 0 && prev !== null ? prev.position[layer] : values;
  const named = stepMarks(hint ?? frame.deadEnd);
  const marks = new MarkOutlines(named.of("ring", CELL), named.of("outline", CELL), {
    words: named,
  });
  const striped = new Set(named.of("stripes", CELL).map((p) => p.y * w + p.x));

  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = (c - x) / w;
    const tile: Tile = {
      piece: values[c] === first ? 0 : 1,
      changing: values[c] === was[c] ? null : animTime / CHANGE_TIME,
      cursor: ui.cursor?.visible === true && ui.cursor.x === x && ui.cursor.y === y,
      stripes: striped.has(c),
      tone: flash.win(sweepStep(x, y)),
    };
    const key = drawnKey(tile, marks.packed(x, y));
    if (!ds.tiles.changed(c, key) && tile.changing === null) continue;

    const box: Rect = {
      x: x * ts + b + 1,
      y: y * ts + b + 1,
      w: ts - 1,
      h: ts - 1,
    };
    dr.clip(box);
    drawTile(dr, box, ts, tile);
    // The diagram is sized to a whole piece, so a piece that is changing
    // carries none.
    if (draw.diagram !== undefined && tile.changing === null)
      for (const d of membersOf(board, draw.diagram, c))
        drawMember(
          dr,
          box,
          ts,
          (d % w) - x,
          Math.floor(d / w) - y,
          COL_DIAGRAM + tile.piece,
        );
    // The cursor, at the cell's edge and beside the piece. Wider than a hint
    // mark, so a cell that has both shows the cursor inside the mark.
    if (tile.cursor)
      drawThickRectOutline(dr, box, Math.max(3, Math.floor(ts / 12)), COL_CURSOR);
    // The ring last, so it wins a cell that is both.
    const band: MarkBand = { box, outer: 0, inner: Math.max(2, ts >> 4) };
    drawMarkSides(dr, band, marks.evidenceSides(x, y), COL_HINT_OUTLINE);
    if (marks.targetSides(x, y)) drawCellRing(dr, band, NOTHING_TO_CLEAR);
    dr.unclip();
    dr.drawUpdate(box);
  }
}

function drawGrid(dr: GameDrawing, w: number, h: number, ts: number): void {
  const b = border(ts);
  for (let i = 0; i <= w; i++) {
    const x = i * ts + b;
    dr.drawLine({ x, y: b }, { x, y: h * ts + b }, COL_GRID, 1);
  }
  for (let i = 0; i <= h; i++) {
    const y = i * ts + b;
    dr.drawLine({ x: b, y }, { x: w * ts + b, y }, COL_GRID, 1);
  }
}

/** A cell's surface, its stripes and its piece. */
function drawTile(dr: GameDrawing, box: Rect, ts: number, tile: Tile): void {
  const { piece, changing, stripes, tone } = tile;
  dr.drawRect(box, tone ? winSlot(tone) : COL_SURFACE);
  // Under the piece: the bands mark the cell, and the piece is what it holds.
  if (stripes) dr.drawHatch(box, hatchPeriod(ts));
  const paint = (i: PairIndex, grown: number): void =>
    drawPiece(dr, box, TWO_SHAPES[i], COL_PIECE + i, grown);
  // The old piece shrinks into the middle of its cell, and then the new one
  // grows out of it: two shapes in one cell at once read as neither.
  if (changing === null) paint(piece, 1);
  else if (changing < 0.5) paint(piece === 0 ? 1 : 0, 1 - 2 * changing);
  else paint(piece, 2 * changing - 1);
}

/** One member of a cell's diagram, `(dx, dy)` cells from it: a small square,
 * filled where it is the cell itself. */
function drawMember(
  dr: GameDrawing,
  box: Rect,
  ts: number,
  dx: number,
  dy: number,
  color: number,
): void {
  const unit = Math.max(1, Math.floor(ts / 16));
  const side = 2 * unit;
  const half = Math.floor(ts / 2);
  const x = box.x - 1 + half + (2 * dx - 1) * unit;
  const y = box.y - 1 + half + (2 * dy - 1) * unit;
  if (dx === 0 && dy === 0) {
    dr.drawRect({ x, y, w: side + 1, h: side + 1 }, color);
    return;
  }
  dr.drawLine({ x, y }, { x: x + side, y }, color, 1);
  dr.drawLine({ x, y: y + side }, { x: x + side, y: y + side }, color, 1);
  dr.drawLine({ x, y }, { x, y: y + side }, color, 1);
  dr.drawLine({ x: x + side, y }, { x: x + side, y: y + side }, color, 1);
}
