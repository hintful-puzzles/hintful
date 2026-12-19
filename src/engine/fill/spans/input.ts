/**
 * The input of a board of spans (`play.spans`): a drag from an island toward
 * the next one in that direction draws one more line, or with the right
 * button lowers the line's limit, and a click marks the island done. The
 * keyboard cursor walks the islands, a number typed jumps to the nearest one
 * showing it, and G shows where a line could go.
 */

import { fromCoord } from "../../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { drag as dragAction, type PointerAction } from "../../input/hint-gesture.ts";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  digitOf,
  isCancelKey,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  liveDrag,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../../input/pointer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { DoneMove } from "../clues-done.ts";
import type { Edit } from "../edit.ts";
import type { FillPlay, FillUi } from "../play.ts";
import {
  crossedByDrawn,
  drawnOn,
  limitOn,
  limitSlot,
  lockedAt,
  type Span,
  type Spans,
  spanMost,
  spansOf,
} from "./spans.ts";
import { type SpanDrag, spansUi } from "./ui.ts";

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface SpansInput<D> {
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | DoneMove | UiUpdate | null;
  /** The board a release of the drag under way would leave. */
  previewed(board: FillBoard, ui: FillUi): FillBoard;
  /** The drags that make a hint step's lines and limits. */
  gesture(board: FillBoard, ds: D, move: Edit): PointerAction[];
}

/** How far in from the canvas's edge the grid lies (upstream bridges.c's
 * narrow border). */
export const spansBorder = (ts: number): number => Math.floor(ts / 8) + 1;

/** The keys that type an island's number past 9, `a` 10 to `f` 15. */
const numberKeyOf = (button: number): number | null => {
  const digit = digitOf(button);
  // `0` stands for 16, the most an island can show.
  if (digit !== null) return digit === 0 ? 16 : digit;
  const letter = String.fromCharCode(button).toLowerCase();
  return letter >= "a" && letter <= "f" ? letter.charCodeAt(0) - 87 : null;
};

export function spansInput<D extends Tiled>(
  module: FillModule,
  play: FillPlay,
  apply: (board: FillBoard, edit: Edit) => FillBoard,
): SpansInput<D> {
  const cx: SpansCx = { module, play, apply, kind: play.spans?.clue ?? "" };
  return {
    interpretMove: (b, ui, ds, p, raw) => interpretMove(cx, b, ui, ds, p, raw),
    previewed: (b, ui) => previewed(cx, b, ui),
    gesture: (b, ds, move) => gesture(cx, b, ds, move),
  };
}

/** What the input reads: the board's module, what `play` states of its
 * spans, how an edit applies, and the clue kind an island is. */
interface SpansCx {
  readonly module: FillModule;
  readonly play: FillPlay;
  readonly apply: (board: FillBoard, edit: Edit) => FillBoard;
  readonly kind: string;
}

/** A drag from island `from`, begun at pixel `at` with `button`. */
const spanDrag = (from: number, at: Point, button: number): SpanDrag =>
  beginDrag({ from, span: -1 }, at, button);

/** Where a drag a key began is anchored: a key is pressed at no pixel. */
const NO_PIXEL: Point = { x: -1, y: -1 };

const locked = (cx: SpansCx, b: FillBoard, span: Span): boolean =>
  lockedAt(cx.play, b, span.a) || lockedAt(cx.play, b, span.b);

/** The edit a release on `span` makes: one more line, or none where it is
 * at its limit, and with `right` the limit one step lower; `null` where it
 * does nothing. */
function release(cx: SpansCx, b: FillBoard, span: Span, right: boolean): Edit | null {
  const { module } = cx;
  if (locked(cx, b, span)) return null;
  const spans = spansOf(module, b);
  const most = spanMost(module, b);
  const drawn = drawnOn(b, span);
  const limit = limitOn(b, span, most);
  if (right) {
    const next = lowered(drawn, limit, most);
    return next === null ? null : { limit: span.edges.flatMap((e) => [e, next]) };
  }
  if (limit === 0 || crossedByDrawn(spans, b, span)) return null;
  const n = drawn >= limit ? 0 : drawn + 1;
  return { set: span.edges.flatMap((e) => [e, n === 0 ? 0 : n + 1]) };
}

/** The span from island `from` toward `(dx, dy)`, or `-1`. */
function toward(spans: Spans, from: number, dx: number, dy: number): number {
  const across = dy === 0;
  const ahead = (across ? dx : dy) > 0;
  return (
    spans.at[from].find((s) => {
      const span = spans.list[s];
      return span.across === across && (span.a === from) === ahead;
    }) ?? -1
  );
}

/** Aims `held` from its island toward `(dx, dy)`, at no line where a
 * release there would do nothing. */
function aim(cx: SpansCx, b: FillBoard, held: SpanDrag, dx: number, dy: number): void {
  const spans = spansOf(cx.module, b);
  const s = toward(spans, held.of.from, dx, dy);
  held.of.span =
    s >= 0 && release(cx, b, spans.list[s], held.secondary) !== null ? s : -1;
}

function finish(cx: SpansCx, b: FillBoard, ui: FillUi): Edit | UiUpdate {
  const slot = spansUi.of(ui);
  const held = liveDrag(slot.drag);
  slot.drag = null;
  if (held === null || held.of.span < 0) return UI_UPDATE;
  const span = spansOf(cx.module, b).list[held.of.span];
  return release(cx, b, span, held.secondary) ?? UI_UPDATE;
}

const done = (cx: SpansCx, b: FillBoard, c: number): DoneMove => ({
  type: "done",
  kind: cx.kind,
  k: spansOf(cx.module, b).clue[c],
});

const cursorCell = (b: FillBoard, ui: FillUi): number =>
  ui.cursor.y * b.w + ui.cursor.x;

/** Moves the cursor to the next island the way `(dx, dy)` points, looking
 * no further sideways than forward. */
function walk(cx: SpansCx, b: FillBoard, ui: FillUi, dx: number, dy: number): void {
  const { clue } = spansOf(cx.module, b);
  // Which side is tried first, so that going back after a sideways step
  // tends to come back.
  const order = dx + dy < 0 ? 1 : -1;
  const sx = (1 - Math.abs(dx)) * order;
  const sy = (1 - Math.abs(dy)) * order;
  for (let off = 0; off < b.w + b.h; off++)
    for (let far = Math.max(off, 1); far < b.w + b.h; far++)
      for (const side of [off, -off]) {
        const x = ui.cursor.x + far * dx + side * sx;
        const y = ui.cursor.y + far * dy + side * sy;
        if (x >= 0 && x < b.w && y >= 0 && y < b.h && clue[y * b.w + x] >= 0) {
          ui.cursor.x = x;
          ui.cursor.y = y;
          return;
        }
      }
}

/** Moves the cursor to the nearest other island showing `n`. */
function jump(cx: SpansCx, b: FillBoard, ui: FillUi, n: number): boolean {
  const { number } = spansOf(cx.module, b);
  const at = cursorCell(b, ui);
  const away = (c: number): number =>
    ((c % b.w) - ui.cursor.x) ** 2 + (Math.floor(c / b.w) - ui.cursor.y) ** 2;
  let best = -1;
  number.forEach((v, c) => {
    if (v === n && c !== at && (best < 0 || away(c) < away(best))) best = c;
  });
  if (best < 0) return false;
  ui.cursor.x = best % b.w;
  ui.cursor.y = Math.floor(best / b.w);
  return true;
}

/** An arrow key: with Shift or Control, or a line held, it draws or limits
 * the line that way from the cursor's island; else it walks the cursor. */
function arrowKey(
  cx: SpansCx,
  b: FillBoard,
  ui: FillUi,
  raw: number,
  delta: { readonly dx: number; readonly dy: number },
): Edit | UiUpdate {
  const slot = spansUi.of(ui);
  const held = liveDrag(slot.drag);
  const shift = (raw & MOD_SHFT) !== 0;
  const control = (raw & MOD_CTRL) !== 0;
  const at = cursorCell(b, ui);
  ui.cursor.visible = true;
  if (held || shift || control) {
    if (spansOf(cx.module, b).clue[at] < 0) return UI_UPDATE;
    const drag =
      held ?? spanDrag(at, NO_PIXEL, control ? CURSOR_SELECT : CURSOR_SELECT2);
    slot.drag = drag;
    aim(cx, b, drag, delta.dx, delta.dy);
    return finish(cx, b, ui);
  }
  walk(cx, b, ui, delta.dx, delta.dy);
  return UI_UPDATE;
}

/** Enter or Space: shows the cursor, holds its island, or marks it done. */
function selectKey(
  cx: SpansCx,
  b: FillBoard,
  ui: FillUi,
  button: number,
): DoneMove | UiUpdate | null {
  if (!ui.cursor.visible) {
    ui.cursor.visible = true;
    return UI_UPDATE;
  }
  const at = cursorCell(b, ui);
  if (spansOf(cx.module, b).clue[at] < 0) return null;
  // A second Enter, and Space, mark the island done.
  const slot = spansUi.of(ui);
  if (liveDrag(slot.drag) || button === CURSOR_SELECT2) {
    slot.drag = null;
    return done(cx, b, at);
  }
  slot.drag = spanDrag(at, NO_PIXEL, CURSOR_SELECT);
  return UI_UPDATE;
}

function key(
  cx: SpansCx,
  b: FillBoard,
  ui: FillUi,
  raw: number,
): Edit | DoneMove | UiUpdate | null {
  const button = stripModifiers(raw);
  const delta = cursorDelta(button);
  if (delta !== null) return arrowKey(cx, b, ui, raw, delta);
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
    return selectKey(cx, b, ui, button);
  const slot = spansUi.of(ui);
  if (isCancelKey(button) && liveDrag(slot.drag)) {
    slot.drag = null;
    return UI_UPDATE;
  }
  const n = numberKeyOf(button);
  if (n !== null) {
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
    return jump(cx, b, ui, n) ? UI_UPDATE : null;
  }
  if (button === "g".charCodeAt(0) || button === "G".charCodeAt(0)) {
    slot.possible = !slot.possible;
    return UI_UPDATE;
  }
  return null;
}

/** The pointer dragged to `p` on a drag under way: back on its island it
 * aims at nothing, else at the span the way it went furthest. */
function dragTo<D extends Tiled>(
  cx: SpansCx,
  b: FillBoard,
  ds: D,
  held: SpanDrag,
  p: Point,
): void {
  const ts = ds.tileSize;
  const border = spansBorder(ts);
  const fx = held.of.from % b.w;
  const fy = Math.floor(held.of.from / b.w);
  if (fromCoord(p.x, ts, border) === fx && fromCoord(p.y, ts, border) === fy) {
    held.of.span = -1;
    return;
  }
  held.dragged = true;
  const ox = p.x - (border + fx * ts + Math.floor(ts / 2));
  const oy = p.y - (border + fy * ts + Math.floor(ts / 2));
  if (Math.abs(ox) < Math.abs(oy)) aim(cx, b, held, 0, Math.sign(oy));
  else aim(cx, b, held, Math.sign(ox), 0);
}

function interpretMove<D extends Tiled>(
  cx: SpansCx,
  b: FillBoard,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
): Edit | DoneMove | UiUpdate | null {
  const ts = ds.tileSize;
  const border = spansBorder(ts);
  const x = fromCoord(p.x, ts, border);
  const y = fromCoord(p.y, ts, border);
  const inGrid = x >= 0 && x < b.w && y >= 0 && y < b.h;
  const button = stripModifiers(raw);

  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    if (!inGrid) return null;
    ui.cursor.visible = false;
    const c = y * b.w + x;
    spansUi.of(ui).drag =
      spansOf(cx.module, b).clue[c] < 0 ? null : spanDrag(c, p, button);
    return UI_UPDATE;
  }

  const slot = spansUi.of(ui);
  const held = liveDrag(slot.drag);
  if (button === LEFT_DRAG || button === RIGHT_DRAG) {
    if (held === null) return null;
    dragTo(cx, b, ds, held, p);
    return UI_UPDATE;
  }

  if (button === LEFT_RELEASE || button === RIGHT_RELEASE) {
    // A drag the engine ended, the board having changed under it, does
    // nothing, its click included.
    if (held === null) {
      slot.drag = null;
      return UI_UPDATE;
    }
    if (held.dragged) return finish(cx, b, ui);
    slot.drag = null;
    return y * b.w + x === held.of.from ? done(cx, b, held.of.from) : UI_UPDATE;
  }

  return key(cx, b, ui, raw);
}

function previewed(cx: SpansCx, b: FillBoard, ui: FillUi): FillBoard {
  const held = liveDrag(spansUi.of(ui).drag);
  if (held === null || held.of.span < 0) return b;
  const edit = release(cx, b, spansOf(cx.module, b).list[held.of.span], held.secondary);
  return edit === null ? b : cx.apply(b, edit);
}

function gesture<D extends Tiled>(
  cx: SpansCx,
  b: FillBoard,
  ds: D,
  move: Edit,
): PointerAction[] {
  const { module } = cx;
  const ts = ds.tileSize;
  const spans = spansOf(module, b);
  const middle = (c: number): Point => ({
    x: spansBorder(ts) + (c % b.w) * ts + Math.floor(ts / 2),
    y: spansBorder(ts) + Math.floor(c / b.w) * ts + Math.floor(ts / 2),
  });
  const out: PointerAction[] = [];
  let cur = b;
  const drags = (list: readonly number[], right: boolean): void => {
    const read = (of: FillBoard, e: number): number =>
      (right ? limitSlot.of(of)[e] : of.values[e]) ?? 0;
    for (let i = 0; i < list.length; i += 2) {
      const [e, want] = [list[i], list[i + 1]];
      const span = spans.list[spans.of[e]];
      // A button cycles, so it comes round to what the step wants.
      for (let n = spanMost(module, b) + 2; n > 0 && read(cur, e) !== want; n--) {
        const edit = release(cx, cur, span, right);
        if (edit === null) break;
        out.push(
          dragAction(middle(span.a), middle(span.b), {
            button: right ? "secondary" : "primary",
          }),
        );
        cur = cx.apply(cur, edit);
      }
    }
  };
  drags(move.limit ?? [], true);
  drags(move.set ?? [], false);
  return out;
}

/** The limit entry one step below what is there, for a span of `drawn` lines
 * limited to `limit` of at most `most`: no limit, then each limit down to one,
 * then none at all, then no limit again, so a player heading for "at most
 * one" or the cross never passes a mark claiming more than they mean. A limit
 * never goes below the lines drawn. `null` where there is nothing to lower. */
function lowered(drawn: number, limit: number, most: number): number | null {
  if (limit === 0) return 0;
  if (limit - 1 >= Math.max(drawn, 1)) return limit;
  if (drawn === 0) return 1;
  return limit < most ? 0 : null;
}
