/**
 * The drag that aims a square's arrow at a clue at a center (`play.links`
 * on an answer on the edges, `aimedKind`): from the clue to a square, it
 * points the square at the clue, and where the description says the arrows
 * are `mirrored`, the square opposite about the clue too; from a square's
 * arrow, it moves the arrow, or, released where no arrow may stand, off the
 * board among them, takes it away. A square's old partner loses its arrow
 * with it. A press on a clue, or on an arrow away from a line, resolves on
 * its release: one that never left its point is the click, the verb's at
 * the edge it names. Any other press is the edges' sweep. Upstream Galaxies'
 * drag, moved here from Galaxies' own input.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { drag, type PointerAction } from "../input/hint-gesture.ts";
import {
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import { buttonVerb, pressTarget, type TargetVerbs } from "../input/target-verb.ts";
import { type GridSpace, opp } from "../solve/describe-runtime.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  listOf,
  spaceOf,
} from "./board.ts";
import { elementAtPoint } from "./edge-target.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";

/** An aim drag under way. */
export interface AimDrag {
  /** The pixel pressed, which a click acts at. */
  readonly press: Point;
  /** The button pressed, whose verb a click applies. */
  readonly button: number;
  /** The clue the arrow names, by its index in its kind's list. */
  readonly q: number;
  /** The square whose arrow the press lifted, `-1` where it was on the
   * clue. */
  readonly from: number;
  /** The square the pointer is on, `-1` off the board. */
  to: number;
  /** Whether the pointer left the press, so its release is no click. */
  dragged: boolean;
}

/** How far a press may travel and still be a click, in pixels: a finger's
 * wobble on a tap stays one. */
const SLOP_PX = 5;

/** How near a clue a press takes it, in tiles each way: half a square, so a
 * clue in a square's middle is pressed anywhere in it. */
const CLUE_REACH = 0.5;

/** How near a line a press on an arrow drags the edges and not the arrow,
 * in tiles: the strip a player aims at to mean the line. */
const LINE_REACH = 0.2;

/** The input of a board whose arrows aim at clues at centers. */
export interface AimInput<C, D> {
  /** What the button does: an edit, `UI_UPDATE`, `null`, or `"pass"` where
   * it is not the drag's, which the verbs then take. */
  interpret(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
  /** The edit releasing the drag where it is now would make, `null` where
   * it would make none. */
  pending(b: FillBoard<C>, ui: FillUi): Edit | null;
  /** The hint's gesture for a step that sets `marks` (square, clue, ...): a
   * drag from the clue to each square, but one whose mirror an earlier drag
   * of the step set. */
  gesture(b: FillBoard<C>, ds: D, marks: readonly number[]): PointerAction[];
}

/**
 * The aim drag of the clue kind `kind`, on a board drawn `origin(tileSize,
 * board)` pixels in from the canvas's top and left, its clicks the verbs'.
 */
export function aimInput<C extends Clues<C>, D extends { readonly tileSize: number }>(
  module: FillModule<C>,
  kind: string,
  mirrored: boolean,
  verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>,
  origin: (tileSize: number, board: FillBoard<C>) => number,
): AimInput<C, D> {
  const centersOf = (b: FillBoard<C>): Int32Array =>
    listOf(b.dealt, kind as keyof C).at;

  /** Where pixel `p` is, in tiles from the board's top left. */
  const inTiles = (b: FillBoard<C>, ds: D, p: Point): [number, number] => {
    const o = origin(ds.tileSize, b);
    return [(p.x - o) / ds.tileSize, (p.y - o) / ds.tileSize];
  };

  /** Center `p` on the half grid, in tiles from the board's top left. */
  const centerAt = (sp: GridSpace, p: number): [number, number] => {
    const across = 2 * sp.w - 1;
    return [((p % across) + 1) / 2, (Math.floor(p / across) + 1) / 2];
  };

  /** The square under pixel `p`, `-1` off the board. */
  function squareAt(b: FillBoard<C>, ds: D, p: Point): number {
    const [fx, fy] = inTiles(b, ds, p);
    const [x, y] = [Math.floor(fx), Math.floor(fy)];
    return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x;
  }

  /** The clue nearest pixel `p` within {@link CLUE_REACH}, `-1` where none
   * is. */
  function clueUnder(b: FillBoard<C>, ds: D, p: Point): number {
    const sp = spaceOf(module, b);
    const [fx, fy] = inTiles(b, ds, p);
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    centersOf(b).forEach((at, q) => {
      const [cx, cy] = centerAt(sp, at);
      const d = Math.max(Math.abs(fx - cx), Math.abs(fy - cy));
      if (d < CLUE_REACH && d < bestD) {
        best = q;
        bestD = d;
      }
    });
    return best;
  }

  /** Whether pixel `p` is on a line an edge's value may change on. */
  function onLine(b: FillBoard<C>, ds: D, ui: FillUi, p: Point): boolean {
    const t = verbs.geometry.pointerTarget(b, ds, p, ui);
    if (t === null) return false;
    const e = elementAtPoint(spaceOf(module, b), t);
    if (e < 0 || b.fixed[e]) return false;
    const [fx, fy] = inTiles(b, ds, p);
    // An even half-grid x is a line between two squares side by side.
    const off = t.x % 2 === 0 ? Math.abs(fx - t.x / 2) : Math.abs(fy - t.y / 2);
    return off <= LINE_REACH;
  }

  /** Whether square `c` may point at clue `q`: on the board, not the
   * square the clue is the middle of, which has nothing to point at, and
   * not round another clue, whose square it is; and, where the arrows are
   * mirrored, the same of the square opposite. */
  function aimable(b: FillBoard<C>, c: number, q: number): boolean {
    if (c < 0) return false;
    const sp = spaceOf(module, b);
    const at = centersOf(b);
    const p = at[q];
    const roundOther = (s: number): boolean =>
      at.some((o, i) => i !== q && sp.centerCells[o].includes(s));
    const across = 2 * sp.w - 1;
    const middle = 2 * Math.floor(c / sp.w) * across + 2 * (c % sp.w);
    if (p === middle || roundOther(c)) return false;
    if (!mirrored) return true;
    const m = opp(sp, c, p);
    return m >= 0 && !roundOther(m);
  }

  /** The marks after square `from`'s arrow at clue `q` is taken away, `-1`
   * for none, and square `to`'s set at it, `-1` for none: each with its
   * mirror where the arrows are mirrored, and each square's old partner
   * losing its arrow. */
  function marksAfter(b: FillBoard<C>, q: number, from: number, to: number): number[] {
    const sp = spaceOf(module, b);
    const at = centersOf(b);
    const mark = Array.from(b.mark);
    const lift = (s: number) => {
      const r = mark[s];
      if (r < 0) return;
      mark[s] = -1;
      const m = mirrored ? opp(sp, s, at[r]) : -1;
      if (m >= 0 && mark[m] === r) mark[m] = -1;
    };
    if (from >= 0 && mark[from] === q) lift(from);
    if (to >= 0) {
      const m = mirrored ? opp(sp, to, at[q]) : to;
      for (const s of [to, m]) if (mark[s] !== q) lift(s);
      mark[to] = q;
      mark[m] = q;
    }
    return mark;
  }

  function pending(b: FillBoard<C>, ui: FillUi): Edit | null {
    const ad = ui.aim;
    if (ad === null || ad === undefined || !ad.dragged) return null;
    if (ad.from >= 0 && ad.to === ad.from) return null;
    const to = aimable(b, ad.to, ad.q) ? ad.to : -1;
    // From a clue, a release where no arrow may stand makes none.
    if (ad.from < 0 && to < 0) return null;
    const after = marksAfter(b, ad.q, ad.from, to);
    const mark: number[] = [];
    after.forEach((v, c) => {
      if (v !== b.mark[c]) mark.push(c, v);
    });
    return mark.length === 0 ? null : { mark };
  }

  function interpret(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass" {
    const button = stripModifiers(raw);
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
      let q = clueUnder(b, ds, p);
      let from = -1;
      if (q < 0) {
        const c = squareAt(b, ds, p);
        if (c < 0 || b.mark[c] < 0 || onLine(b, ds, ui, p)) return "pass";
        q = b.mark[c];
        from = c;
      }
      ui.aim = { press: p, button, q, from, to: from, dragged: false };
      ui.cursor.visible = false;
      return UI_UPDATE;
    }
    const ad = ui.aim ?? null;
    if (ad === null) return "pass";
    // The drag goes on whichever button's class it arrives in, so a touch
    // held into the right button finishes its own.
    if (isMouseDrag(button)) {
      if (!ad.dragged && Math.hypot(p.x - ad.press.x, p.y - ad.press.y) <= SLOP_PX)
        return null;
      const to = squareAt(b, ds, p);
      if (ad.dragged && to === ad.to) return null;
      ad.dragged = true;
      ad.to = to;
      return UI_UPDATE;
    }
    if (!isMouseRelease(button)) return "pass";
    ui.aim = null;
    // The release makes what the drag last showed, not what its own pixel
    // would: a finger lifting may jump.
    if (ad.dragged) return pending(b, { ...ui, aim: ad }) ?? UI_UPDATE;
    const target = verbs.geometry.pointerTarget(b, ds, ad.press, ui);
    const verb = buttonVerb(verbs, ad.button);
    if (target === null || verb === null) return UI_UPDATE;
    pressTarget(verbs, ui, target);
    return verb.apply(b, target, ui) ?? UI_UPDATE;
  }

  function gesture(b: FillBoard<C>, ds: D, marks: readonly number[]): PointerAction[] {
    const sp = spaceOf(module, b);
    const at = centersOf(b);
    const o = origin(ds.tileSize, b);
    const px = ([x, y]: readonly [number, number]): Point => ({
      x: o + x * ds.tileSize,
      y: o + y * ds.tileSize,
    });
    const done = new Set<number>();
    const out: PointerAction[] = [];
    for (let i = 0; i < marks.length; i += 2) {
      const [c, q] = [marks[i], marks[i + 1]];
      if (q < 0 || done.has(c)) continue;
      out.push(
        drag(px(centerAt(sp, at[q])), px([(c % b.w) + 0.5, Math.floor(c / b.w) + 0.5])),
      );
      done.add(c);
      if (mirrored) done.add(opp(sp, c, at[q]));
    }
    return out;
  }

  return { interpret, pending, gesture };
}

/** The Controls paragraph's sentences about the aim drag, its clues named
 * `noun`, where the arrows are `mirrored` or not. */
export function aimDragSays(noun: string, mirrored: boolean): string {
  const opposite = mirrored
    ? `, and the square opposite it about the ${noun} points there too`
    : "";
  return (
    `Drag from a ${noun} to a square to point the square's arrow at the ${noun}` +
    `${opposite}. Drag an arrow to another square to move it, or off the ` +
    `board to take it away.`
  );
}
