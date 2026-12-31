/**
 * The input of a planning game whose points are put anywhere: a point is
 * dragged and let go, or picked out by the keyboard's cursor, picked up,
 * moved and put down. A drop writes the pixel it landed on, or with the snap
 * preference the middle of a cell of a grid as fine as the points are many,
 * held inside the frame.
 */

import { type GamePref, UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_SHFT,
  stripModifiers,
} from "../input/pointer.ts";
import {
  extentOf,
  GRAB_RADIUS,
  POINT_MARGIN,
  pixelOf,
  pointsOf,
  type Rational,
} from "../points/points.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { binderOf, type NamedMove, namedMove } from "./named-move.ts";
import type { PointsDraw, PointsDrawState, PointsStep } from "./points-draw.ts";
import type { Layers } from "./position-runtime.ts";
import { gestureSlot } from "./slot.ts";

/** The move `puts`, which takes the point on its binder `point` to the place
 * its binders `at` give, as `x`, `y` and the denominator they share. `does` is
 * what it does, as the controls say it, and `snap` the player's preference to
 * put a point on a grid alone. */
export interface PointGesture {
  readonly puts: string;
  readonly point: string;
  readonly at: readonly [string, string, string];
  readonly does: string;
  readonly snap?: { readonly kw: string; readonly name: string };
}

/** The move that puts a point: made of the point and its place, and read back
 * from a move, `null` where the move is another. */
export interface PointMove {
  make<M extends NamedMove>(point: number, to: Rational): M;
  read(m: object): PointsStep | null;
}

export const pointMove = ({ puts, point, at: [x, y, d] }: PointGesture): PointMove => ({
  make: (i, to) => namedMove(puts, { [point]: i, [x]: to.x, [y]: to.y, [d]: to.d }),
  read(m) {
    if (!("move" in m) || m.move !== puts) return null;
    const of = (name: string) => binderOf(m, name);
    return { point: of(point), to: { x: of(x), y: of(y), d: of(d) } };
  },
});

/** What the player has in hand on a board of points. */
interface PointsUi {
  /** The point held, or -1. */
  held: number;
  /** The point the cursor is on, or -1: never while one is held. */
  cursor: number;
  /** Where the held point is, not yet put down. */
  at: Rational;
  /** Whether the drop just made was one the board had drawn, so the point is
   * where it is shown and does not glide there. */
  dropped: boolean;
  /** The preferences: to put a point on the grid alone, to see crossed lines, to
   * see each point's number. */
  snap: boolean;
  crossed: boolean;
  numbers: boolean;
}

export const POINTS = gestureSlot<PointsUi>("points");

/** Where a drop at pixel `(x, y)` puts a point on a square of side `extent`
 * drawn at `ts` a unit: held inside the frame, then rounded, since a pointer's
 * pixels may be fractions and the coordinates are whole. */
export function droppedAt(extent: number, ts: number, x: number, y: number): Rational {
  const size = extent * ts;
  const held = (v: number) =>
    Math.round(Math.max(POINT_MARGIN, Math.min(size - POINT_MARGIN, v)));
  return { x: held(x), y: held(y), d: ts };
}

/** The cell of a snap grid of `n - 1` a side that pixel `(x, y)` is in, as
 * the coordinates of its middle. */
export function snappedAt(
  extent: number,
  ts: number,
  n: number,
  x: number,
  y: number,
): Rational {
  const dropped = droppedAt(extent, ts, x, y);
  const cells = n - 1;
  const cell = (v: number) => Math.trunc((cells * v) / (extent * ts));
  return {
    x: (cell(dropped.x) * 2 + 1) * extent,
    y: (cell(dropped.y) * 2 + 1) * extent,
    d: cells * 2,
  };
}

/** The held point taken to pixel `(x, y)`. */
function carry(
  draw: PointsDraw["points"],
  s: { readonly board: { readonly w: number } },
  ui: PositionUi,
  { tileSize }: { readonly tileSize: number },
  x: number,
  y: number,
): void {
  const extent = extentOf(s.board.w, draw.density);
  const held = POINTS.of(ui);
  held.at = held.snap
    ? snappedAt(extent, tileSize, s.board.w, x, y)
    : droppedAt(extent, tileSize, x, y);
}

/** An arrow pressed: a held point stepped, or the cursor moved to another. */
function arrow<P extends Layers, B>(
  draw: PointsDraw["points"],
  s: PositionState<P, B>,
  ui: PositionUi,
  ds: { readonly tileSize: number },
  button: number,
): UiUpdate | null {
  const held = POINTS.of(ui);
  if (held.held >= 0) {
    // A held point goes half a tile.
    const step = Math.trunc(ds.tileSize / 2);
    const [dx, dy] = DELTA[button];
    const from = pixelOf(held.at, ds.tileSize);
    carry(draw, s, ui, ds, from.x + dx * step, from.y + dy * step);
    return UI_UPDATE;
  }
  // The nearest point within a quarter turn of the arrow's way.
  const shown = held.cursor >= 0;
  if (!shown) held.cursor = 0;
  const best = nearestToward(pointsOf(s.position, draw.at), held.cursor, button);
  if (best >= 0) {
    held.cursor = best;
    return UI_UPDATE;
  }
  // Nothing lies that way, and the press still showed a hidden cursor.
  return shown ? null : UI_UPDATE;
}

const UNHELD: PointsUi = {
  held: -1,
  cursor: -1,
  at: { x: 0, y: 0, d: 1 },
  dropped: false,
  snap: false,
  crossed: false,
  numbers: false,
};

/** The input of a game played by `gesture` on the board `draw` describes. */
export function pointsInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  Ds extends { readonly tileSize: number },
>(gesture: PointGesture, { points: draw }: PointsDraw) {
  type State = PositionState<P, B>;
  const { make } = pointMove(gesture);

  const pointsIn = (s: State): Rational[] => pointsOf(s.position, draw.at);
  /** The move that puts point `i` at `to`. */
  const put = (i: number, to: Rational) => make<M>(i, to);

  /** Puts the held point down, the cursor staying on it where `stay`. */
  const putDown = (ui: PositionUi, ds: Ds, to: Rational, stay: boolean): M => {
    const held = POINTS.of(ui);
    const i = held.held;
    held.cursor = stay ? i : -1;
    held.held = -1;
    held.dropped = (ds as unknown as PointsDrawState).last?.held === i;
    return put(i, to);
  };

  return {
    prefs: pointsPrefs(gesture, draw),
    newUi: (): PositionUi =>
      POINTS.start({}, { ...UNHELD, crossed: draw.crossed?.default === true }),
    // A move, Undo and Redo each let go of the held point. A drop the board
    // had drawn is already where it goes.
    changedState(ui: PositionUi): void {
      const held = POINTS.of(ui);
      held.held = -1;
      ui.settled = held.dropped;
      held.dropped = false;
    },
    interpretMove(
      s: State,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      button: number,
    ): PositionMove<M> | UiUpdate | null {
      const held = POINTS.of(ui);
      const { x, y } = p;
      if (button === LEFT_BUTTON) {
        const i = under(pointsIn(s), ds.tileSize, x, y);
        if (i < 0) return null;
        held.held = i;
        held.cursor = -1;
        carry(draw, s, ui, ds, x, y);
        return UI_UPDATE;
      }
      if (button === LEFT_DRAG || button === LEFT_RELEASE) {
        if (held.held < 0) return null;
        if (button === LEFT_DRAG) {
          carry(draw, s, ui, ds, x, y);
          return UI_UPDATE;
        }
        // A drop off the board lands where the frame holds it.
        return putDown(ui, ds, held.at, false);
      }
      if (isCursorMove(button)) return arrow(draw, s, ui, ds, button);
      if (button === CURSOR_SELECT) {
        const to = selectAt(pointsIn(s), held, ds.tileSize);
        return to === null ? UI_UPDATE : putDown(ui, ds, to, true);
      }
      const base = stripModifiers(button);
      if (base === CURSOR_SELECT2) {
        if (held.held >= 0) return null;
        cycleCursor(held, s.board.w, button & MOD_SHFT ? -1 : 1);
        return UI_UPDATE;
      }
      return null;
    },
    /** The held point, where it is held, or else the cursor's. */
    keysActAt(s: State, ui: PositionUi, { tileSize }: Ds): Point | null {
      const held = POINTS.of(ui);
      const p = held.held >= 0 ? held.at : pointsIn(s)[held.cursor];
      return p === undefined ? null : pixelOf(p, tileSize);
    },
  };
}

/** Each arrow's step along the two axes. */
const DELTA: Readonly<Record<number, readonly [number, number]>> = {
  [CURSOR_UP]: [0, -1],
  [CURSOR_DOWN]: [0, 1],
  [CURSOR_LEFT]: [-1, 0],
  [CURSOR_RIGHT]: [1, 0],
};

/** Whether `(dx, dy)`, `y` growing downward, is within an eighth of a turn
 * either side of the arrow's way (upstream untangle.c). */
function towards(button: number, dx: number, dy: number): boolean {
  const [ux, uy] = DELTA[button];
  return ux === 0 ? uy * dy >= Math.abs(dx) : ux * dx >= Math.abs(dy);
}

/** The preferences of a board of points: the snap, where `gesture` has one,
 * and the crossings and numbers, where `draw` shows them. */
function pointsPrefs(
  gesture: PointGesture,
  draw: PointsDraw["points"],
): GamePref<PositionUi>[] {
  return [
    ...(gesture.snap === undefined
      ? []
      : [
          {
            ...gesture.snap,
            type: "boolean" as const,
            get: (ui: PositionUi) => POINTS.of(ui).snap,
            set: (ui: PositionUi, v: boolean) => {
              POINTS.of(ui).snap = v;
            },
          },
        ]),
    ...(draw.crossed === undefined
      ? []
      : [
          {
            kw: draw.crossed.kw,
            name: draw.crossed.name,
            type: "boolean" as const,
            get: (ui: PositionUi) => POINTS.of(ui).crossed,
            set: (ui: PositionUi, v: boolean) => {
              POINTS.of(ui).crossed = v;
            },
          },
        ]),
    ...(draw.numbers === undefined
      ? []
      : [
          {
            kw: draw.numbers.kw,
            name: draw.numbers.name,
            type: "choices" as const,
            choices: [...draw.numbers.choices],
            get: (ui: PositionUi) => (POINTS.of(ui).numbers ? 1 : 0),
            set: (ui: PositionUi, v: number) => {
              POINTS.of(ui).numbers = v === 1;
            },
          },
        ]),
  ];
}

/** The nearest point to pixel `(x, y)` that is close enough to take, or
 * -1. */
function under(pts: readonly Rational[], ts: number, x: number, y: number): number {
  let best = -1;
  let bestd = GRAB_RADIUS * GRAB_RADIUS;
  for (const [i, p] of pts.entries()) {
    const middle = pixelOf(p, ts);
    const d = (middle.x - x) ** 2 + (middle.y - y) ** 2;
    if (d <= bestd && (best === -1 || d < bestd)) {
      best = i;
      bestd = d;
    }
  }
  return best;
}

/** The point nearest point `cursor` within a quarter turn of the arrow's
 * way, or -1. */
function nearestToward(
  pts: readonly Rational[],
  cursor: number,
  button: number,
): number {
  const here = pts[cursor];
  let best = -1;
  let bestd = 0;
  for (const [i, p] of pts.entries()) {
    const dx = p.x * here.d - here.x * p.d;
    const dy = p.y * here.d - here.y * p.d;
    if (i === cursor || (dx === 0 && dy === 0) || !towards(button, dx, dy)) continue;
    const d = (dx * dx + dy * dy) / (here.d * p.d) ** 2;
    if (best === -1 || d < bestd) {
      best = i;
      bestd = d;
    }
  }
  return best;
}

/** Enter on a board of points: the place a held point is put down, or
 * `null` where the key picked up the point under the cursor, or showed it. */
function selectAt(
  pts: readonly Rational[],
  held: PointsUi,
  ts: number,
): Rational | null {
  if (held.held >= 0) {
    // A point put down where it was picked up goes back as it was held, not
    // rounded to the pixel the pick-up read it at, so that the board is the
    // same board and no step of the history.
    const was = pts[held.held];
    const pixel = pixelOf(was, ts);
    const unmoved = held.at.d === ts && held.at.x === pixel.x && held.at.y === pixel.y;
    return unmoved ? was : held.at;
  }
  if (held.cursor < 0) {
    held.cursor = 0;
    return null;
  }
  held.held = held.cursor;
  held.cursor = -1;
  const pixel = pixelOf(pts[held.held], ts);
  held.at = { x: pixel.x, y: pixel.y, d: ts };
  return null;
}

/** The cursor moved `step` round the `n` points, or onto the first. */
function cycleCursor(held: PointsUi, n: number, step: number): void {
  held.cursor = held.cursor < 0 ? 0 : (held.cursor + step + n) % n;
}
