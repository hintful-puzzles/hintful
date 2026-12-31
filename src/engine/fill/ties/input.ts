/**
 * The note a player makes across a side two squares share (`play.tie`,
 * upstream Slant's same-slant mark): in notes mode, a press marks the side of
 * its square nearest it, a drag marks every side it passes that held what the
 * first held, and Enter pins a square and then marks the side it shares with
 * the next. A tie asserts something of the answer and places nothing, so the
 * ladder never reads it and Check & Save judges it (`tieHolds`).
 */

import { type EdgeLayout, edgeAt, squareEdges } from "../../board/square-edges.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, key } from "../../input/hint-gesture.ts";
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
} from "../../input/pointer.ts";
import {
  beginSweep,
  dragMarkVerbs,
  endSweep,
  sweepTo,
} from "../../input/target-verb.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import type { ButtonInput, ButtonsOn, Tiled } from "../button-extra.ts";
import type { Edit } from "../edit.ts";
import { type FillUi, notesModeOf } from "../play.ts";
import { tieSlot } from "./state.ts";

const toggle = (b: FillBoard, e: number): Edit => ({
  tie: [e, tieSlot.of(b)[e] === 1 ? 0 : 1],
});

/** Enter or Space: pin the cursor's square, or tie it to the pinned one, over
 * the side `between` names. */
function pinned(
  b: FillBoard,
  ui: FillUi,
  between: (b: FillBoard, a: number, z: number) => number,
): Edit | UiUpdate {
  if (showCursor(ui.cursor)) return UI_UPDATE;
  const at = ui.cursor.y * b.w + ui.cursor.x;
  const notes = notesModeOf(ui);
  const { pin } = notes;
  const beside =
    pin !== null &&
    Math.abs((pin % b.w) - ui.cursor.x) +
      Math.abs(Math.floor(pin / b.w) - ui.cursor.y) ===
      1;
  if (beside) {
    notes.pin = null;
    return toggle(b, between(b, Math.min(pin, at), Math.max(pin, at)));
  }
  notes.pin = pin === at ? null : at;
  return UI_UPDATE;
}

/** The sides of the squares of a board of `module`'s, by where they lie. */
function sidesOf<D extends Tiled>({ module, origin }: ButtonsOn<D>) {
  const layout = (b: FillBoard, ds: D): EdgeLayout => ({
    tile: ds.tileSize,
    border: origin(ds.tileSize, b),
  });
  /** The space's edge between squares `a` and `z`, which share a side. */
  const between = (b: FillBoard, a: number, z: number): number =>
    spaceOf(module, b).edgeOf(a, z);
  const squaresOf = (b: FillBoard, e: number): [number, number] => {
    const { edgeEnds } = spaceOf(module, b);
    return [edgeEnds[2 * e], edgeEnds[2 * e + 1]];
  };
  /** The side of its square a press at `p` lies nearest, with no still
   * middle: a square's two diagonals cut it into a triangle a side. */
  const aimed = (b: FillBoard, ds: D, p: Point): number | null => {
    const g = squareEdges(b.w, b.h);
    const e = edgeAt(g, layout(b, ds), p, 0);
    return e === null ? null : between(b, g.a[e], g.b[e]);
  };
  const center = (b: FillBoard, ds: D, c: number): Point => {
    const o = origin(ds.tileSize, b);
    return {
      x: o + ((c % b.w) + 0.5) * ds.tileSize,
      y: o + (Math.floor(c / b.w) + 0.5) * ds.tileSize,
    };
  };
  /** The middle of edge `e`'s side, halfway between its squares'. */
  const middle = (b: FillBoard, ds: D, e: number): Point => {
    const [a, z] = squaresOf(b, e);
    const p = center(b, ds, a);
    const q = center(b, ds, z);
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  /** A point a press marks edge `e` from: well toward the side, from inside
   * its first square. */
  const pointAt = (b: FillBoard, ds: D, e: number): Point => {
    const from = center(b, ds, squaresOf(b, e)[0]);
    const to = middle(b, ds, e);
    return {
      x: Math.round(from.x + (to.x - from.x) * 0.75),
      y: Math.round(from.y + (to.y - from.y) * 0.75),
    };
  };
  return { between, aimed, middle, pointAt };
}

/** A drag's marking of every side it passes that held what the first held. */
function tieVerbs<D extends Tiled>(
  aimed: (b: FillBoard, ds: D, p: Point) => number | null,
  middle: (b: FillBoard, ds: D, e: number) => Point,
) {
  return dragMarkVerbs<FillBoard, FillUi, D, number, Edit>({
    noun: "side",
    button: "either",
    target: aimed,
    apply: toggle,
    pointAt: middle,
    sweep: {
      holds: (b, e) => tieSlot.of(b)[e],
      within: (ds) => ds.tileSize * 0.3,
    },
  });
}

export function tieInput<D extends Tiled>(on: ButtonsOn<D>): ButtonInput<D> {
  const { between, aimed, middle, pointAt } = sidesOf(on);
  const verbs = tieVerbs(aimed, middle);

  return {
    // A side is tied by a press on it in notes mode.
    gesture(b, ui, ds, { tie = [] }) {
      if (tie.length === 0) return null;
      const made = tie.flatMap((e, i) =>
        i % 2 === 0 ? [click(pointAt(b, ds, e))] : [],
      );
      return ui.notes?.on
        ? made
        : [key(PENCIL_MODE_BUTTON), ...made, key(PENCIL_MODE_BUTTON)];
    },
    interpret(b, ui, ds, p, raw) {
      const button = stripModifiers(raw);
      const notes = notesModeOf(ui);
      if (button === PENCIL_MODE_BUTTON) {
        notes.on = !notes.on;
        notes.pin = null;
        return UI_UPDATE;
      }
      if (!notes.on) return "pass";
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
      if (isCancelKey(button) && !isEraseKey(button) && notes.pin !== null) {
        notes.pin = null;
        return UI_UPDATE;
      }
      return "pass";
    },
  };
}
