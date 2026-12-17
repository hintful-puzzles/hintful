/**
 * The pointer on a board whose squares are marked beside its lines
 * (`play.squares`). A left drag from a square holding a line draws along the
 * edges it crosses, the edges' sweep; any other drag marks squares along the
 * row or column it keeps to, each that held what the first held. A press
 * that leaves neither way is a click, on release, on what it aimed at. The
 * square pressed decides which drag it is, never where in it the press
 * landed. Upstream tracks.c's two drags.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  endDrag,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  moveDrag,
  newDrag,
  RIGHT_BUTTON,
  startDrag,
  stripModifiers,
} from "../input/pointer.ts";
import {
  beginSweep,
  buttonVerb,
  endSweep,
  pressTarget,
  sweepOpen,
  sweepTo,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { Clues, FillBoard, FillModule } from "./board.ts";
import { squareAtPoint } from "./edge-target.ts";
import type { Edit } from "./edit.ts";
import { holdsLine } from "./line-room.ts";
import type { FillPlay, FillUi } from "./play.ts";

/** A press on the board, until its release. */
export interface SquarePress {
  /** Where it was pressed, in pixels, and the square it fell in. */
  readonly at: Point;
  readonly square: number;
  /** Whether its drag draws lines, else marks squares. */
  readonly draws: boolean;
}

export interface SquareDragInput<C, D> {
  /** What the pointer does, or `"pass"` where the event is not its. */
  interpret(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
  /** The squares releasing the drag where it is now would mark, `null` where
   * none. */
  pending(b: FillBoard<C>, ui: FillUi): Edit | null;
}

/** The Controls paragraph's sentences about the two drags. */
export const SQUARE_DRAG_SAYS =
  "Drag from a square that already holds a line, through the squares beside " +
  "it, to draw a line across every edge you cross, or, when the first edge " +
  "has one, to take them away. Any other drag, and every right-drag, marks " +
  "the squares along a row or column as its button marks the first.";

export function squareDrag<C extends Clues<C>, D extends { readonly tileSize: number }>(
  module: FillModule<C>,
  play: FillPlay,
  verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>,
  /** What the right button aims at, from the pointer's pixel. */
  secondaryAim: (b: FillBoard<C>, ds: D, p: Point) => Point,
  origin: (tileSize: number, board: FillBoard<C>) => number,
): SquareDragInput<C, D> {
  const cx: SquareCx<C, D> = {
    module,
    line: play.primary as number,
    verbs,
    secondaryAim,
    origin,
  };
  return {
    interpret: (b, ui, ds, p, raw) => interpret(cx, { b, ui, ds }, p, raw),
    pending: (b, ui) => pending(cx, b, ui),
  };
}

/** What the square drag reads: the board's module, the value of a line, the
 * target verbs, where the right button aims, and where the board is drawn. */
interface SquareCx<C, D> {
  readonly module: FillModule<C>;
  readonly line: number;
  readonly verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>;
  readonly secondaryAim: (b: FillBoard<C>, ds: D, p: Point) => Point;
  readonly origin: (tileSize: number, board: FillBoard<C>) => number;
}

/** The board an input lands on, the `Ui` it changes, and the drawing. */
interface Scene<C, D> {
  readonly b: FillBoard<C>;
  readonly ui: FillUi;
  readonly ds: D;
}

/** A drag's pixel and its press, and whether it is the release. */
interface Dragged {
  readonly p: Point;
  readonly press: SquarePress;
  readonly released: boolean;
}

/** The middle of square `s` on the half grid, which a verb targets. */
const target = <C>(b: FillBoard<C>, s: number): Point => ({
  x: 2 * (s % b.w) + 1,
  y: 2 * Math.floor(s / b.w) + 1,
});

/** The square pixel `p` is in, `-1` off the board. */
function squareOf<C, D extends { readonly tileSize: number }>(
  cx: SquareCx<C, D>,
  { b, ds }: Scene<C, D>,
  p: Point,
): number {
  const o = cx.origin(ds.tileSize, b);
  const x = fromCoord(p.x, ds.tileSize, o);
  const y = fromCoord(p.y, ds.tileSize, o);
  return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x;
}

/** The press's click: its button's verb on what it aimed at. */
function click<C, D>(
  { verbs, secondaryAim }: SquareCx<C, D>,
  { b, ui, ds }: Scene<C, D>,
  press: SquarePress,
  button: number,
): Edit | UiUpdate {
  const p = button === RIGHT_BUTTON ? secondaryAim(b, ds, press.at) : press.at;
  const t = verbs.geometry.pointerTarget(b, ds, p, ui);
  const made = t === null ? null : buttonVerb(verbs, button)?.apply(b, t, ui);
  return made ?? UI_UPDATE;
}

/** The first edge the drag from the press to `p` crosses that the line's
 * verb takes, sampled along the way so a fast drag misses none. */
function crossed<C, D>(
  { verbs }: SquareCx<C, D>,
  { b, ui, ds }: Scene<C, D>,
  from: Point,
  p: Point,
): { edge: Point; at: Point; move: Edit } | null {
  const { sweep, geometry, primary } = verbs;
  if (sweep?.within === undefined || sweep.middle === undefined) return null;
  const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 3));
  for (let i = 1; i <= steps; i++) {
    const at = {
      x: from.x + ((p.x - from.x) * i) / steps,
      y: from.y + ((p.y - from.y) * i) / steps,
    };
    const edge = geometry.pointerTarget(b, ds, at, ui);
    if (edge === null || squareAtPoint(b.w, edge) >= 0) continue;
    const mid = sweep.middle(ds, b, edge);
    if (Math.hypot(at.x - mid.x, at.y - mid.y) > sweep.within(ds, b, edge)) continue;
    const move = primary.apply(b, edge, ui);
    if (move !== null && move !== UI_UPDATE) return { edge, at, move };
  }
  return null;
}

function pending<C, D>(
  { verbs }: SquareCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
): Edit | null {
  const press = ui.squarePress ?? null;
  const drag = ui.drag;
  if (press === null || press.draws || drag === undefined || !drag.live) return null;
  const { sx, sy, ex, ey } = drag;
  if (sx === ex && sy === ey) return null;
  const verb = buttonVerb(verbs, ui.dragButton);
  if (verb === null) return null;
  const held = b.squares?.[sy * b.w + sx];
  const square: number[] = [];
  for (let y = Math.min(sy, ey); y <= Math.max(sy, ey); y++)
    for (let x = Math.min(sx, ex); x <= Math.max(sx, ex); x++) {
      const s = y * b.w + x;
      if (b.squares?.[s] !== held) continue;
      const made = verb.apply(b, target(b, s), ui);
      if (made !== null && made !== UI_UPDATE) square.push(...(made.square ?? []));
    }
  return square.length === 0 ? null : { square };
}

function interpret<C extends Clues<C>, D extends { readonly tileSize: number }>(
  cx: SquareCx<C, D>,
  scene: Scene<C, D>,
  p: Point,
  raw: number,
): Edit | UiUpdate | null | "pass" {
  const { ui } = scene;
  const button = stripModifiers(raw);
  if (isMouseDown(button)) return pressed(cx, scene, p, button);
  if (!(isMouseDrag(button) || isMouseRelease(button))) return "pass";
  const press = ui.squarePress ?? null;
  if (press === null) return "pass";
  const released = isMouseRelease(button);
  if (released) ui.squarePress = null;
  return press.draws
    ? drawing(cx, scene, { p, press, released })
    : spanning(cx, scene, { p, press, released });
}

/** A press on a square: one holding a line draws from it, and any other
 * starts a span of like squares along its row or column. */
function pressed<C extends Clues<C>, D extends { readonly tileSize: number }>(
  cx: SquareCx<C, D>,
  scene: Scene<C, D>,
  p: Point,
  button: number,
): UiUpdate | "pass" {
  const { b, ui, ds } = scene;
  const { verbs, secondaryAim } = cx;
  if (button !== LEFT_BUTTON && button !== RIGHT_BUTTON) return "pass";
  const s = squareOf(cx, scene, p);
  if (s < 0) return "pass";
  const draws =
    button === LEFT_BUTTON &&
    (b.squares?.[s] === cx.line || holdsLine(cx.module, b, s));
  ui.squarePress = { at: p, square: s, draws };
  ui.dragButton = button;
  ui.drag ??= newDrag();
  if (draws) endDrag(ui.drag);
  else startDrag(ui.drag, s % b.w, Math.floor(s / b.w));
  const aimed = verbs.geometry.pointerTarget(
    b,
    ds,
    button === RIGHT_BUTTON ? secondaryAim(b, ds, p) : p,
    ui,
  );
  ui.cursor.visible = false;
  if (aimed !== null) pressTarget(verbs, ui, aimed);
  return UI_UPDATE;
}

/** A drag from a square holding a line: it draws the line along the edges it
 * crosses, and released where it began, it is a click. */
function drawing<C, D extends { readonly tileSize: number }>(
  cx: SquareCx<C, D>,
  scene: Scene<C, D>,
  { p, press, released }: Dragged,
): Edit | UiUpdate | null {
  const { b, ui, ds } = scene;
  if (!released) {
    if (sweepOpen(ui)) return sweepTo(cx.verbs, b, ui, ds, p) ?? UI_UPDATE;
    const first = crossed(cx, scene, press.at, p);
    if (first === null) return UI_UPDATE;
    const opened = { button: LEFT_BUTTON, at: first.at, applied: true };
    beginSweep(cx.verbs, b, ui, first.edge, opened);
    return first.move;
  }
  // A drag that drew made its moves as it went.
  if (endSweep(ui)) return UI_UPDATE;
  return squareOf(cx, scene, p) === press.square
    ? click(cx, scene, press, ui.dragButton)
    : UI_UPDATE;
}

/** A drag from any other square: it spans the like squares along the start's
 * row or column, and the release marks them all; released where it began, it
 * is a click. */
function spanning<C, D extends { readonly tileSize: number }>(
  cx: SquareCx<C, D>,
  scene: Scene<C, D>,
  { p, press, released }: Dragged,
): Edit | UiUpdate | null {
  const { b, ui, ds } = scene;
  const drag = ui.drag;
  // The engine ends a drag the board changed under.
  if (drag === undefined || !drag.live) return UI_UPDATE;
  const o = cx.origin(ds.tileSize, b);
  const x = fromCoord(p.x, ds.tileSize, o);
  const y = fromCoord(p.y, ds.tileSize, o);
  // Off the start's row and column, the drag keeps its last extent, so a
  // finger wandering off the board loses nothing.
  if (y === drag.sy) moveDrag(drag, Math.max(0, Math.min(b.w - 1, x)), y);
  else if (x === drag.sx) moveDrag(drag, x, Math.max(0, Math.min(b.h - 1, y)));
  if (!released) return UI_UPDATE;
  const moved = drag.sx !== drag.ex || drag.sy !== drag.ey;
  const made = moved ? pending(cx, b, { ...ui, squarePress: press }) : null;
  endDrag(drag);
  if (moved) return made ?? UI_UPDATE;
  return squareOf(cx, scene, p) === press.square
    ? click(cx, scene, press, ui.dragButton)
    : UI_UPDATE;
}
