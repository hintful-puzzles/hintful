/**
 * The arithmetic of a zoomed board: which part of it the canvas shows.
 *
 * Pure, so it is tested without a DOM. `PuzzleView` holds the state, and no
 * game knows of it: a game draws the whole board and is pressed in the whole
 * board's coordinates at any zoom.
 *
 * Every length is in CSS pixels, and every origin is whole, since games draw
 * on whole pixels and a blitter takes nothing else.
 */

import { clamp } from "../../engine/board/clamp.ts";
import type { Point, Rect, Size } from "../../engine/contract/types.ts";

/** The fitted board. */
export const MIN_ZOOM = 1;

/** Six times the fitted board: enough for the 9 px squares a phone gives
 * Pattern's 30x30 to pass a 44 px touch target. */
export const MAX_ZOOM = 6;

/** The part of a board a canvas shows. */
export interface BoardView {
  /** The whole board, at the size it is drawn. */
  readonly board: Size;
  /** The canvas: never larger than the board. */
  readonly canvas: Size;
  /** The board's point at the canvas's top left. */
  readonly origin: Point;
}

export function clampZoom(zoom: number): number {
  return clamp(zoom, MIN_ZOOM, MAX_ZOOM);
}

/** The view of `board` in `space` nearest to one from `origin`: whole pixels,
 * and no bare space past an edge of the board. */
export function viewAt(board: Size, space: Size, origin: Point): BoardView {
  const canvas = { w: Math.min(board.w, space.w), h: Math.min(board.h, space.h) };
  return {
    board,
    canvas,
    origin: {
      x: clamp(Math.round(origin.x), 0, board.w - canvas.w),
      y: clamp(Math.round(origin.y), 0, board.h - canvas.h),
    },
  };
}

/** How far past the view the canvas holds the board on each side, as a share
 * of the view: a frame that a gesture has moved before the board is redrawn
 * shows the board, not bare space. As Chris Boyle's Android port
 * (`ZOOM_OVERDRAW_PROPORTION`). */
const DRAWN_MARGIN = 0.25;

/** A gesture that scales the drawing by more than this, either way, has it
 * redrawn: past it a bitmap shows blurred or thin. */
const REDRAWN_PAST_SCALE = 1.25;

/** The part of the board the canvas holds: what shows of it, and a margin
 * past that held to the board's edges. */
export function drawnPart(view: BoardView): Rect {
  const along = (origin: number, canvas: number, board: number) => {
    const margin = Math.round(canvas * DRAWN_MARGIN);
    const start = Math.max(0, origin - margin);
    return [start, Math.min(board, origin + canvas + margin) - start];
  };
  const [x, w] = along(view.origin.x, view.canvas.w, view.board.w);
  const [y, h] = along(view.origin.y, view.canvas.h, view.board.h);
  return { x, y, w, h };
}

/**
 * Whether `preview` of `view` needs the board redrawn while the gesture goes
 * on: it shows a part within half a margin of the edge of what is drawn, so
 * that the redraw lands before the edge does (PDF.js redraws its detail view
 * at half a margin), or scales the drawing past {@link REDRAWN_PAST_SCALE}.
 */
export function outrunsDrawn(view: BoardView, preview: Preview): boolean {
  const { scale } = preview;
  if (scale > REDRAWN_PAST_SCALE || scale < 1 / REDRAWN_PAST_SCALE) return true;
  const drawn = drawnPart(view);
  const along = (
    p: number,
    origin: number,
    canvas: number,
    start: number,
    length: number,
    board: number,
  ) => {
    // What shows of the board, in the drawing's own pixels.
    const low = origin - p / scale;
    const high = origin + (canvas - p) / scale;
    const slack = Math.round(canvas * DRAWN_MARGIN) / 2;
    return (
      (start > 0 && low < start + slack) ||
      (start + length < board && high > start + length - slack)
    );
  };
  const { origin, canvas, board } = view;
  return (
    along(preview.x, origin.x, canvas.w, drawn.x, drawn.w, board.w) ||
    along(preview.y, origin.y, canvas.h, drawn.y, drawn.h, board.h)
  );
}

/** The board's point under `at`, a point of the canvas. */
export function toBoard(view: BoardView, at: Point): Point {
  return { x: view.origin.x + at.x, y: view.origin.y + at.y };
}

/**
 * Where the line from `from`, a board point in view, going the way `way`
 * points, leaves what shows of the board: as far as a drag along it could be
 * one the player sees the end of. `from` itself where `way` is no way at all.
 */
export function lineToViewEdge(view: BoardView, from: Point, way: Point): Point {
  const { origin, canvas } = view;
  /** How many `way`s fit from `p` to the view's edge on one axis. */
  const steps = (p: number, d: number, low: number, size: number): number =>
    d > 0 ? (low + size - 1 - p) / d : d < 0 ? (low - p) / d : Number.POSITIVE_INFINITY;
  const k = Math.max(
    0,
    Math.min(
      steps(from.x, way.x, origin.x, canvas.w),
      steps(from.y, way.y, origin.y, canvas.h),
    ),
  );
  if (!Number.isFinite(k)) return from;
  return { x: from.x + k * way.x, y: from.y + k * way.y };
}

/**
 * The board's point a press at `at` addresses, in whole pixels.
 *
 * A press may land in the padding around the canvas, and reaches the game as
 * a point off the board. On a side where the board goes on out of sight, that
 * point would be a place the player cannot see, so there it is held to the
 * canvas's edge.
 */
export function pressPoint(view: BoardView, at: Point): Point {
  const along = (p: number, origin: number, canvas: number, board: number) => {
    const low = origin > 0 ? 0 : Number.NEGATIVE_INFINITY;
    const high = origin + canvas < board ? canvas - 1 : Number.POSITIVE_INFINITY;
    return origin + clamp(Math.floor(p), low, high);
  };
  return {
    x: along(at.x, view.origin.x, view.canvas.w, view.board.w),
    y: along(at.y, view.origin.y, view.canvas.h, view.board.h),
  };
}

/**
 * The view after the board is drawn at size `board` in `space`, with what was
 * under `from` in `view` now under `to`.
 *
 * Takes the size the board came back at rather than the zoom asked for: a
 * tile is a whole number of pixels, so the two differ, and an anchor computed
 * from the zoom asked for would drift. `from` and `to` are points of the old
 * canvas and the new one; they differ when a pinch also moves.
 */
export function resizedAbout(
  view: BoardView,
  board: Size,
  space: Size,
  from: Point,
  to: Point = from,
): BoardView {
  const held = toBoard(view, from);
  return viewAt(board, space, {
    x: (held.x * board.w) / view.board.w - to.x,
    y: (held.y * board.h) / view.board.h - to.y,
  });
}

/** How the canvas, still drawn as its view, is shown while a gesture runs:
 * scaled about its top left, then moved. */
export interface Preview {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export const AT_REST: Preview = { scale: 1, x: 0, y: 0 };

/**
 * `preview` of `view` after a gesture scales it by `factor` about `at` and
 * moves it by `by`, both in pixels of the canvas's place at rest. Held to the
 * board's edges, as {@link viewAt} holds the view it settles into.
 */
export function gestured(
  view: BoardView,
  preview: Preview,
  factor: number,
  at: Point,
  by: Point = { x: 0, y: 0 },
): Preview {
  const scale = preview.scale * factor;
  const along = (
    p: number,
    a: number,
    d: number,
    origin: number,
    canvas: number,
    board: number,
  ) => {
    const moved = a - factor * (a - p) + d;
    const slack = canvas - scale * board;
    // Where the board's own edge lands, not the canvas's.
    const edge = moved - scale * origin;
    return scale * origin + (slack >= 0 ? slack / 2 : clamp(edge, slack, 0));
  };
  const { origin, canvas, board } = view;
  return {
    scale,
    x: along(preview.x, at.x, by.x, origin.x, canvas.w, board.w),
    y: along(preview.y, at.y, by.y, origin.y, canvas.h, board.h),
  };
}

/**
 * What is left of `now`, a gesture that went on while the board was redrawn
 * as `settled` showed it: how to show the canvas just drawn. `shift` is how
 * far the old canvas's top left is from the new one's.
 */
export function remaining(now: Preview, settled: Preview, shift: Point): Preview {
  const scale = now.scale / settled.scale;
  return {
    scale,
    x: now.x - scale * settled.x + (1 - scale) * shift.x,
    y: now.y - scale * settled.y + (1 - scale) * shift.y,
  };
}

/** Where `preview` shows the canvas's point `at`. */
export function previewed(preview: Preview, at: Point): Point {
  return { x: preview.scale * at.x + preview.x, y: preview.scale * at.y + preview.y };
}

/** What to show of `boxes`, parts of the board, in a canvas of size `canvas`:
 * all of them where they fit together, else the first. */
export function togetherOrFirst(boxes: readonly Rect[], canvas: Size): Rect | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const w = Math.max(...boxes.map((b) => b.x + b.w)) - x;
  const h = Math.max(...boxes.map((b) => b.y + b.h)) - y;
  return w <= canvas.w && h <= canvas.h ? { x, y, w, h } : boxes[0];
}

/** `box`, or where it does not fit in `canvas`, half the canvas about its
 * middle: where the keys act is a place, which the top left of a tile larger
 * than the canvas need not show (Untangle's is most of the board). */
export function middleOf(box: Rect, canvas: Size): Rect {
  const w = box.w <= canvas.w ? box.w : canvas.w / 2;
  const h = box.h <= canvas.h ? box.h : canvas.h / 2;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/**
 * The view after the smallest pan that shows `box`, a part of the board, with
 * `margin` around it. `view` itself when the box already shows, so that a
 * cursor moving about the middle of the view never moves the board. As
 * Leaflet's `panInside` does, and Chris Boyle's Android port for its cursor.
 *
 * The margin only says how far to pan once the box is out of view, and gives
 * way where the canvas has no room for it. A box larger than the canvas shows
 * from its top left.
 */
export function panToShow(view: BoardView, box: Rect, margin: number): BoardView {
  const along = (start: number, length: number, origin: number, canvas: number) => {
    if (start >= origin && start + length <= origin + canvas) return origin;
    if (length >= canvas) return start;
    const room = Math.min(margin, (canvas - length) / 2);
    return start < origin ? start - room : start + length + room - canvas;
  };
  const { origin, canvas } = view;
  const x = along(box.x, box.w, origin.x, canvas.w);
  const y = along(box.y, box.h, origin.y, canvas.h);
  return x === origin.x && y === origin.y ? view : viewAt(view.board, canvas, { x, y });
}
