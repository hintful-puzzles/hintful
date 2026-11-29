/**
 * A planning game's arranged layer drawn as raised numbered tiles in a
 * recessed well (`render/numbered-tile.ts`), each followed from its cell
 * before a move to its cell after it, with the cursor, the win flash and the
 * hint's marks on the tiles they name and the squares it rings. Where the board's lines slide, a line
 * that does goes round the edge, and each has its arrows at its ends.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { cellSurface, givenSurface, INK } from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { type MarkKind, SQUARE, stepMarks } from "../contract/hint-words.ts";
import type { Color, PaletteScheme, Point, Size } from "../contract/types.ts";
import { drawRecessedBorder, raisedBevelWidth } from "../render/draw.ts";
import { drawLineArrow, type LineArrowFill } from "../render/line-arrow.ts";
import {
  drawNumberedTile,
  outlineTileFace,
  ringTileFace,
} from "../render/numbered-tile.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  arrowPlaces,
  asLineSlide,
  type LineSlide,
  slideBetween,
} from "./line-slide.ts";
import { arrowBorder, border, type PositionDrawState } from "./render.ts";
import { draggedBy } from "./slide-input.ts";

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

/** What drawing a board whose lines slide asks of its rules. */
export interface SlidingLines {
  spaceOf(s: PositionState<Layers, unknown>): GridSpace;
  /** The slide of the arrow at `at`, or `null` where there is no arrow. */
  arrowAt(s: PositionState<Layers, unknown>, at: Point): LineSlide | null;
  /** Whether the line `line` slides at all. */
  slides(s: PositionState<Layers, unknown>, line: number): boolean;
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
/** An arrow: the bevel's lowlight in a slot of its own, which the dark
 * scheme's swap leaves alone. */
export const COL_ARROW = FIRST_GAME_SLOT + 5;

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

/** A line partly along, where its tiles are `offset` pixels on from their
 * cells and go round its ends. */
interface LineMotion {
  readonly cells: readonly number[];
  readonly offset: number;
}

const progressOf = (animTime: number): number =>
  Math.max(0, Math.min(1, animTime / SLIDE_TIME));

/** The line on its way: the one the player drags, else the one the move being
 * shown slid. */
function motionOf<P extends Layers, B, M>(
  sliding: SlidingLines,
  {
    prev,
    state,
    dir,
    ui: { dragged },
    animTime,
  }: Frame<PositionState<P, B>, PositionUi, M>,
  ts: number,
): LineMotion | null {
  const sp = sliding.spaceOf(state);
  if (dragged && dragged.line !== null && sliding.slides(state, dragged.line)) {
    const { line, from, at } = dragged;
    const offset = draggedBy({ line, from, at }, state.board);
    return { cells: sp.lineCells[line], offset };
  }
  const slid = prev && slideBetween(prev, state, dir < 0, sp);
  if (slid === null) return null;
  const offset = Math.round((progressOf(animTime) - 1) * slid.by * ts);
  return { cells: sp.lineCells[slid.slide], offset };
}

/** Paint the arrows that changed: each that is there, the cursor's and the
 * hint's filled. The cursor's is where the player is looking, so it wins. The
 * hint's is the click that moves the piece it rings, so it goes with that
 * ring. */
function drawArrows<P extends Layers, B, M>(
  sliding: SlidingLines,
  dr: GameDrawing,
  ds: PositionDrawState,
  { state, ui: { cursor }, hint }: Frame<PositionState<P, B>, PositionUi, M>,
  ringsTile: boolean,
): void {
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = arrowBorder(ts);
  const hw = raisedBevelWidth(ts);
  const hinted = ringsTile ? asLineSlide(hint?.move) : null;
  arrowPlaces(state.board).forEach((at, i) => {
    const slide = sliding.arrowAt(state, at);
    if (slide === null) return;
    let fill: LineArrowFill = COL_ARROW;
    if (hinted?.slide === slide.slide && Math.sign(hinted.by) === slide.by)
      fill = "hinted";
    if (cursor?.visible === true && cursor.x === at.x && cursor.y === at.y)
      fill = COL_CURSOR;
    if (!ds.tiles.changed(w * h + i, fill === "hinted" ? 0 : fill)) return;
    const x = b + at.x * ts;
    const y = b + at.y * ts;
    // Its square, but for the well's bevel along one side.
    const box = { x: x + hw, y: y + hw, w: ts - 2 * hw, h: ts - 2 * hw };
    dr.drawRect(box, COL_BACKGROUND);
    const middle = { x: x + ts / 2, y: y + ts / 2 };
    const inRow = at.y >= 0 && at.y < h;
    const way = inRow ? { x: slide.by, y: 0 } : { x: 0, y: slide.by };
    drawLineArrow(dr, ts, middle, way, fill, COL_TEXT);
    dr.drawUpdate(box);
  });
}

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
  if (ds.tiles.firstFrame()) {
    const hw = raisedBevelWidth(ts);
    const edge = { left: b - hw, top: b - hw };
    const far = { right: b + w * ts + hw - 1, bottom: b + h * ts + hw - 1 };
    drawRecessedBorder(dr, { ...edge, ...far }, ts, COL_HIGHLIGHT, COL_LOWLIGHT);
  }

  const values = state.position[layer];
  // A line on its way is all that moves: a drag shows no move before it.
  const motion = sliding && motionOf(sliding, frame, ts);
  const was = prev === null || motion !== null ? values : prev.position[layer];
  const kind = pieceKind(draw);
  const marks = stepMarks(hint);
  const ringed = new Set(marks.of("ring", kind));
  const outlined = new Set(marks.of("outline", kind));
  const squares = new Set(marks.of("ring", SQUARE));
  const cornerOf = (c: number): Point => ({
    x: b + (c % w) * ts,
    y: b + Math.floor(c / w) * ts,
  });

  const { cursor } = ui;
  const cursorAt = cursor?.visible === true ? cursor : null;
  /** Paint the tile `value`, its top left corner at `at`. */
  const drawTile = (at: Point, value: number, tone: WinTone, under: boolean): void => {
    if (value !== hole) {
      const still = under ? COL_LOWLIGHT : COL_TILE;
      const face = tone ? winSlot(tone) : still;
      drawNumberedTile(dr, ts, at, value, face, INKS, ringed.has(value));
    }
    if (outlined.has(value)) outlineTileFace(dr, ts, at);
  };

  const crossed = crossedCells(was, values, w, hole);
  const onLine = new Set(motion?.cells);
  const tones: WinTone[] = [];
  const ringedSquares: number[] = [];
  const painted: { c: number; value: number; moving: boolean; under: boolean }[] = [];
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
    let at = to;
    if (moving && value !== hole) {
      const from = cornerOf(was.indexOf(value));
      at = {
        x: from.x + Math.floor(progress * (to.x - from.x)),
        y: from.y + Math.floor(progress * (to.y - from.y)),
      };
    }
    drawTile(at, value, tones[c], under && !moving);
    dr.drawUpdate({ ...at, w: ts, h: ts });
    if (moving) dr.drawUpdate({ ...to, w: ts, h: ts });
  }

  if (motion !== null) {
    const { cells, offset } = motion;
    const start = cornerOf(cells[0]);
    const span = cells.length * ts;
    const across = cornerOf(cells[1]).x > start.x;
    const line = { ...start, w: across ? span : ts, h: across ? ts : span };
    dr.clip(line);
    dr.drawRect(line, COL_WELL);
    cells.forEach((c, i) => {
      const along = (((i * ts + offset) % span) + span) % span;
      // A tile over the line's end is at both of its ends.
      for (const on of along > span - ts ? [along, along - span] : [along]) {
        const at = across
          ? { x: start.x + on, y: start.y }
          : { x: start.x, y: start.y + on };
        drawTile(at, values[c], tones[c], false);
      }
    });
    dr.unclip();
    dr.drawUpdate(line);
  }
  // A square's ring stays where it is, and a tile on its way goes under it.
  for (const c of ringedSquares) {
    const at = cornerOf(c);
    ringTileFace(dr, ts, at, values[c] === hole ? null : values[c]);
    dr.drawUpdate({ ...at, w: ts, h: ts });
  }
  if (sliding !== null) drawArrows(sliding, dr, ds, frame, ringed.size > 0);
}
