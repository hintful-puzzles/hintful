/**
 * The drag that aims a square's arrow at a clue at a center (`play.links`
 * on an answer on the edges, `aimedKind`): from the clue to a square, it
 * points the square at the clue, and where the description says the arrows
 * are `mirrored`, the square opposite about the clue too; from a square's
 * arrow, it moves the arrow, or, released where no arrow may stand, off the
 * board among them, takes it away; and from a square with none, the reverse
 * drag, it holds the square and points it at the clue within a square of
 * the pointer, ringing every clue it may point at. A square's old partner
 * loses its arrow with it. A press on a clue or a square away from a line
 * resolves on its release: one that never left its point is the click, the
 * verb's at the edge it names. A press on a line is the edges' sweep. Enter
 * or Space on a clue or a square's middle begins the same from the
 * keyboard, the arrows move its free end, the key again makes it, and
 * Escape drops it. Upstream Galaxies' drag, moved here from Galaxies' own
 * input with the reverse drag and the reach it added.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { drag, type PointerAction } from "../input/hint-gesture.ts";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  dragLeft,
  type GridDrag,
  isCancelKey,
  isCursorMove,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  liveDrag,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import { buttonVerb, pressTarget, type TargetVerbs } from "../input/target-verb.ts";
import { type GridSpace, opp } from "../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf } from "./board.ts";
import { listOf } from "./clues.ts";
import { elementAtPoint } from "./edge-target.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";
import { finishedOf } from "./render/layers/finished.ts";
import { modeSlot } from "./slot.ts";

/** An aim drag under way, in pixels: a click acts where it was pressed. One
 * a key began is dragged from the start, and the arrows move its free end. */
type AimDrag = GridDrag<Aimed>;

/** What a board whose arrows aim at clues at centers keeps in the `Ui`. */
export const aimUi = modeSlot<{
  /** The drag under way, `null` where none is. */
  drag: AimDrag | null;
  /** Whether the player has the rings shown (`FillPlay.links.rings`). */
  rings: boolean;
}>("aim");

interface Aimed {
  /** Whether the drag holds its square and seeks its clue: begun on a
   * square with no arrow. */
  readonly reverse: boolean;
  /** The clue the arrow names, by its index in its kind's list; in a
   * reverse drag, the one picked, `-1` where none is. */
  q: number;
  /** The square whose arrow the press lifted, `-1` where there was none. */
  readonly from: number;
  /** The square the arrow goes in: in a reverse drag the one held, else
   * the one the pointer is on, `-1` off the board. */
  to: number;
}

/** How far a press may travel and still be a click, in pixels: a finger's
 * wobble on a tap stays one. */
const SLOP_PX = 5;

/** How near a clue a press takes it, in tiles each way: half a square, so a
 * clue in a square's middle is pressed anywhere in it. */
const CLUE_REACH = 0.5;

/** How near the pointer a reverse drag picks a clue, in tiles: further,
 * none is picked, which is how one is let go of. */
const PICK_REACH = 1;

/** How near a line a press drags the edges and not an arrow, in tiles: the
 * strip a player aims at to mean the line. */
const LINE_REACH = 0.2;

/** A ring round a clue a reverse drag may point its square at, or round the
 * one it picked. */
const RING_LEGAL = 1;
export const RING_PICKED = 2;

/** Center `p` on the half grid, in tiles from the board's top left. */
const centerAt = (sp: GridSpace, p: number): [number, number] => {
  const across = 2 * sp.w - 1;
  return [((p % across) + 1) / 2, (Math.floor(p / across) + 1) / 2];
};

/** Where an arrow aimed at clue kind `kind` may stand, and the rings a
 * reverse drag draws: shared by the input and the renderer. */
export interface AimRules {
  /** The centers the kind's clues sit at, by clue. */
  centersOf(b: FillBoard): Int32Array;
  /** Whether square `c` may point at clue `q`. */
  aimable(b: FillBoard, c: number, q: number): boolean;
  /** The clues a reverse drag under way may point its square at, each
   * {@link RING_LEGAL} or {@link RING_PICKED}; `null` where none is under
   * way or the player hides them. */
  ringsOf(b: FillBoard, ui: FillUi): ReadonlyMap<number, number> | null;
}

/** The squares a region about the clue at center `p` could take, reaching out
 * from the squares round it and into none that is `blocked`. */
function reachFrom(
  sp: GridSpace,
  p: number,
  blocked: Uint8Array,
  mirrored: boolean,
): Uint8Array {
  const { w, h } = sp;
  const reached = new Uint8Array(w * h);
  const queue: number[] = [];
  const admit = (c: number) => {
    if (c < 0 || reached[c] || blocked[c]) return;
    reached[c] = 1;
    queue.push(c);
  };
  for (const c of sp.centerCells[p]) admit(c);
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    const [x, y] = [c % w, Math.floor(c / w)];
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (reached[n] || blocked[n]) continue;
      // A region turns about its clue, so a square joins it only with the
      // one opposite, which must be on the board and free.
      const m = mirrored ? opp(sp, n, p) : n;
      if (m < 0 || blocked[m]) continue;
      admit(n);
      admit(m);
    }
  }
  return reached;
}

/**
 * Where an arrow aimed at kind `kind` may stand, its mirror too where the
 * arrows are `mirrored`. A clue's region holds the squares round it, so it
 * reaches out from them to its neighbors, in mirror pairs, never into a
 * square round another clue: an arrow it could not reach is refused, and
 * one in a finished region (`play.closed`), which is settled. Only the
 * clues' layout bounds the reach, so the player's own walls and arrows,
 * right or wrong, never refuse an arrow the answer holds.
 */
export function aimRules(
  module: FillModule,
  kind: string,
  mirrored: boolean,
): AimRules {
  const centersOf = (b: FillBoard): Int32Array => listOf(b.dealt, kind).at;
  /** Each board's reach of each clue, a board being immutable and its
   * clues fixed. */
  const reaches = new WeakMap<object, Map<number, Uint8Array>>();

  /** The squares round a clue other than `q`. */
  function othersOf(b: FillBoard, q: number): Uint8Array {
    const sp = spaceOf(module, b);
    const out = new Uint8Array(sp.cells.length);
    centersOf(b).forEach((o, i) => {
      if (i !== q) for (const c of sp.centerCells[o]) out[c] = 1;
    });
    return out;
  }

  /** The squares clue `q`'s region could take, by the clues alone. */
  function reachOf(b: FillBoard, q: number): Uint8Array {
    let byClue = reaches.get(b.dealt);
    if (byClue === undefined) {
      byClue = new Map();
      reaches.set(b.dealt, byClue);
    }
    const known = byClue.get(q);
    if (known !== undefined) return known;
    const sp = spaceOf(module, b);
    const reached = reachFrom(sp, centersOf(b)[q], othersOf(b, q), mirrored);
    byClue.set(q, reached);
    return reached;
  }

  function aimable(b: FillBoard, c: number, q: number): boolean {
    if (c < 0 || q < 0) return false;
    const sp = spaceOf(module, b);
    const p = centersOf(b)[q];
    // The square the clue is the middle of has nothing to point at.
    const across = 2 * sp.w - 1;
    if (p === 2 * Math.floor(c / sp.w) * across + 2 * (c % sp.w)) return false;
    // The reach holds a square's mirror where it holds the square.
    if (reachOf(b, q)[c] !== 1) return false;
    const finished = finishedOf(module, b);
    const m = mirrored ? opp(sp, c, p) : c;
    return finished === null || (finished[c] === 0 && finished[m] === 0);
  }

  function ringsOf(b: FillBoard, ui: FillUi): ReadonlyMap<number, number> | null {
    const ad = liveDrag(aimUi.of(ui).drag);
    if (ad === null || !ad.of.reverse || !aimUi.of(ui).rings) return null;
    if (!ad.dragged) return null;
    const out = new Map<number, number>();
    for (let q = 0; q < centersOf(b).length; q++)
      if (aimable(b, ad.of.to, q)) out.set(q, q === ad.of.q ? RING_PICKED : RING_LEGAL);
    return out;
  }

  return { centersOf, aimable, ringsOf };
}

/** The input of a board whose arrows aim at clues at centers. */
export interface AimInput<D> {
  /** What the button does: an edit, `UI_UPDATE`, `null`, or `"pass"` where
   * it is not the drag's, which the verbs then take. */
  interpret(
    b: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
  /** The edit releasing the drag where it is now would make, `null` where
   * it would make none. */
  pending(b: FillBoard, ui: FillUi): Edit | null;
  /** The hint's gesture for a step that sets `marks` (square, clue, ...): a
   * drag from the clue to each square, but one whose mirror an earlier drag
   * of the step set. */
  gesture(b: FillBoard, ds: D, marks: readonly number[]): PointerAction[];
}

/**
 * The aim drag of the arrows `rules` places, on a board drawn
 * `origin(tileSize, board)` pixels in from the canvas's top and left, its
 * clicks the verbs'.
 */
export function aimInput<D extends Tiled>(
  module: FillModule,
  rules: AimRules,
  mirrored: boolean,
  verbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>,
  origin: (tileSize: number, board: FillBoard) => number,
): AimInput<D> {
  const cx: AimCx<D> = { module, rules, mirrored, verbs, origin };
  return {
    interpret: (b, ui, ds, p, raw) => interpret(cx, b, ui, ds, p, raw),
    pending: (b, ui) => pending(cx, b, liveDrag(aimUi.of(ui).drag)),
    gesture: (b, ds, marks) => gesture(cx, b, ds, marks),
  };
}

/** What an aim drag reads: the board's module, where its arrows may stand
 * and whether they come in mirror pairs, the verbs a click is, and where the
 * board is drawn. */
interface AimCx<D> {
  readonly module: FillModule;
  readonly rules: AimRules;
  readonly mirrored: boolean;
  readonly verbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>;
  readonly origin: (tileSize: number, board: FillBoard) => number;
}

type Tiled = { readonly tileSize: number };

/** Where pixel `p` is, in tiles from the board's top left. */
function inTiles<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  p: Point,
): [number, number] {
  const o = cx.origin(ds.tileSize, b);
  return [(p.x - o) / ds.tileSize, (p.y - o) / ds.tileSize];
}

/** The square under pixel `p`, `-1` off the board. */
function squareAt<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  p: Point,
): number {
  const [fx, fy] = inTiles(cx, b, ds, p);
  const [x, y] = [Math.floor(fx), Math.floor(fy)];
  return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x;
}

/** How a search for a clue near a pixel reaches: within `reach` tiles, by
 * `metric`, of the clues `ok` admits. */
interface ClueReach {
  readonly reach: number;
  readonly metric: (dx: number, dy: number) => number;
  readonly ok: (q: number) => boolean;
}

/** The clue nearest pixel `p` within `near`'s reach; `-1` where none is. */
function clueNear<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  p: Point,
  near: ClueReach,
): number {
  const sp = spaceOf(cx.module, b);
  const [fx, fy] = inTiles(cx, b, ds, p);
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  cx.rules.centersOf(b).forEach((at, q) => {
    const [cx0, cy0] = centerAt(sp, at);
    const d = near.metric(fx - cx0, fy - cy0);
    if (d <= near.reach && d < bestD && near.ok(q)) {
      best = q;
      bestD = d;
    }
  });
  return best;
}

/** The clue under pixel `p`, within {@link CLUE_REACH} each way. */
const clueUnder = <D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  p: Point,
): number =>
  clueNear(cx, b, ds, p, {
    reach: CLUE_REACH - 1e-9,
    metric: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)),
    ok: () => true,
  });

/** Whether pixel `p` is on a line an edge's value may change on. */
function onLine<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  ui: FillUi,
  p: Point,
): boolean {
  const t = cx.verbs.geometry.pointerTarget(b, ds, p, ui);
  if (t === null) return false;
  const e = elementAtPoint(spaceOf(cx.module, b), t);
  if (e < 0 || b.fixed[e]) return false;
  const [fx, fy] = inTiles(cx, b, ds, p);
  // An even half-grid x is a line between two squares side by side.
  const off = t.x % 2 === 0 ? Math.abs(fx - t.x / 2) : Math.abs(fy - t.y / 2);
  return off <= LINE_REACH;
}

/** The marks after square `from`'s arrow at clue `q` is taken away, `-1`
 * for none, and square `to`'s set at it, `-1` for none: each with its
 * mirror where the arrows are mirrored, and each square's old partner
 * losing its arrow. */
function marksAfter<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  q: number,
  from: number,
  to: number,
): number[] {
  const { mirrored } = cx;
  const sp = spaceOf(cx.module, b);
  const at = cx.rules.centersOf(b);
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

function pending<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ad: AimDrag | null,
): Edit | null {
  if (ad === null || !ad.dragged) return null;
  const { from, q } = ad.of;
  if (from >= 0 && ad.of.to === from) return null;
  const to = cx.rules.aimable(b, ad.of.to, q) ? ad.of.to : -1;
  // From a clue or a square with no arrow, a release where no arrow may
  // stand makes none.
  if (from < 0 && to < 0) return null;
  const after = marksAfter(cx, b, q, from, to);
  const mark: number[] = [];
  after.forEach((v, c) => {
    if (v !== b.mark[c]) mark.push(c, v);
  });
  return mark.length === 0 ? null : { mark };
}

/** A reverse drag's pick: the clue nearest pixel `p`, within a square,
 * that its square may point at. */
function pick<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  ad: AimDrag,
  p: Point,
): number {
  return clueNear(cx, b, ds, p, {
    reach: PICK_REACH,
    metric: Math.hypot,
    ok: (q) => cx.rules.aimable(b, ad.of.to, q),
  });
}

/** A drag begun at `(press, button)`: from clue `q`, or from square `c`'s
 * arrow, or from square `c` with none, the reverse drag. */
function begin(
  b: FillBoard,
  press: Point,
  button: number,
  q: number,
  c: number,
): AimDrag {
  const held = q >= 0 ? -1 : b.mark[c];
  const reverse = q < 0 && held < 0;
  const drag = beginDrag(
    {
      reverse,
      q: q >= 0 ? q : held >= 0 ? held : -1,
      from: q < 0 && held >= 0 ? c : -1,
      to: c,
    },
    press,
    button,
  );
  drag.dragged = drag.keyboard;
  return drag;
}

/** The clue at half-grid point `(x, y)`, `-1` where none is. */
function clueAtPoint<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  x: number,
  y: number,
): number {
  const across = 2 * b.w - 1;
  if (x < 1 || y < 1 || x > across || y > 2 * b.h - 1) return -1;
  return cx.rules.centersOf(b).indexOf((y - 1) * across + (x - 1));
}

/** The square whose middle is half-grid point `(x, y)`, `-1` where it is
 * none's. */
const squareAtPoint = (b: FillBoard, x: number, y: number): number =>
  x % 2 === 1 && y % 2 === 1 ? ((y - 1) / 2) * b.w + (x - 1) / 2 : -1;

/** A key while a keyboard drag is under way: Escape drops it, Enter or
 * Space makes it, and the arrows move its free end. */
function keyedDrag<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ui: FillUi,
  ad: AimDrag,
  button: number,
): Edit | UiUpdate | null | "pass" {
  if (isCancelKey(button)) {
    aimUi.of(ui).drag = null;
    return UI_UPDATE;
  }
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
    aimUi.of(ui).drag = null;
    return pending(cx, b, ad) ?? UI_UPDATE;
  }
  if (!isCursorMove(button)) return "pass";
  if (!cx.verbs.geometry.moveCursor(b, ui, button)) return null;
  const { x, y } = ui.cursor;
  // The arrows move the free end: the clue a reverse drag seeks, or the
  // square the arrow goes in.
  if (ad.of.reverse) {
    const q = clueAtPoint(cx, b, x, y);
    ad.of.q = cx.rules.aimable(b, ad.of.to, q) ? q : -1;
  } else ad.of.to = squareAtPoint(b, x, y);
  return UI_UPDATE;
}

function keyed<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ui: FillUi,
  button: number,
): Edit | UiUpdate | null | "pass" {
  const ad = liveDrag(aimUi.of(ui).drag);
  if (ad?.keyboard === true) return keyedDrag(cx, b, ui, ad, button);
  const select = button === CURSOR_SELECT || button === CURSOR_SELECT2;
  if (!select || !ui.cursor.visible) return "pass";
  const { x, y } = ui.cursor;
  const q = clueAtPoint(cx, b, x, y);
  const c = squareAtPoint(b, x, y);
  // On an edge with no clue on it, the key is the verbs'.
  if (q < 0 && c < 0) return "pass";
  aimUi.of(ui).drag = begin(b, { x: -1, y: -1 }, button, q, c);
  return UI_UPDATE;
}

/** The pointer moving on a drag under way: past the slop it is dragged, and
 * its free end follows. */
function dragTo<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  ad: AimDrag,
  p: Point,
): UiUpdate | null {
  const was = [ad.of.q, ad.of.to, ad.dragged];
  if (!dragLeft(ad, p.x, p.y, SLOP_PX)) return null;
  if (ad.of.reverse) ad.of.q = pick(cx, b, ds, ad, p);
  else ad.of.to = squareAt(cx, b, ds, p);
  return was[0] === ad.of.q && was[1] === ad.of.to && was[2] === true
    ? null
    : UI_UPDATE;
}

/** The release of a drag under way: a dragged one makes what it showed, and
 * one that never left its point is the verb's click there. */
function release<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ui: FillUi,
  ds: D,
  ad: AimDrag,
): Edit | UiUpdate | null {
  aimUi.of(ui).drag = null;
  // The release makes what the drag last showed, not what its own pixel
  // would: a finger lifting may jump.
  if (ad.dragged) return pending(cx, b, ad) ?? UI_UPDATE;
  const target = cx.verbs.geometry.pointerTarget(b, ds, { x: ad.sx, y: ad.sy }, ui);
  const verb = buttonVerb(cx.verbs, ad.button);
  if (target === null || verb === null) return UI_UPDATE;
  pressTarget(cx.verbs, ui, target);
  return verb.apply(b, target, ui) ?? UI_UPDATE;
}

function interpret<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
): Edit | UiUpdate | null | "pass" {
  const button = stripModifiers(raw);
  const kept = aimUi.of(ui);
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const q = clueUnder(cx, b, ds, p);
    const c = squareAt(cx, b, ds, p);
    if (q < 0 && (c < 0 || onLine(cx, b, ds, ui, p))) return "pass";
    kept.drag = begin(b, p, button, q, c);
    ui.cursor.visible = false;
    return UI_UPDATE;
  }
  const ad = liveDrag(kept.drag);
  if (ad === null && kept.drag?.keyboard === false) {
    // One the engine ended does nothing more, its click included.
    if (isMouseRelease(button)) kept.drag = null;
    if (isMouseDrag(button) || isMouseRelease(button)) return UI_UPDATE;
  }
  if (ad === null || ad.keyboard) return keyed(cx, b, ui, button);
  // The drag goes on whichever button's class it arrives in, so a touch
  // held into the right button finishes its own.
  if (isMouseDrag(button)) return dragTo(cx, b, ds, ad, p);
  if (!isMouseRelease(button)) return "pass";
  return release(cx, b, ui, ds, ad);
}

function gesture<D extends Tiled>(
  cx: AimCx<D>,
  b: FillBoard,
  ds: D,
  marks: readonly number[],
): PointerAction[] {
  const sp = spaceOf(cx.module, b);
  const at = cx.rules.centersOf(b);
  const o = cx.origin(ds.tileSize, b);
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
    if (cx.mirrored) done.add(opp(sp, c, at[q]));
  }
  return out;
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
    `board to take it away. Drag from a square with no arrow toward a ` +
    `${noun} to point it there; the ${noun}s it may point at are ringed. ` +
    `With the cursor on a ${noun} or a square's middle, Enter or Space ` +
    `begins the same, the arrows move its free end, the key again makes it, ` +
    `and Escape drops it.`
  );
}
