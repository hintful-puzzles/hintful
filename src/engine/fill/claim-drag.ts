/**
 * The drag that claims a part (`play.claims`): a rectangle dragged across
 * the squares is drawn, its sides walls and its inside open where it holds
 * one clue of the claimed kind, which makes it the clue's claim
 * (`claims.ts`); a right drag clears the edges inside a rectangle; and a
 * drag from inside a claim moves its sides. A press resolves on its release:
 * one that never left its point is the click, the verb's at the edge it
 * names. Enter or Space on a square's middle begins the same from the
 * keyboard, the arrows stretch it a square at a time, and the key again
 * draws it. Upstream rect.c's drag, its `coord_round` and its resize moved
 * here from Rect's own input.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";
import { drag, type PointerAction } from "../input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  isCancelKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import { buttonVerb, pressTarget, type TargetVerbs } from "../input/target-verb.ts";
import type { ClueList } from "../solve/describe-runtime.ts";
import { type Clues, type FillBoard, type FillModule, spaceOf } from "./board.ts";
import { claimBox, claimsOf } from "./claims.ts";
import { applyEdit, type Edit } from "./edit.ts";
import type { FillPlay, FillUi } from "./play.ts";

/** A drag that claims a part, under way. */
export interface ClaimDrag {
  /** The half-grid points of the press and of the pointer now: `(2x + 1,
   * 2y + 1)` the middle of square `(x, y)`, an even coordinate a line. */
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  /** The right button, or Space: it clears the edges inside the box. */
  erasing: boolean;
  /** Whether the gesture left its press, so its release is no click. */
  dragged: boolean;
  /** Whether Enter or Space began it, so the arrows move its far end. */
  keyboard: boolean;
  /** Where the press was in a claim: the claim's box, and the square
   * pressed, which the far side follows. */
  resizing: { readonly from: Rect; readonly x: number; readonly y: number } | null;
  /** The squares the drag spans now, `null` where none. */
  box: Rect | null;
}

/** How near a corner, or a square's middle, a press is taken as there
 * (upstream's `CORNER_TOLERANCE` and `CENTER_TOLERANCE`), in tiles. */
const TOLERANCE = 0.15;

/** How far inside its corner squares a hint's drag runs from the corners:
 * within the reach {@link coordRound} gives a corner, and on the box's own
 * squares, not their neighbors. */
const CORNER_NUDGE = 0.05;

/**
 * The half-grid point a pointer `(x, y)` in tiles is taken as (upstream's
 * `coord_round`): a corner within {@link TOLERANCE} of one, a square's
 * middle within it of one, else the nearer of the edges between.
 */
function coordRound(x: number, y: number): [number, number] {
  const xv = Math.floor(x + 0.5);
  const yv = Math.floor(y + 0.5);
  if (Math.max(Math.abs(x - xv), Math.abs(y - yv)) < TOLERANCE) return [2 * xv, 2 * yv];
  const xs = Math.floor(x) + 0.5;
  const ys = Math.floor(y) + 0.5;
  const dx = Math.abs(x - xs);
  const dy = Math.abs(y - ys);
  if (Math.max(dx, dy) < TOLERANCE)
    return [2 * Math.floor(x) + 1, 2 * Math.floor(y) + 1];
  return dx > dy ? [2 * xv, 2 * Math.floor(y) + 1] : [2 * Math.floor(x) + 1, 2 * yv];
}

/** The squares between half-grid points `(ax, ay)` and `(bx, by)`: a near
 * line rounds down to the square past it, a far one up. */
function spanned(ax: number, ay: number, bx: number, by: number): Rect {
  const x = Math.floor(Math.min(ax, bx) / 2);
  const y = Math.floor(Math.min(ay, by) / 2);
  return {
    x,
    y,
    w: Math.floor((Math.max(ax, bx) + 1) / 2) - x,
    h: Math.floor((Math.max(ay, by) + 1) / 2) - y,
  };
}

/**
 * One side of a resize that shrinks: the squares `lo..hi` of the box,
 * pressed at `press` and the pointer now at `at`, inside it. The end nearer
 * the press moves with the pointer and the far one stays, so a press
 * anywhere is the nearest side grabbed; from the middle, the end the pointer
 * moves toward. A side the pointer has not moved along keeps its extent.
 */
function resizeSide(
  lo: number,
  hi: number,
  press: number,
  at: number,
): [number, number] {
  const d = at - press;
  if (d === 0) return [lo, hi];
  const nearLo = press - lo < hi - press || (press - lo === hi - press && d < 0);
  const fixed = nearLo ? hi : lo;
  const moving = Math.max(lo, Math.min(hi, (nearLo ? lo : hi) + d));
  return [Math.min(fixed, moving), Math.max(fixed, moving)];
}

const inBox = (r: Rect, x: number, y: number): boolean =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const sameBox = (a: Rect, b: Rect): boolean =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** The input of a board whose parts are claimed by a drag. */
export interface ClaimInput<C, D> {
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
  /** The hint's gesture for a step that leaves `box` claimed, a drag from
   * its top left corner to its bottom right one, or `null` where that drag
   * would not make the step's board. */
  gesture(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    box: Rect,
    after: FillBoard<C>,
  ): PointerAction[] | null;
}

/**
 * The claim drag `play` states, on a board drawn `origin(tileSize, board)`
 * pixels in from the canvas's top and left, its clicks the verbs'.
 */
export function claimInput<C extends Clues<C>, D extends { readonly tileSize: number }>(
  module: FillModule<C>,
  play: FillPlay,
  verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>,
  origin: (tileSize: number, board: FillBoard<C>) => number,
): ClaimInput<C, D> {
  const cx: ClaimCx<C, D> = {
    module,
    kind: play.claims as keyof C,
    wall: play.primary as number,
    none: play.secondary as number,
    verbs,
    origin,
  };
  return {
    interpret: (b, ui, ds, p, raw) => interpret(cx, b, ui, ds, p, raw),
    pending: (b, ui) => pending(cx, b, ui),
    gesture: (b, ui, ds, box, after) => gesture(cx, b, ui, ds, box, after),
  };
}

/** What a claim drag reads: the board's module, what `play` claims and
 * draws, the verbs a click is, and where the board is drawn. */
interface ClaimCx<C, D> {
  readonly module: FillModule<C>;
  readonly kind: keyof C;
  readonly wall: number;
  readonly none: number;
  readonly verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>;
  readonly origin: (tileSize: number, board: FillBoard<C>) => number;
}

type Tiled = { readonly tileSize: number };

/** The claim holding square `(x, y)` as its box, where its squares fill
 * the box they span; `null` where none does. */
function claimBoxAt<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  x: number,
  y: number,
): Rect | null {
  const { module } = cx;
  const claims = claimsOf(module, b, spaceOf(module, b));
  const q = claims?.owner[y * b.w + x] ?? -1;
  return claims === null || q < 0 ? null : claimBox(claims.owner, q, b.w);
}

/** The edges box `r` draws, by edge: its sides walls, and inside it open
 * where it holds one clue of the claimed kind, else undecided. */
function drawn<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  r: Rect,
  into: Map<number, number>,
): void {
  const { module, kind, wall, none } = cx;
  const sp = spaceOf(module, b);
  const clues = (b.dealt[kind] as ClueList).at;
  const held = clues.filter((c) => inBox(r, c % b.w, Math.floor(c / b.w))).length;
  for (const e of sp.edges) {
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    const ia = inBox(r, a % b.w, Math.floor(a / b.w));
    const iz = inBox(r, z % b.w, Math.floor(z / b.w));
    if (ia && iz) into.set(e, held === 1 ? none : 0);
    else if (ia || iz) into.set(e, wall);
  }
}

/** The edit that sets each edge as `to` says, of those it changes. */
function editOf<C extends Clues<C>>(
  b: FillBoard<C>,
  to: ReadonlyMap<number, number>,
): Edit | null {
  const set: number[] = [];
  for (const [e, v] of to) if (!b.fixed[e] && b.values[e] !== v) set.push(e, v);
  return set.length === 0 ? null : { set };
}

/** Box `from` moved to `to`: its sides taken up, but where the square
 * across is in another claim or a region whose walls stand, and `to`
 * drawn. */
function resized<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  from: Rect,
  to: Rect,
): Edit | null {
  const { module } = cx;
  const sp = spaceOf(module, b);
  const claims = claimsOf(module, b, sp);
  const into = new Map<number, number>();
  const held = (c: number): boolean =>
    claims !== null && (claims.standing[c] === 1 || claims.owner[c] >= 0);
  for (const e of sp.edges) {
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    const ia = inBox(from, a % b.w, Math.floor(a / b.w));
    const iz = inBox(from, z % b.w, Math.floor(z / b.w));
    if (ia && iz) into.set(e, 0);
    else if ((ia && !held(z)) || (iz && !held(a))) into.set(e, 0);
  }
  drawn(cx, b, to, into);
  return editOf(b, into);
}

function pending<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
): Edit | null {
  const { module } = cx;
  const cd = ui.claim;
  if (cd === null || cd === undefined || !cd.dragged || cd.box === null) return null;
  const { box } = cd;
  if (cd.erasing) {
    const sp = spaceOf(module, b);
    const into = new Map<number, number>();
    for (const e of sp.edges) {
      const a = sp.edgeEnds[2 * e];
      const z = sp.edgeEnds[2 * e + 1];
      if (
        inBox(box, a % b.w, Math.floor(a / b.w)) &&
        inBox(box, z % b.w, Math.floor(z / b.w))
      )
        into.set(e, 0);
    }
    return editOf(b, into);
  }
  const from = cd.resizing?.from ?? null;
  // The claim pressed in is moved, while it is still one: a key's move may
  // have taken it away under the drag.
  const still = from === null ? null : claimBoxAt(cx, b, from.x, from.y);
  if (from !== null && still !== null && sameBox(still, from))
    return sameBox(from, box) ? null : resized(cx, b, from, box);
  const into = new Map<number, number>();
  drawn(cx, b, box, into);
  return editOf(b, into);
}

/**
 * The box a resize spans with the pointer on square `(x, y)`. Out of the
 * claim, the pointer's square is taken in, the box growing toward it and
 * no side drawn in: a drag down and right from a 1x2's left square, meant
 * to make it a 2x2, had taken in its left column (the owner's playtest of
 * Rect, 2026-10-31). Within it, it shrinks by {@link resizeSide}. It stops
 * short of another claim: where the box would take in one of its squares,
 * it keeps the last box's extent on a side, or both.
 */
function resizeBox<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  cd: ClaimDrag,
  x: number,
  y: number,
): void {
  const { module } = cx;
  const resizing = cd.resizing;
  if (resizing === null) return;
  const { from } = resizing;
  const ax = Math.max(0, Math.min(b.w - 1, x));
  const ay = Math.max(0, Math.min(b.h - 1, y));
  const right = from.x + from.w - 1;
  const bottom = from.y + from.h - 1;
  const outside = !inBox(from, ax, ay);
  const [nx1, nx2] = outside
    ? [Math.min(from.x, ax), Math.max(right, ax)]
    : resizeSide(from.x, right, resizing.x, ax);
  const [ny1, ny2] = outside
    ? [Math.min(from.y, ay), Math.max(bottom, ay)]
    : resizeSide(from.y, bottom, resizing.y, ay);
  const owner = claimsOf(module, b, spaceOf(module, b))?.owner ?? null;
  const free = (r: Rect): boolean => {
    for (let yy = r.y; yy < r.y + r.h; yy++)
      for (let xx = r.x; xx < r.x + r.w; xx++)
        if (!inBox(from, xx, yy) && owner !== null && owner[yy * b.w + xx] >= 0)
          return false;
    return true;
  };
  const last = cd.box ?? from;
  const tries: Rect[] = [
    { x: nx1, y: ny1, w: nx2 - nx1 + 1, h: ny2 - ny1 + 1 },
    { x: last.x, y: ny1, w: last.w, h: ny2 - ny1 + 1 },
    { x: nx1, y: last.y, w: nx2 - nx1 + 1, h: last.h },
  ];
  cd.box = tries.find(free) ?? cd.box;
}

/** The drag's far end moved to half-grid point `(ex, ey)`, on square
 * `(x, y)`, which a resize follows. */
function moveTo<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  cd: ClaimDrag,
  [ex, ey]: readonly [number, number],
  [x, y]: readonly [number, number],
): void {
  if (ex < 0 || ey < 0 || ex > 2 * b.w || ey > 2 * b.h) {
    if (cd.resizing === null) cd.box = null;
    return;
  }
  cd.ex = ex;
  cd.ey = ey;
  // A resize follows the square under the pointer: the near half of the
  // square past a side rounds to that side, so a drag into it would move
  // nothing.
  if (cd.resizing !== null) {
    if (x !== cd.resizing.x || y !== cd.resizing.y || cd.dragged) {
      cd.dragged = true;
      resizeBox(cx, b, cd, x, y);
    }
    return;
  }
  if (ex !== cd.sx || ey !== cd.sy) cd.dragged = true;
  cd.box = spanned(cd.sx, cd.sy, ex, ey);
}

/** A drag begun at half-grid point `(sx, sy)` on square `(x, y)`: from a
 * claim with the left button or Enter, it resizes the claim. */
function begin<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  {
    sx,
    sy,
    x,
    y,
  }: {
    readonly sx: number;
    readonly sy: number;
    readonly x: number;
    readonly y: number;
  },
  erasing: boolean,
  keyboard: boolean,
): ClaimDrag {
  const from =
    !erasing && x >= 0 && y >= 0 && x < b.w && y < b.h ? claimBoxAt(cx, b, x, y) : null;
  return {
    sx,
    sy,
    ex: sx,
    ey: sy,
    erasing,
    dragged: false,
    keyboard,
    resizing: from === null ? null : { from, x, y },
    box: from,
  };
}

/** Where pixel `p` is, in tiles from the board's top left. */
function inTiles<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ds: D,
  p: Point,
): [number, number] {
  const { origin } = cx;
  const o = origin(ds.tileSize, b);
  return [(p.x - o) / ds.tileSize, (p.y - o) / ds.tileSize];
}

function interpret<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
): Edit | UiUpdate | null | "pass" {
  const button = stripModifiers(raw);
  const cd = ui.claim ?? null;
  if (isMouseDown(button) || isMouseDrag(button) || isMouseRelease(button))
    return pointer(cx, b, ui, inTiles(cx, b, ds, p), button);
  if (cd?.keyboard === true) return keyboard(cx, b, ui, cd, button);
  // Enter or Space on a square's middle begins a drag there; on a line,
  // it is the verbs'.
  const { x: kx, y: ky } = ui.cursor;
  if (
    (button === CURSOR_SELECT || button === CURSOR_SELECT2) &&
    cd === null &&
    ui.cursor.visible &&
    kx % 2 === 1 &&
    ky % 2 === 1
  ) {
    ui.claim = begin(
      cx,
      b,
      { sx: kx, sy: ky, x: (kx - 1) / 2, y: (ky - 1) / 2 },
      button === CURSOR_SELECT2,
      true,
    );
    return UI_UPDATE;
  }
  return "pass";
}

/** A press, drag or release of a mouse button at `(fx, fy)`, in tiles. */
function pointer<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  [fx, fy]: [number, number],
  button: number,
): Edit | UiUpdate | "pass" {
  const cd = ui.claim ?? null;
  const [hx, hy] = coordRound(fx, fy);
  const [x, y] = [Math.floor(fx), Math.floor(fy)];
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    if (hx < 0 || hy < 0 || hx > 2 * b.w || hy > 2 * b.h) return "pass";
    ui.claim = begin(cx, b, { sx: hx, sy: hy, x, y }, button === RIGHT_BUTTON, false);
    ui.cursor.visible = false;
    return UI_UPDATE;
  }
  if (cd === null || cd.keyboard) return "pass";
  if (isMouseDrag(button)) {
    if ((button === LEFT_DRAG) === cd.erasing) return UI_UPDATE;
    moveTo(cx, b, cd, [hx, hy], [x, y]);
    return UI_UPDATE;
  }
  ui.claim = null;
  if ((button === LEFT_RELEASE) === cd.erasing) return UI_UPDATE;
  moveTo(cx, b, cd, [hx, hy], [x, y]);
  if (cd.dragged) return pending(cx, b, { ...ui, claim: cd }) ?? UI_UPDATE;
  return click(cx, b, ui, cd, button);
}

/** A click is the verb's, at the edge the press named. */
function click<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  cd: ClaimDrag,
  button: number,
): Edit | UiUpdate {
  const { verbs } = cx;
  if ((cd.sx + cd.sy) % 2 === 0) return UI_UPDATE;
  const target = { x: cd.sx, y: cd.sy };
  const verb = buttonVerb(verbs, button);
  if (verb === null) return UI_UPDATE;
  pressTarget(verbs, ui, target);
  return verb.apply(b, target, ui) ?? UI_UPDATE;
}

/** A key during a drag the keyboard began: Escape drops it, Enter or Space
 * ends it, and an arrow steps its far end. */
function keyboard<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  cd: ClaimDrag,
  button: number,
): Edit | UiUpdate | null | "pass" {
  if (isCancelKey(button)) {
    ui.claim = null;
    return UI_UPDATE;
  }
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
    ui.claim = null;
    return pending(cx, b, { ...ui, claim: cd }) ?? UI_UPDATE;
  }
  const delta = cursorDelta(button);
  if (delta === null) return "pass";
  // The far end steps a square at a time, from middle to middle.
  const nx = Math.max(1, Math.min(2 * b.w - 1, ui.cursor.x + 2 * delta.dx));
  const ny = Math.max(1, Math.min(2 * b.h - 1, ui.cursor.y + 2 * delta.dy));
  if (nx === ui.cursor.x && ny === ui.cursor.y) return null;
  ui.cursor.x = nx;
  ui.cursor.y = ny;
  cd.dragged = true;
  moveTo(cx, b, cd, [nx, ny], [(nx - 1) / 2, (ny - 1) / 2]);
  return UI_UPDATE;
}

function gesture<C extends Clues<C>, D extends Tiled>(
  cx: ClaimCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  box: Rect,
  after: FillBoard<C>,
): PointerAction[] | null {
  const { module, origin } = cx;
  const o = origin(ds.tileSize, b);
  const at = (x: number, y: number): Point => ({
    x: o + x * ds.tileSize,
    y: o + y * ds.tileSize,
  });
  const from = at(box.x + CORNER_NUDGE, box.y + CORNER_NUDGE);
  const to = at(box.x + box.w - CORNER_NUDGE, box.y + box.h - CORNER_NUDGE);
  // Played through the input on a copy of the Ui, so a press in a claim the
  // player drew, which resizes it, is checked to make the step too.
  const tried: FillUi = { ...ui, cursor: { ...ui.cursor }, claim: null };
  interpret(cx, b, tried, ds, from, LEFT_BUTTON);
  interpret(cx, b, tried, ds, to, LEFT_DRAG);
  const made = interpret(cx, b, tried, ds, to, LEFT_RELEASE);
  if (made === null || made === "pass" || made === UI_UPDATE) return null;
  const got = applyEdit(module, b, made);
  return got.values.every((v, e) => v === after.values[e]) ? [drag(from, to)] : null;
}

/** The Controls paragraph's sentences about the claim drag. */
export const CLAIM_DRAG_SAYS =
  "Drag across squares to draw a rectangle round them. Round one clue it is " +
  "that clue's, and it may still grow until it is the size the clue asks " +
  "for. Right-drag across squares to clear the edges inside them, and drag " +
  "from inside a clue's rectangle to move its sides. With the cursor on a " +
  "square's middle, Enter begins a rectangle and Space a clearing, the " +
  "arrows stretch it a square at a time, the same key again makes it, and " +
  "Escape drops it.";

/** The size of the box a claim drag spans, as `3x2`, while one does. */
export function claimSize(ui: FillUi): string | null {
  const box = ui.claim?.box ?? null;
  return ui.claim?.dragged === true && box !== null ? `${box.w}x${box.h}` : null;
}
