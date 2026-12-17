/**
 * How a board of turned pieces (`play.turns`) is played (upstream net.c's
 * `interpret_move` as the web app extended it): a tap or a long press turns a
 * square, notes mode notes its sides and locks it, the Source key moves where
 * the wires are lit from, the Jumble key turns every unlocked square at
 * random, and a wrapping board scrolls by Shift+arrow or a drag in its margin.
 */

import { fromCoord } from "../../board/geometry.ts";
import { D, DIRECTIONS, dirX, dirY, L, R, U } from "../../board/square-edges.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { KeyLabel, Point } from "../../contract/types.ts";
import { click, key, type PointerAction } from "../../input/hint-gesture.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  isCancelKey,
  isCursorMove,
  isEraseKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  MOD_CTRL,
  MOD_SHFT,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  beginSweep,
  interpretTargetVerbs,
  letterKey,
  routeGesture,
  sweepTo,
  type TargetGeometry,
  type TargetVerbs,
  verbGesture,
} from "../../input/target-verb.ts";
import { computeActive, offset } from "../../mechanics/wires.ts";
import { type RandomState, randomNew, randomUpto } from "../../random/index.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import type { FillDrawState } from "../render.ts";
import { boardMargin, lineThick } from "./tile.ts";
import {
  geometryOfBoard,
  LOCKED,
  NO_WIRE,
  turnedOf,
  WIRE,
  wallsOf,
  wrapsOf,
} from "./turning.ts";
import { turnedView, turningUi } from "./ui.ts";

/** The Source key, on the keypad as well as the keyboard, and J. */
const KEY_SOURCE = "c".charCodeAt(0);
const KEY_JUMBLE = "j".charCodeAt(0);
const isKey = (button: number, k: number) =>
  button === k || button === k - ("a".charCodeAt(0) - "A".charCodeAt(0));

/** How far into a square, as a fraction of its side, a notes-mode tap must
 * land to lock it rather than note its nearest side: the middle third. */
const LOCK_ZONE = 1 / 3;

/** What a notes-mode press addresses: side `dir` of a square, or with `dir` 0
 * its middle, which is its lock. */
export interface NoteSpot extends Point {
  readonly dir: number;
}

function arrowDir(button: number): number {
  if (button === CURSOR_UP) return U;
  if (button === CURSOR_DOWN) return D;
  return button === CURSOR_LEFT ? L : R;
}

export interface TurningInput<C, Draw> {
  readonly targetVerbs: TargetVerbs<FillBoard<C>, FillUi, Draw, Point, Edit>;
  /** Notes mode's marks as the engine's drag reads them. Not the game's
   * `targetVerbs`, which are the turns. */
  readonly noteVerbs: TargetVerbs<FillBoard<C>, FillUi, Draw, NoteSpot, Edit>;
  interpretMove(
    b: FillBoard<C>,
    ui: FillUi,
    ds: Draw,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  requestKeys(): KeyLabel[];
  /** How many of the wired squares are lit, and what Source mode waits for. */
  statusbarText(b: FillBoard<C>, ui: FillUi): string;
  /** The view's saving: where it is scrolled and lit from. */
  readonly uiCodec: {
    encode(ui: FillUi): string;
    decode(ui: FillUi, encoded: string): void;
  };
  gesture(b: FillBoard<C>, ui: FillUi, ds: Draw, move: Edit): PointerAction[];
}

/** What a board of turned pieces' input reads as it takes a press or a key. */
interface TurningCx<C, Draw extends FillDrawState> {
  readonly module: FillModule<C>;
  readonly targetVerbs: TargetVerbs<FillBoard<C>, FillUi, Draw, Point, Edit>;
  readonly noteVerbs: TargetVerbs<FillBoard<C>, FillUi, Draw, NoteSpot, Edit>;
  /** The jumble's RNG, seeded from entropy on first use. It is neither the
   * player's position nor anything replay reads (a jumble is recorded as the
   * turns it made), so it stays out of the `Ui`. */
  readonly jumbling: { rs: RandomState | null };
}

export function turningInput<C, Draw extends FillDrawState>(
  module: FillModule<C>,
): TurningInput<C, Draw> {
  const geometry = turnGeometry<C, Draw>();
  const cx: TurningCx<C, Draw> = {
    module,
    targetVerbs: turnVerbs(geometry),
    noteVerbs: noteVerbsOf(module, geometry),
    jumbling: { rs: null },
  };
  return {
    targetVerbs: cx.targetVerbs,
    noteVerbs: cx.noteVerbs,
    interpretMove: (b, ui, ds, p, rawButton) =>
      interpreted(cx, b, ui, ds, p, rawButton),
    // The pointer's routes to Ctrl+arrow and J; the midend adds Marks.
    requestKeys: () => [
      { label: "Source", button: KEY_SOURCE },
      { label: "Jumble", button: KEY_JUMBLE },
    ],
    statusbarText: (b, ui) => statusOf(module, b, ui),
    uiCodec: {
      encode(ui) {
        const { origin, source } = turnedView(ui);
        return `O${origin.x},${origin.y};C${source}`;
      },
      decode(ui, encoded) {
        const m = /^O(\d+),(\d+);C(\d+)$/.exec(encoded);
        if (!m) return;
        const [x, y, source] = m.slice(1).map(Number);
        turningUi.of(ui).view = { ...turnedView(ui), origin: { x, y }, source };
      },
    },
    gesture: (b, ui, ds, move) => gestureOf(cx, { b, ui, ds }, move),
  };
}

const index = <C>(b: FillBoard<C>, t: Point) => t.y * b.w + t.x;
const lockedAt = <C>(b: FillBoard<C>, i: number) =>
  (turnedOf(b).tiles[i] & LOCKED) !== 0;

/**
 * The square a press lands in, in the board's coordinates (the grid is drawn
 * scrolled by the view's origin), with where in it the press landed as
 * fractions `fx`, `fy` of the way across, and whether it is on the line along
 * the square's right or bottom edge. `null` off the grid.
 */
function pressed<C>(b: FillBoard<C>, ui: FillUi, ds: FillDrawState, p: Point) {
  const ts = ds.tileSize;
  const lt = lineThick(ts);
  const px = Math.floor(p.x) - boardMargin(ts) - lt;
  const py = Math.floor(p.y) - boardMargin(ts) - lt;
  const tx = fromCoord(px, ts, 0);
  const ty = fromCoord(py, ts, 0);
  if (px < 0 || py < 0 || tx >= b.w || ty >= b.h) return null;
  const { origin } = turnedView(ui);
  return {
    x: (tx + origin.x) % b.w,
    y: (ty + origin.y) % b.h,
    fx: (px % ts) / ts,
    fy: (py % ts) / ts,
    onLine: px % ts >= ts - lt || py % ts >= ts - lt,
  };
}

/** The inverse of {@link pressed}: the point `fx`, `fy` of the way across
 * square `t`'s face (the tile less its line), wherever it is scrolled to. */
function pointOf<C>(
  b: FillBoard<C>,
  ui: FillUi,
  ds: FillDrawState,
  t: Point,
  fx: number,
  fy: number,
): Point {
  const ts = ds.tileSize;
  const lt = lineThick(ts);
  const face = ts - lt;
  const start = boardMargin(ts) + lt;
  const { origin } = turnedView(ui);
  const col = (t.x - origin.x + b.w) % b.w;
  const row = (t.y - origin.y + b.h) % b.h;
  return {
    x: start + col * ts + Math.min(face - 1, Math.floor(fx * face)),
    y: start + row * ts + Math.min(face - 1, Math.floor(fy * face)),
  };
}

/** A target is a square. A press on the line between two hits nothing, and
 * the arrows wrap at the edges even on a board that does not. */
function turnGeometry<C, Draw extends FillDrawState>(): TargetGeometry<
  FillBoard<C>,
  FillUi,
  Draw,
  Point
> {
  return {
    noun: "square",
    pointerTarget(b, ds, p, ui) {
      const t = pressed(b, ui, ds, p);
      return t === null || t.onLine ? null : { x: t.x, y: t.y };
    },
    pointAt: (b, ds, t, ui) => pointOf(b, ui, ds, t, 0.5, 0.5),
    cursorTarget: (_b, ui) => ({ x: ui.cursor.x, y: ui.cursor.y }),
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = t.y;
    },
    moveCursor(b, ui, button) {
      const o = offset(ui.cursor.x, ui.cursor.y, arrowDir(button), b.w, b.h);
      ui.cursor.x = o.x;
      ui.cursor.y = o.y;
      ui.cursor.visible = true;
      return true;
    },
  };
}

/** Turn the square at `t`, or nothing: a locked square does not turn. */
const turning =
  (by: number) =>
  <C>(b: FillBoard<C>, t: Point): Edit | null => {
    const i = index(b, t);
    return lockedAt(b, i) ? null : { turn: [i, by] };
  };

function locking<C>(b: FillBoard<C>, t: Point): Edit {
  const i = index(b, t);
  return { lock: [i, lockedAt(b, i) ? 0 : 1] };
}

/** The turns: a tap turns anticlockwise and a long press clockwise, as the
 * two buttons do. */
function turnVerbs<C, Draw extends FillDrawState>(
  geometry: TargetGeometry<FillBoard<C>, FillUi, Draw, Point>,
): TargetVerbs<FillBoard<C>, FillUi, Draw, Point, Edit> {
  return {
    geometry,
    primary: {
      does: "rotate it anticlockwise",
      keys: [letterKey("A")],
      apply: turning(1),
    },
    secondary: {
      does: "rotate it clockwise",
      keys: [letterKey("D")],
      apply: turning(-1),
    },
    // The hint takes these two by position (`gesture`).
    keyOnly: [
      {
        does: "rotate the square under the cursor half a turn",
        keys: [letterKey("F")],
        apply: turning(2),
        pointer: { kind: "repeat", button: "primary", times: 2 },
      },
      {
        does:
          "lock the square under the cursor once you think it is correct, so you " +
          "don't rotate it by accident, or unlock it again",
        keys: [letterKey("S")],
        apply: locking,
        pointer: {
          kind: "notes",
          button: "primary",
          where: "the middle of the square",
        },
      },
    ],
  };
}

/** The side `dir` of square `i` as an edge, or -1 where it takes no note: a
 * wall already says no wire crosses, and so does the grid's edge. */
function noteEdge<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  i: number,
  dir: number,
): number {
  return wallsOf(module, b)[i] & dir
    ? -1
    : geometryOfBoard(module, b).sideEdge[i * 16 + dir];
}

/** Note `value` on edge `e`, or clear it where it holds it already. */
function toggled<C>(b: FillBoard<C>, e: number, value: number): Edit | null {
  return e < 0 ? null : { set: [e, b.values[e] === value ? 0 : value] };
}

/** The side from square `a` to its neighbor `z`, wrapping, or -1. */
function sideBetween<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  a: number,
  z: number,
): number {
  if (a === z) return -1;
  for (const d of DIRECTIONS) {
    const o = offset(a % b.w, Math.floor(a / b.w), d, b.w, b.h);
    if (o.y * b.w + o.x === z) return noteEdge(module, b, a, d);
  }
  return -1;
}

function noteSpotAt<C>(
  b: FillBoard<C>,
  ds: FillDrawState,
  p: Point,
  ui: FillUi,
): NoteSpot | null {
  const t = pressed(b, ui, ds, p);
  if (t === null) return null;
  const nearest = [t.fx, 1 - t.fx, t.fy, 1 - t.fy];
  const least = Math.min(...nearest);
  if (!t.onLine && least >= LOCK_ZONE) return { x: t.x, y: t.y, dir: 0 };
  return { x: t.x, y: t.y, dir: [L, R, U, D][nearest.indexOf(least)] };
}

/** The left button notes a wire across a side and the right button none, and
 * either locks a middle. A drag from a side takes sides, near their middles,
 * and one from a middle takes middles. */
function noteVerbsOf<C, Draw extends FillDrawState>(
  module: FillModule<C>,
  geometry: TargetGeometry<FillBoard<C>, FillUi, Draw, Point>,
): TargetVerbs<FillBoard<C>, FillUi, Draw, NoteSpot, Edit> {
  const noting = (value: number) => (b: FillBoard<C>, t: NoteSpot) =>
    t.dir === 0
      ? locking(b, t)
      : toggled(b, noteEdge(module, b, index(b, t), t.dir), value);
  return {
    geometry: {
      noun: "side",
      pointerTarget: noteSpotAt,
      pointAt(b, ds, { x, y, dir }, ui) {
        const mid = geometry.pointAt(b, ds, { x, y }, ui);
        const reach = Math.floor(ds.tileSize * 0.4);
        return { x: mid.x + reach * dirX(dir), y: mid.y + reach * dirY(dir) };
      },
      cursorTarget: () => null,
      parkCursor() {},
      moveCursor: () => false,
    },
    primary: { does: "note a wire across it", apply: noting(WIRE) },
    secondary: { does: "note that no wire crosses it", apply: noting(NO_WIRE) },
    sweep: {
      holds: (b, t) =>
        t.dir === 0
          ? `lock ${turnedOf(b).tiles[index(b, t)] & LOCKED}`
          : `side ${b.values[geometryOfBoard(module, b).sideEdge[index(b, t) * 16 + t.dir]]}`,
      reaches: (_b, first, next) => (first.dir === 0) === (next.dir === 0),
      // A side's point is 0.4 of a square from its square's middle, so this
      // reach stops well short of it: a drag through the middles takes no
      // side.
      within: (ds, _b, t) => (t.dir === 0 ? ds.tileSize : ds.tileSize * 0.25),
    },
  };
}

/**
 * Notes mode's presses and selects, as Slant's: a tap notes the side of the
 * square it lands nearest, and from the keyboard a select picks a square, and
 * a select on a neighbor then notes the side between them (Enter a wire,
 * Space none).
 *
 * A tap in the middle third of a square, nearer none of its sides, locks or
 * unlocks it with either button. A lock is the player's other mark, and
 * outside notes mode both buttons turn, so this is where a finger reaches it.
 */
function noteInput<C, Draw extends FillDrawState>(
  { module, noteVerbs }: TurningCx<C, Draw>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: Draw,
  p: Point,
  button: number,
): Edit | UiUpdate | null {
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const spot = noteSpotAt(b, ds, p, ui);
    if (spot === null) return null;
    const hid = ui.cursor.visible;
    ui.cursor.visible = false;
    ui.pin = null;
    const verb = button === LEFT_BUTTON ? noteVerbs.primary : noteVerbs.secondary;
    const made = verb?.apply(b, spot, ui) ?? null;
    // A drag on over more sides, or more middles, repeats the press.
    if (made !== null && made !== UI_UPDATE)
      beginSweep(noteVerbs, b, ui, spot, { button, at: p, applied: true });
    return made ?? (hid ? UI_UPDATE : null);
  }
  // A select: the first on a hidden cursor only shows it.
  if (!ui.cursor.visible) {
    ui.cursor.visible = true;
    return UI_UPDATE;
  }
  const here = index(b, ui.cursor);
  const pin = ui.pin ?? null;
  const side = pin === null ? -1 : sideBetween(module, b, pin, here);
  if (pin === null || side < 0) {
    ui.pin = pin === here ? null : here;
    return UI_UPDATE;
  }
  ui.pin = null;
  return toggled(b, side, button === CURSOR_SELECT ? WIRE : NO_WIRE) ?? UI_UPDATE;
}

/**
 * In Source mode, light the network from the square pressed, or from the
 * cursor on a select, and leave the mode; Escape leaves it without moving.
 * `null` for anything else, which the rest of `interpretMove` handles.
 */
function placeSource<C>(
  b: FillBoard<C>,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  button: number,
): UiUpdate | null {
  const slot = turningUi.of(ui);
  if (isCancelKey(button) && !isEraseKey(button)) {
    slot.placingSource = false;
    return UI_UPDATE;
  }
  if (isMouseDown(button)) {
    const t = pressed(b, ui, ds, p);
    if (t === null) return null;
    ui.cursor.x = t.x;
    ui.cursor.y = t.y;
    ui.cursor.visible = false;
  } else if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
  } else return null;
  slot.view = { ...slot.view, source: index(b, ui.cursor) };
  slot.placingSource = false;
  return UI_UPDATE;
}

/** A drag begun in the margin of a wrapping grid scrolls it by whole squares,
 * the grid following the pointer. The release ends it. */
function scrollDrag<C>(
  b: FillBoard<C>,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  button: number,
): UiUpdate | null {
  const slot = turningUi.of(ui);
  const from = slot.scroll;
  if (from === null) return null;
  const ts = ds.tileSize;
  const wrap = (v: number, n: number) => ((v % n) + n) % n;
  const x = wrap(from.origin.x - Math.round((p.x - from.at.x) / ts), b.w);
  const y = wrap(from.origin.y - Math.round((p.y - from.at.y) / ts), b.h);
  const released = isMouseRelease(button);
  if (released) slot.scroll = null;
  const { view } = slot;
  if (x === view.origin.x && y === view.origin.y) return released ? UI_UPDATE : null;
  slot.view = { ...view, origin: { x, y } };
  return UI_UPDATE;
}

/** Turn every unlocked square a random amount. */
function jumble<C>(jumbling: { rs: RandomState | null }, b: FillBoard<C>): Edit {
  jumbling.rs ??= randomNew(crypto.getRandomValues(new Uint8Array(16)));
  const turns: number[] = [];
  for (let i = 0; i < b.w * b.h; i++) {
    if (lockedAt(b, i)) continue;
    const r = randomUpto(jumbling.rs, 4);
    if (r) turns.push(i, [1, 2, -1][r - 1]);
  }
  return { turn: turns };
}

/** Whether the view scrolls: the sides meet round the grid's edge, and some
 * side there is open, without which the board plays as a bounded one. */
function scrolls<C>(module: FillModule<C>, b: FillBoard<C>): boolean {
  if (!wrapsOf(module, b.dealt)) return false;
  const walls = wallsOf(module, b);
  return walls.some((w, i) => (i < b.w && !(w & U)) || (i % b.w === 0 && !(w & L)));
}

/** A modified arrow moves the view one square: Shift scrolls its origin and
 * Ctrl moves its source. */
function moveView<C>(
  b: FillBoard<C>,
  ui: FillUi,
  dir: number,
  { shift, ctrl, wraps }: { shift: boolean; ctrl: boolean; wraps: boolean },
): UiUpdate | null {
  // Scrolling is meaningless on a board that does not wrap.
  if (shift && !wraps) return null;
  let view = turnedView(ui);
  if (shift)
    view = { ...view, origin: offset(view.origin.x, view.origin.y, dir, b.w, b.h) };
  if (ctrl) {
    const s = view.source;
    const o = offset(s % b.w, Math.floor(s / b.w), dir, b.w, b.h);
    view = { ...view, source: index(b, o) };
  }
  turningUi.of(ui).view = view;
  return UI_UPDATE;
}

function interpreted<C, Draw extends FillDrawState>(
  cx: TurningCx<C, Draw>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: Draw,
  p: Point,
  rawButton: number,
): Edit | UiUpdate | null {
  const button = stripModifiers(rawButton);
  const wraps = scrolls(cx.module, b);
  const selecting = button === CURSOR_SELECT || button === CURSOR_SELECT2;
  const slot = turningUi.of(ui);

  if (button === PENCIL_MODE_BUTTON) {
    ui.pencilMode = !ui.pencilMode;
    ui.pin = null;
    return UI_UPDATE;
  }
  if (isKey(button, KEY_SOURCE)) {
    slot.placingSource = !slot.placingSource;
    ui.pin = null;
    return UI_UPDATE;
  }
  if (slot.placingSource) {
    const placed = placeSource(b, ui, ds, p, button);
    if (placed !== null) return placed;
  }
  if (slot.scroll && (isMouseDrag(button) || isMouseRelease(button)))
    return scrollDrag(b, ui, ds, p, button);
  if (wraps && isMouseDown(button) && pressed(b, ui, ds, p) === null) {
    slot.scroll = { at: p, origin: slot.view.origin };
    return UI_UPDATE;
  }
  if (ui.pencilMode && (button === LEFT_BUTTON || button === RIGHT_BUTTON || selecting))
    return noteInput(cx, b, ui, ds, p, button);
  if (ui.pencilMode && isMouseDrag(button)) return sweepTo(cx.noteVerbs, b, ui, ds, p);
  // Escape lets go of a picked square; the erase keys are not a cancel here.
  if (isCancelKey(button) && !isEraseKey(button) && (ui.pin ?? null) !== null) {
    ui.pin = null;
    return UI_UPDATE;
  }

  // Shift scrolls, Ctrl moves the source, both together do both. All are the
  // view's; a bare arrow moves the cursor.
  const shift = (rawButton & MOD_SHFT) !== 0;
  const ctrl = (rawButton & MOD_CTRL) !== 0;
  if (isCursorMove(button) && (shift || ctrl))
    return moveView(b, ui, arrowDir(button), { shift, ctrl, wraps });

  if (isKey(button, KEY_JUMBLE)) return jumble(cx.jumbling, b);
  return interpretTargetVerbs(cx.targetVerbs, b, ui, ds, p, rawButton);
}

/** How many of the wired squares are lit, and what Source mode waits for. */
function statusOf<C>(module: FillModule<C>, b: FillBoard<C>, ui: FillUi): string {
  const { source } = turnedView(ui);
  const wires = turnedOf(b).tiles.map((t) => t & 0xf);
  let counter = "";
  // Omitted where the source's square is empty, which would read 1.
  if (wires[source]) {
    const active = computeActive(
      { w: b.w, h: b.h, tiles: wires, barriers: wallsOf(module, b) },
      { x: source % b.w, y: Math.floor(source / b.w) },
      1,
    );
    const lit = active.reduce((n, a) => n + a, 0);
    const wired = wires.reduce((n, t) => n + (t ? 1 : 0), 0);
    if (lit < wired) counter = `Active: ${lit}/${wired}`;
  }
  return turningUi.of(ui).placingSource
    ? `Tap a square to light the network from it. ${counter}`.trimEnd()
    : counter;
}

/*
 * A turn is a tap or a long press on the square (a half turn two taps), a
 * lock a notes-mode tap in its middle, and a note a notes-mode tap by its
 * side. Notes mode is switched for the step and back after, and so is Source
 * mode, which would take the tap for itself.
 */
function gestureOf<C, Draw extends FillDrawState>(
  { module, targetVerbs }: TurningCx<C, Draw>,
  { b, ui, ds }: { readonly b: FillBoard<C>; readonly ui: FillUi; readonly ds: Draw },
  move: Edit,
): PointerAction[] {
  const [halfTurn, lock] = targetVerbs.keyOnly ?? [];
  const at = (i: number) => ({ x: i % b.w, y: Math.floor(i / b.w) });
  const inNotes = (out: PointerAction[]) =>
    ui.pencilMode ? out : [key(PENCIL_MODE_BUTTON), ...out, key(PENCIL_MODE_BUTTON)];
  let out: PointerAction[];
  if (move.turn !== undefined) {
    const [i, by] = move.turn;
    out =
      by === 2
        ? routeGesture(targetVerbs, halfTurn, { state: b, ds, ui }, [at(i)])
        : verbGesture(
            targetVerbs,
            { state: b, ds, ui },
            [at(i)],
            by === 1 ? "primary" : "secondary",
          );
    if (ui.pencilMode) out = [key(PENCIL_MODE_BUTTON), ...out, key(PENCIL_MODE_BUTTON)];
  } else if (move.lock !== undefined) {
    out = routeGesture(targetVerbs, lock, { state: b, ds, ui }, [at(move.lock[0])], {
      notesOn: ui.pencilMode ?? false,
    });
  } else if (move.set !== undefined) {
    const [e, value] = move.set;
    const g = geometryOfBoard(module, b);
    const [fx, fy] = g.edgeSide[e] === R ? [0.9, 0.5] : [0.5, 0.9];
    // A tap on the note the side holds clears it.
    const noted = value === 0 ? b.values[e] : value;
    out = inNotes([
      click(
        pointOf(b, ui, ds, at(g.edgeSquare[e]), fx, fy),
        noted === WIRE ? "primary" : "secondary",
      ),
    ]);
  } else {
    throw new Error(`turning: a hint never asks for ${JSON.stringify(move)}`);
  }
  return turningUi.of(ui).placingSource
    ? [key(KEY_SOURCE), ...out, key(KEY_SOURCE)]
    : out;
}
