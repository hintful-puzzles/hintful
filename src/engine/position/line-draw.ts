/**
 * What is drawn of a board whose lines slide, whatever is on its squares: a
 * line on its way round the edge, and the arrows at the ends of each line
 * that slides.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { raisedBevelWidth } from "../render/draw.ts";
import { drawLineArrow, type LineArrowFill } from "../render/line-arrow.ts";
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
import { arrowBorder, type PositionDrawState } from "./render.ts";
import { draggedBy } from "./slide-input.ts";

/** What drawing a board whose lines slide asks of its rules. */
export interface SlidingLines {
  spaceOf(s: PositionState<Layers, unknown>): GridSpace;
  /** The slide of the arrow at `at`, or `null` where there is no arrow. */
  arrowAt(s: PositionState<Layers, unknown>, at: Point): LineSlide | null;
  /** Whether the line `line` slides at all. */
  slides(s: PositionState<Layers, unknown>, line: number): boolean;
}

/** How long a move's tiles take to reach their cells. */
export const SLIDE_TIME = 0.13;

export const progressOf = (animTime: number): number =>
  Math.max(0, Math.min(1, animTime / SLIDE_TIME));

/** The cache key of a cell whose tile is on its way to it, or that a moving
 * tile may be over. No cell's own key is negative, so the first settled frame
 * paints it again. */
export const MOVING = -2;

/** A line partly along, where its tiles are `offset` pixels on from their
 * cells and go round its ends. */
interface LineMotion {
  readonly cells: readonly number[];
  readonly offset: number;
  /** The slide being shown, or `null` where the player drags the line. */
  readonly slid: LineSlide | null;
}

/** The line on its way: the one the player drags, else the one the move being
 * shown slid. */
export function motionOf<P extends Layers, B, M>(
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
    return { cells: sp.lineCells[line], offset, slid: null };
  }
  const slid = prev && slideBetween(prev, state, dir < 0, sp);
  if (slid === null) return null;
  const offset = Math.round((progressOf(animTime) - 1) * slid.by * ts);
  return { cells: sp.lineCells[slid.slide], offset, slid };
}

/** Paint the line on its way over `ground`, each cell's tile by `paint` at its
 * top left corner. `cornerOf` gives a resting cell's, and a tile takes `edge`
 * pixels more than its cell each way, for a grid line it shares. */
export function drawMovingLine(
  dr: GameDrawing,
  { cells, offset }: LineMotion,
  ts: number,
  { ground, edge = 0 }: { readonly ground: number; readonly edge?: number },
  cornerOf: (c: number) => Point,
  paint: (at: Point, c: number) => void,
): void {
  const start = cornerOf(cells[0]);
  const span = cells.length * ts;
  const across = cornerOf(cells[1]).x > start.x;
  const line = {
    ...start,
    w: (across ? span : ts) + edge,
    h: (across ? ts : span) + edge,
  };
  dr.clip(line);
  dr.drawRect(line, ground);
  cells.forEach((c, i) => {
    const along = (((i * ts + offset) % span) + span) % span;
    // A tile over the line's end is at both of its ends.
    for (const on of along > span - ts ? [along, along - span] : [along])
      paint(
        across ? { x: start.x + on, y: start.y } : { x: start.x, y: start.y + on },
        c,
      );
  });
  dr.unclip();
  dr.drawUpdate(line);
}

/** Paint the arrows that changed, in `plain` with the outline `outline`: each
 * that is there, the cursor's and the hint's filled. The cursor's is where the
 * player is looking, so it wins. The hint's is the click that moves the piece
 * it rings, so it goes with that ring. */
export function drawArrows<P extends Layers, B, M>(
  sliding: SlidingLines,
  dr: GameDrawing,
  ds: PositionDrawState,
  { state, ui: { cursor }, hint }: Frame<PositionState<P, B>, PositionUi, M>,
  ringsTile: boolean,
  { plain, outline }: { readonly plain: number; readonly outline: number },
): void {
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = arrowBorder(ts);
  const hw = raisedBevelWidth(ts);
  const hinted = ringsTile ? asLineSlide(hint?.move) : null;
  arrowPlaces(state.board).forEach((at, i) => {
    const slide = sliding.arrowAt(state, at);
    if (slide === null) return;
    let fill: LineArrowFill = plain;
    if (hinted?.slide === slide.slide && Math.sign(hinted.by) === slide.by)
      fill = "hinted";
    if (cursor?.visible === true && cursor.x === at.x && cursor.y === at.y)
      fill = COL_CURSOR;
    if (!ds.tiles.changed(w * h + i, fill === "hinted" ? 0 : fill)) return;
    const x = b + at.x * ts;
    const y = b + at.y * ts;
    // Its square, but for what the board draws along one side.
    const box = { x: x + hw, y: y + hw, w: ts - 2 * hw, h: ts - 2 * hw };
    dr.drawRect(box, COL_BACKGROUND);
    const middle = { x: x + ts / 2, y: y + ts / 2 };
    const inRow = at.y >= 0 && at.y < h;
    const way = inRow ? { x: slide.by, y: 0 } : { x: 0, y: slide.by };
    drawLineArrow(dr, ts, middle, way, fill, outline);
    dr.drawUpdate(box);
  });
}
