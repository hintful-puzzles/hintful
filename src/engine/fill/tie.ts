/**
 * The note a player makes across a side two squares share (`play.tie`,
 * upstream Slant's same-slant mark): in notes mode, a press marks the side of
 * its square nearest it, a drag marks every side it passes that held what the
 * first held, and Enter pins a square and then marks the side it shares with
 * the next. A tie asserts something of the answer and places nothing, so the
 * ladder never reads it and Check & Save judges it (`tieHolds`).
 */

import { type EdgeLayout, edgeAt, squareEdges } from "../board/square-edges.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  hideCursor,
  isCancelKey,
  isEraseKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  PENCIL_MODE_BUTTON,
  showCursor,
  stripModifiers,
} from "../input/pointer.ts";
import { beginSweep, dragMarkVerbs, endSweep, sweepTo } from "../input/target-verb.ts";
import { type FillBoard, type FillModule, spaceOf } from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";

/** What the ties' input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface TieInput<C, D> {
  /** What `raw` does in the ties' own right, `"pass"` where the board's
   * verbs take it. */
  interpret(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
  /** A point a press marks edge `e` from, inside one of its squares. */
  pointAt(board: FillBoard<C>, ds: D, e: number): Point;
}

const toggle = <C>(b: FillBoard<C>, e: number): Edit => ({
  tie: [e, b.tie?.[e] === 1 ? 0 : 1],
});

/** Enter or Space: pin the cursor's square, or tie it to the pinned one, over
 * the side `between` names. */
function pinned<C>(
  b: FillBoard<C>,
  ui: FillUi,
  between: (b: FillBoard<C>, a: number, z: number) => number,
): Edit | UiUpdate {
  if (showCursor(ui.cursor)) return UI_UPDATE;
  const at = ui.cursor.y * b.w + ui.cursor.x;
  const pin = ui.pin ?? null;
  const beside =
    pin !== null &&
    Math.abs((pin % b.w) - ui.cursor.x) +
      Math.abs(Math.floor(pin / b.w) - ui.cursor.y) ===
      1;
  if (beside) {
    ui.pin = null;
    return toggle(b, between(b, Math.min(pin, at), Math.max(pin, at)));
  }
  ui.pin = pin === at ? null : at;
  return UI_UPDATE;
}

/** The ties' input on a board drawn `origin(tileSize, board)` pixels in. */
export function tieInput<C, D extends Tiled>(
  module: FillModule<C>,
  origin: (tileSize: number, board: FillBoard<C>) => number,
): TieInput<C, D> {
  const layout = (b: FillBoard<C>, ds: D): EdgeLayout => ({
    tile: ds.tileSize,
    border: origin(ds.tileSize, b),
  });
  /** The space's edge between squares `a` and `z`, which share a side. */
  const between = (b: FillBoard<C>, a: number, z: number): number =>
    spaceOf(module, b).edgeOf(a, z);
  const squaresOf = (b: FillBoard<C>, e: number): [number, number] => {
    const { edgeEnds } = spaceOf(module, b);
    return [edgeEnds[2 * e], edgeEnds[2 * e + 1]];
  };
  /** The side of its square a press at `p` lies nearest, with no still
   * middle: a square's two diagonals cut it into a triangle a side. */
  const aimed = (b: FillBoard<C>, ds: D, p: Point): number | null => {
    const g = squareEdges(b.w, b.h);
    const e = edgeAt(g, layout(b, ds), p, 0);
    return e === null ? null : between(b, g.a[e], g.b[e]);
  };
  const center = (b: FillBoard<C>, ds: D, c: number): Point => {
    const o = origin(ds.tileSize, b);
    return {
      x: o + ((c % b.w) + 0.5) * ds.tileSize,
      y: o + (Math.floor(c / b.w) + 0.5) * ds.tileSize,
    };
  };
  /** The middle of edge `e`'s side, halfway between its squares'. */
  const middle = (b: FillBoard<C>, ds: D, e: number): Point => {
    const [a, z] = squaresOf(b, e);
    const p = center(b, ds, a);
    const q = center(b, ds, z);
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  const verbs = dragMarkVerbs<FillBoard<C>, FillUi, D, number, Edit>({
    noun: "side",
    button: "either",
    target: aimed,
    apply: toggle,
    pointAt: middle,
    sweep: {
      holds: (b, e) => b.tie?.[e] ?? 0,
      within: (ds) => ds.tileSize * 0.3,
    },
  });

  return {
    pointAt: (b, ds, e) => {
      // Well toward the side, from inside its first square.
      const from = center(b, ds, squaresOf(b, e)[0]);
      const to = middle(b, ds, e);
      return {
        x: Math.round(from.x + (to.x - from.x) * 0.75),
        y: Math.round(from.y + (to.y - from.y) * 0.75),
      };
    },
    interpret(b, ui, ds, p, raw) {
      const button = stripModifiers(raw);
      if (button === PENCIL_MODE_BUTTON) {
        ui.pencilMode = ui.pencilMode !== true;
        ui.pin = null;
        return UI_UPDATE;
      }
      if (ui.pencilMode !== true) return "pass";
      if (isMouseDown(button)) {
        const e = aimed(b, ds, p);
        if (e === null) return null;
        hideCursor(ui.cursor);
        beginSweep(verbs, b, ui, e, { button, at: p, applied: true });
        return toggle(b, e);
      }
      if (isMouseDrag(button)) return sweepTo(verbs, b, ui, ds, p) ?? UI_UPDATE;
      if (isMouseRelease(button)) {
        endSweep(ui);
        return null;
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
        return pinned(b, ui, between);
      // Escape lets the pin go; an erase key empties the square as ever.
      if (isCancelKey(button) && !isEraseKey(button) && (ui.pin ?? null) !== null) {
        ui.pin = null;
        return UI_UPDATE;
      }
      return "pass";
    },
  };
}
