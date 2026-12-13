/**
 * The input of a board of spans (`play.spans`): a drag from an island toward
 * the next one in that direction draws one more line, or with the right
 * button lowers the line's limit, and a click marks the island done. The
 * keyboard cursor walks the islands, a number typed jumps to the nearest one
 * showing it, and G shows where a line could go.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { drag as dragAction, type PointerAction } from "../input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  digitOf,
  isCancelKey,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../input/pointer.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { DoneMove } from "./done.ts";
import type { Edit } from "./edit.ts";
import { type FillPlay, type FillUi, SpanDrag } from "./play.ts";
import {
  crossedByDrawn,
  drawnOn,
  limitOn,
  lockedAt,
  type Span,
  type Spans,
  spanMost,
  spansOf,
} from "./spans.ts";

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface SpansInput<C, D> {
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | DoneMove | UiUpdate | null;
  /** The board a release of the drag under way would leave. */
  previewed(board: FillBoard<C>, ui: FillUi): FillBoard<C>;
  /** The drags that make a hint step's lines and limits. */
  gesture(board: FillBoard<C>, ds: D, move: Edit): PointerAction[];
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

export function spansInput<C, D extends Tiled>(
  module: FillModule<C>,
  play: FillPlay,
  apply: (board: FillBoard<C>, edit: Edit) => FillBoard<C>,
): SpansInput<C, D> {
  const kind = play.spans?.clue ?? "";

  const locked = (b: FillBoard<C>, span: Span): boolean =>
    lockedAt(play, b, span.a) || lockedAt(play, b, span.b);

  /** The edit a release on `span` makes: one more line, or none where it is
   * at its limit, and with `right` the limit one step lower; `null` where it
   * does nothing. */
  function release(b: FillBoard<C>, span: Span, right: boolean): Edit | null {
    if (locked(b, span)) return null;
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
  function aim(b: FillBoard<C>, held: SpanDrag, dx: number, dy: number): void {
    const spans = spansOf(module, b);
    const s = toward(spans, held.from, dx, dy);
    held.span = s >= 0 && release(b, spans.list[s], held.right) !== null ? s : -1;
  }

  function finish(b: FillBoard<C>, ui: FillUi): Edit | UiUpdate {
    const held = ui.spanDrag;
    ui.spanDrag = null;
    if (!held || held.span < 0) return UI_UPDATE;
    return release(b, spansOf(module, b).list[held.span], held.right) ?? UI_UPDATE;
  }

  const done = (b: FillBoard<C>, c: number): DoneMove => ({
    type: "done",
    kind,
    k: spansOf(module, b).clue[c],
  });

  const cursorCell = (b: FillBoard<C>, ui: FillUi): number =>
    ui.cursor.y * b.w + ui.cursor.x;

  /** Moves the cursor to the next island the way `(dx, dy)` points, looking
   * no further sideways than forward. */
  function walk(b: FillBoard<C>, ui: FillUi, dx: number, dy: number): void {
    const { clue } = spansOf(module, b);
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
  function jump(b: FillBoard<C>, ui: FillUi, n: number): boolean {
    const { number } = spansOf(module, b);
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

  function key(
    b: FillBoard<C>,
    ui: FillUi,
    raw: number,
  ): Edit | DoneMove | UiUpdate | null {
    const button = stripModifiers(raw);
    const spans = spansOf(module, b);
    const held = ui.spanDrag;
    const delta = cursorDelta(button);
    if (delta !== null) {
      const shift = (raw & MOD_SHFT) !== 0;
      const control = (raw & MOD_CTRL) !== 0;
      const at = cursorCell(b, ui);
      ui.cursor.visible = true;
      if (held || shift || control) {
        if (spans.clue[at] < 0) return UI_UPDATE;
        const drag = held ?? new SpanDrag(at, !control);
        ui.spanDrag = drag;
        aim(b, drag, delta.dx, delta.dy);
        return finish(b, ui);
      }
      walk(b, ui, delta.dx, delta.dy);
      return UI_UPDATE;
    }
    if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
      if (!ui.cursor.visible) {
        ui.cursor.visible = true;
        return UI_UPDATE;
      }
      const at = cursorCell(b, ui);
      if (spans.clue[at] < 0) return null;
      // A second Enter, and Space, mark the island done.
      if (held || button === CURSOR_SELECT2) {
        ui.spanDrag = null;
        return done(b, at);
      }
      ui.spanDrag = new SpanDrag(at, false);
      return UI_UPDATE;
    }
    if (isCancelKey(button) && held) {
      ui.spanDrag = null;
      return UI_UPDATE;
    }
    const n = numberKeyOf(button);
    if (n !== null) {
      if (!ui.cursor.visible) {
        ui.cursor.visible = true;
        return UI_UPDATE;
      }
      return jump(b, ui, n) ? UI_UPDATE : null;
    }
    if (button === "g".charCodeAt(0) || button === "G".charCodeAt(0)) {
      ui.possible = ui.possible !== true;
      return UI_UPDATE;
    }
    return null;
  }

  return {
    interpretMove(b, ui, ds, p, raw) {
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
        ui.spanDrag =
          spansOf(module, b).clue[c] < 0
            ? null
            : new SpanDrag(c, button === RIGHT_BUTTON);
        return UI_UPDATE;
      }

      const held = ui.spanDrag;
      if (button === LEFT_DRAG || button === RIGHT_DRAG) {
        if (!held?.live) return null;
        const fx = held.from % b.w;
        const fy = Math.floor(held.from / b.w);
        if (x === fx && y === fy) held.span = -1;
        else {
          held.moved = true;
          const ox = p.x - (border + fx * ts + Math.floor(ts / 2));
          const oy = p.y - (border + fy * ts + Math.floor(ts / 2));
          if (Math.abs(ox) < Math.abs(oy)) aim(b, held, 0, Math.sign(oy));
          else aim(b, held, Math.sign(ox), 0);
        }
        return UI_UPDATE;
      }

      if (button === LEFT_RELEASE || button === RIGHT_RELEASE) {
        // A drag the engine ended, the board having changed under it, does
        // nothing, its click included.
        if (!held?.live) {
          ui.spanDrag = null;
          return UI_UPDATE;
        }
        if (held.moved) return finish(b, ui);
        ui.spanDrag = null;
        return y * b.w + x === held.from ? done(b, held.from) : UI_UPDATE;
      }

      return key(b, ui, raw);
    },

    previewed(b, ui) {
      const held = ui.spanDrag;
      if (!held?.live || held.span < 0) return b;
      const edit = release(b, spansOf(module, b).list[held.span], held.right);
      return edit === null ? b : apply(b, edit);
    },

    gesture(b, ds, move) {
      const ts = ds.tileSize;
      const spans = spansOf(module, b);
      const middle = (c: number): Point => ({
        x: spansBorder(ts) + (c % b.w) * ts + Math.floor(ts / 2),
        y: spansBorder(ts) + Math.floor(c / b.w) * ts + Math.floor(ts / 2),
      });
      const out: PointerAction[] = [];
      let cur = b;
      const drags = (list: readonly number[], right: boolean): void => {
        const read = (of: FillBoard<C>, e: number): number =>
          (right ? of.limits?.[e] : of.values[e]) ?? 0;
        for (let i = 0; i < list.length; i += 2) {
          const [e, want] = [list[i], list[i + 1]];
          const span = spans.list[spans.of[e]];
          // A button cycles, so it comes round to what the step wants.
          for (let n = spanMost(module, b) + 2; n > 0 && read(cur, e) !== want; n--) {
            const edit = release(cur, span, right);
            if (edit === null) break;
            out.push(
              dragAction(middle(span.a), middle(span.b), {
                button: right ? "secondary" : "primary",
              }),
            );
            cur = apply(cur, edit);
          }
        }
      };
      drags(move.limit ?? [], true);
      drags(move.set ?? [], false);
      return out;
    },
  };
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
