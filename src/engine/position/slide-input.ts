/**
 * The input of a planning game whose lines slide: an arrow at a line's end,
 * pressed or under the cursor, and, where its squares slide their lines too, a
 * drag along a line and the arrow keys. Each makes the same move
 * (`line-slide.ts`), and none makes one the rules refuse.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point, Size } from "../contract/types.ts";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  type GridDrag,
  gridCursorMove,
  hideCursor,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  liveDrag,
  MOD_CTRL,
  MOD_SHFT,
  moveDrag,
  newCursor,
  RIGHT_BUTTON,
  showCursor,
  stripModifiers,
} from "../input/pointer.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  arrowPlaces,
  arrowSlide,
  compiledSlide,
  type LineSlide,
  lineAlong,
  type SlidingMove,
} from "./line-slide.ts";
import { arrowBorder } from "./render.ts";
import { gestureSlot } from "./slot.ts";

/** A line dragged by one of its squares, in pixels. */
export type LineDrag = GridDrag<{
  readonly square: Point;
  /** The line the drag took, or `null` until it has gone far enough to say. */
  line: number | null;
  /** Whether the drag has ended in the move about to be played. */
  released: boolean;
}>;

/** What the player has in hand on a board whose lines slide. */
export const SLIDE = gestureSlot<{
  /** What the plain arrow keys do on a square: slide and take the cursor with
   * its piece, slide and leave it, or, where `null`, move it. */
  lock: "tile" | "place" | null;
  /** The line dragged. */
  dragged: LineDrag | null;
}>("slide");

/** How far a drag goes, in pixels, before it takes a line. */
const DRAG_THRESHOLD = 5;

const onGrid = ({ x, y }: Point, { w, h }: Size): boolean =>
  x >= 0 && y >= 0 && x < w && y < h;

/** How far a drag has its line, in pixels along it. */
export const draggedBy = (
  { sx, sy, ex, ey }: LineDrag,
  line: number,
  { h }: Size,
): number => (line < h ? ex - sx : ey - sy);

/** The rules a board's lines slide by. */
interface SlidingRules<P extends Layers, M, B, D extends string> {
  rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
  spaceOf(s: PositionState<P, B>): GridSpace;
}

/** The slides the rules allow of a game whose lines `sliding` slides, which
 * its input makes and its drawing has arrows for. */
export function allowedSlides<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(sliding: SlidingMove, on: SlidingRules<P, M, B, D>) {
  type State = PositionState<P, B>;
  /** `m`, where the rules allow it. */
  const allowed = (s: State, m: LineSlide): LineSlide | null =>
    compiledSlide(sliding, on.rulesOf(s), on.spaceOf(s), s.position, m) && m;
  return {
    allowed,
    /** What the arrow at `at` does, the way it points: `null` where there is
     * no arrow, its line not sliding that way. */
    arrowAt(s: State, at: Point): LineSlide | null {
      const m = arrowSlide(at, s.board);
      return m && allowed(s, m);
    },
    /** Whether the line `slide` slides at all. */
    slides: (s: State, slide: number): boolean =>
      on
        .spaceOf(s)
        .lineCells[slide].some((_, by) => allowed(s, { slide, by }) !== null),
  };
}

/** The input of a game whose lines `sliding` slides. */
export function slideInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(sliding: SlidingMove, on: SlidingRules<P, M, B, D>) {
  type State = PositionState<P, B>;
  const squares = sliding.squares === true;
  const { allowed, arrowAt } = allowedSlides(sliding, on);
  const cx: Slider<P, B> = { squares, spaceOf: on.spaceOf, allowed, arrowAt };

  return {
    /** The cursor starts on the first square, or the first arrow. */
    newUi: (s: State): PositionUi => {
      const first = squares
        ? undefined
        : arrowPlaces(s.board).find((p) => arrowAt(s, p));
      return SLIDE.start(
        { cursor: newCursor(first?.x ?? 0, first?.y ?? 0), settled: false },
        { lock: null, dragged: null },
      );
    },

    /** A line let go of is already where its move takes it. Any other change
     * of the board ends the drag. */
    changedState(ui: PositionUi): void {
      ui.settled = SLIDE.of(ui).dragged?.of.released === true;
      SLIDE.of(ui).dragged = null;
    },

    interpretMove(
      s: State,
      ui: PositionUi,
      { tileSize }: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): LineSlide | UiUpdate | null {
      const button = stripModifiers(rawButton);
      // `newUi` gives one: absent, the `Ui` is another game's.
      const { cursor } = ui;
      if (cursor === undefined) throw new Error("position: a slide with no cursor");
      const held: Held<P, B> = { s, ui, cursor };

      if (
        isMouseDown(button) ||
        (liveDrag(SLIDE.of(ui).dragged) &&
          (isMouseDrag(button) || isMouseRelease(button)))
      )
        return pointerMove(cx, held, { p, button, tileSize });

      const delta = cursorDelta(button);
      if (delta !== null) return arrowMove(cx, held, delta, rawButton);

      if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
        return selectMove(cx, held, button === CURSOR_SELECT2);
      return null;
    },
  };
}

/** What a sliding input reads: whether squares slide their lines, the
 * board's space, and the slides the rules allow. */
interface Slider<P extends Layers, B> {
  readonly squares: boolean;
  readonly spaceOf: (s: PositionState<P, B>) => GridSpace;
  readonly allowed: (s: PositionState<P, B>, m: LineSlide) => LineSlide | null;
  readonly arrowAt: (s: PositionState<P, B>, at: Point) => LineSlide | null;
}

/** What an input changes: the board it is on, and the `Ui` and its cursor. */
interface Held<P extends Layers, B> {
  readonly s: PositionState<P, B>;
  readonly ui: PositionUi;
  readonly cursor: NonNullable<PositionUi["cursor"]>;
}

/** Presses the arrow at `at`, or its opposite where it is `back`. */
function press<P extends Layers, B>(
  { allowed, arrowAt }: Slider<P, B>,
  s: PositionState<P, B>,
  at: Point,
  back: boolean,
): LineSlide | null {
  const m = arrowAt(s, at);
  return m !== null && back ? allowed(s, { ...m, by: -m.by }) : m;
}

/** Where a step of the cursor from `at` goes, which may be `at`. From an
 * arrow, a step along its side goes to the next arrow round the grid, and one
 * onto the grid goes to the square there. Where the cursor walks no squares,
 * one onto the grid from the first or last line turns the corner beside it. */
function step<P extends Layers, B>(
  { squares, arrowAt }: Slider<P, B>,
  s: PositionState<P, B>,
  at: Point,
  { dx, dy }: { readonly dx: number; readonly dy: number },
): Point {
  const { board } = s;
  const to = { x: at.x + dx, y: at.y + dy };
  if (squares && onGrid(to, board)) return to;
  if (onGrid(at, board)) return arrowAt(s, to) === null ? at : to;

  const places = arrowPlaces(board);
  const n = places.length;
  const i = places.findIndex((p) => p.x === at.x && p.y === at.y);
  const beside = (way: number): Point => places[(i + way + n) % n];
  const wayTo = (way: number): boolean => {
    const next = beside(way);
    const straight = next.x === to.x && next.y === to.y;
    // Round a corner, the next place is off `at` both ways.
    const corner = next.x !== at.x && next.y !== at.y;
    const turns = corner && (onGrid(to, board) || isCorner(to, board));
    return straight || turns;
  };
  const way = [1, -1].find(wayTo);
  if (way === undefined) return at;
  for (let k = 1; k < n; k++) {
    const next = places[(i + way * k + n * k) % n];
    if (arrowAt(s, next) !== null) return next;
  }
  return at;
}

/** The slide a drag lets go of: the nearest whole number of squares, the
 * shorter way round its line. */
function dropped<P extends Layers, B>(
  { spaceOf, allowed }: Slider<P, B>,
  s: PositionState<P, B>,
  drag: LineDrag,
  at: Point,
  tileSize: number,
): LineSlide | null {
  const { line } = drag.of;
  if (line === null) return null;
  const { length } = spaceOf(s).lineCells[line];
  const pixels = line < s.board.h ? at.x - drag.sx : at.y - drag.sy;
  const turned = Math.round(pixels / tileSize) % length;
  const ahead = (turned + length) % length;
  return allowed(s, { slide: line, by: 2 * ahead > length ? ahead - length : ahead });
}

/** A pointer's button at a pixel, on a drawing of tiles `tileSize` wide. */
interface Pressed {
  readonly p: Point;
  readonly button: number;
  readonly tileSize: number;
}

/** A press of the pointer, or a drag or release of a square held. */
function pointerMove<P extends Layers, B>(
  cx: Slider<P, B>,
  { s, ui, cursor }: Held<P, B>,
  { p, button, tileSize }: Pressed,
): LineSlide | UiUpdate | null {
  const { board } = s;
  const dragged = liveDrag(SLIDE.of(ui).dragged);
  const pointer = { x: Math.round(p.x), y: Math.round(p.y) };
  if (isMouseDown(button)) {
    const inset = arrowBorder(tileSize);
    const at = {
      x: fromCoord(p.x, tileSize, inset),
      y: fromCoord(p.y, tileSize, inset),
    };
    const changed = hideCursor(cursor) || dragged !== null;
    // A finger held still becomes the right button, so either drags.
    SLIDE.of(ui).dragged =
      cx.squares && onGrid(at, board)
        ? beginDrag({ square: at, line: null, released: false }, pointer, button)
        : null;
    if (SLIDE.of(ui).dragged !== null) return UI_UPDATE;
    return press(cx, s, at, button === RIGHT_BUTTON) ?? (changed ? UI_UPDATE : null);
  }
  if (dragged !== null && isMouseDrag(button)) {
    const dx = Math.abs(pointer.x - dragged.sx);
    const dy = Math.abs(pointer.y - dragged.sy);
    dragged.of.line ??=
      Math.max(dx, dy) <= DRAG_THRESHOLD
        ? null
        : lineAlong(dragged.of.square, dx > dy ? 1 : 0, board);
    moveDrag(dragged, pointer.x, pointer.y);
    return UI_UPDATE;
  }
  if (dragged === null) return null;
  const made = dropped(cx, s, dragged, pointer, tileSize);
  if (made === null) SLIDE.of(ui).dragged = null;
  else dragged.of.released = true;
  return made ?? UI_UPDATE;
}

/** An arrow: the cursor moved, or with a line held (a modifier, or the lock)
 * that line slid by a square. */
function arrowMove<P extends Layers, B>(
  cx: Slider<P, B>,
  { s, ui, cursor }: Held<P, B>,
  delta: { readonly dx: number; readonly dy: number },
  rawButton: number,
): LineSlide | UiUpdate | null {
  const { board } = s;
  const { dx, dy } = delta;
  const button = stripModifiers(rawButton);
  const carries = (rawButton & MOD_CTRL) !== 0;
  const stays = (rawButton & MOD_SHFT) !== 0;
  const { lock } = SLIDE.of(ui);
  if (!cx.squares || !(carries || stays || lock !== null)) {
    const to = step(cx, s, cursor, delta);
    const moved = to.x !== cursor.x || to.y !== cursor.y;
    cursor.x = to.x;
    cursor.y = to.y;
    return showCursor(cursor) || moved ? UI_UPDATE : null;
  }
  // The arrow slides a line, so a hidden cursor is shown first: the player
  // cannot see which.
  if (showCursor(cursor)) return UI_UPDATE;
  if (!onGrid(cursor, board)) return null;
  const line = lineAlong(cursor, dx, board);
  const made = cx.allowed(s, { slide: line, by: dx + dy });
  if (made !== null && (carries || (!stays && lock === "tile"))) {
    const { x, y } = cursor;
    const to = gridCursorMove(button, x, y, board.w, board.h, true);
    cursor.x = to?.x ?? x;
    cursor.y = to?.y ?? y;
  }
  return made;
}

/** A select key: off the grid it presses an arrow; on it, the first locks
 * the tile, the second the place, and either again lets go. */
function selectMove<P extends Layers, B>(
  cx: Slider<P, B>,
  { s, ui, cursor }: Held<P, B>,
  second: boolean,
): UiUpdate | LineSlide | null {
  if (showCursor(cursor)) return UI_UPDATE;
  if (!onGrid(cursor, s.board)) return press(cx, s, cursor, second);
  if (!cx.squares) return null;
  const lock = second ? "place" : "tile";
  SLIDE.of(ui).lock = SLIDE.of(ui).lock === lock ? null : lock;
  return UI_UPDATE;
}

/** Whether `at` is diagonally off a corner of the grid. */
const isCorner = ({ x, y }: Point, { w, h }: Size): boolean =>
  (x === -1 || x === w) && (y === -1 || y === h);
