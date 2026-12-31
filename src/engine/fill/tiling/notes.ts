/**
 * The notes of a board on a tiling (`play.noted`, upstream Loopy's and one of
 * this collection's): a **corner** note, of the angle between two edges side
 * by side at a dot, how many of the two are lines, and a **pair** note, that
 * any two edges are alike or opposed. Both are what the description's marks
 * narrow, so the ladder reads them as the player noted them (`marksOf`).
 *
 * Notes mode (the Marks key) turns a press to them: a tap notes the corner it
 * lands in and a drag from one edge to another notes their pair. From the
 * keyboard, Enter notes the corner clockwise of the cursor's edge and an erase
 * key clears it, and Space pins the edge, then pairs it with the next one.
 *
 * Which of the two angles between a corner's edges is meant is read off its
 * face, not off the direction a dot's edges run in, which is not the same on
 * every tiling, and a hat or a spectre has corners wider than a half turn.
 */

import type { Grid, GridDot, GridFace } from "../../board/grid/index.ts";
import { gridNearestEdge } from "../../board/grid/index.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { DotCursor } from "../../input/dot-cursor.ts";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  dragLeft,
  type GridDrag,
  hideCursor,
  isCancelKey,
  isEraseKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  liveDrag,
  moveDrag,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { listOf } from "../clues.ts";
import type { Edit } from "../edit.ts";
import { type FillUi, notesModeOf } from "../play.ts";
import { boardSlot } from "../state.ts";
import { tilingGridPoint, tilingOf } from "./geometry.ts";
import { tilingUi } from "./ui.ts";

export interface TilingNotes {
  /** For each angle the counts the player's note leaves open, a mask of 0, 1
   * and 2, 0 where there is none; `null` on a board that keeps none. */
  readonly corners: Uint8Array | null;
  /** The relation noted of each pair of edges, by `pairKey`; `null` on a
   * board that keeps none. */
  readonly pairs: ReadonlyMap<number, number> | null;
  /** The value the player marked each face with (`play.faces`), 0 for none,
   * on a board that marks them. */
  readonly faces?: Uint8Array;
}

export const tilingNoteSlot = boardSlot<TilingNotes>("tiling");

/** The counts a corner note leaves open, a mask of 0, 1 and 2: at least one
 * line, at most one, exactly one. 0 is no note. */
export const AT_LEAST_ONE = 0b110;
export const AT_MOST_ONE = 0b011;
export const EXACTLY_ONE = 0b010;

/** A corner note's states, in the order the left button goes round them. */
export const CORNER_NOTES: readonly number[] = [
  0,
  AT_LEAST_ONE,
  AT_MOST_ONE,
  EXACTLY_ONE,
];

/** What a pair note says: nothing, or the relation as the ladder numbers it. */
export const UNPAIRED = 0;
export const ALIKE = 1;
export const OPPOSED = 2;

/** A pair note's states, in the order the left button goes round them. */
export const PAIR_NOTES: readonly number[] = [UNPAIRED, ALIKE, OPPOSED];

/** A pair of edges as one number, the lower first, on a board of `n` edges. */
export const pairKey = (n: number, a: number, b: number): number =>
  Math.min(a, b) * n + Math.max(a, b);

/** The two edges of the pair `key`, the lower first. */
export const pairEnds = (n: number, key: number): [number, number] => [
  Math.floor(key / n),
  key % n,
];

/** A state one step round `cycle` from `was`, the way the button turns; an
 * erase key goes to the first, which is no note. */
function stepped(cycle: readonly number[], was: number, button: number): number | null {
  if (isEraseKey(button)) return cycle[0];
  const turn = button === LEFT_BUTTON ? 1 : button === RIGHT_BUTTON ? -1 : 0;
  if (turn === 0) return null;
  return cycle[(cycle.indexOf(was) + turn + cycle.length) % cycle.length];
}

const nextCorner = (was: number, button: number): number | null =>
  stepped(CORNER_NOTES, was, button);

const nextPair = (was: number, button: number): number | null =>
  stepped(PAIR_NOTES, was, button);

const TAU = 2 * Math.PI;

/** An angle folded into `[0, 2π)`. */
const folded = (a: number): number => ((a % TAU) + TAU) % TAU;

/** The direction of edge `e` away from its dot `dot`. */
function direction(g: Grid, dot: GridDot, e: number): number {
  const edge = g.edges[e];
  const far = edge.dot1 === dot ? edge.dot2 : edge.dot1;
  return Math.atan2(far.y - dot.y, far.x - dot.x);
}

/** Whether a grid point lies inside a face. */
function insideFace(f: GridFace, x: number, y: number): boolean {
  let inside = false;
  const n = f.dots.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = f.dots[i];
    const b = f.dots[j];
    if (a === null || b === null) continue;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/** Each angle's face, none for a corner of the outside of the board. */
const facesOf = new WeakMap<GridSpace, Map<number, number>>();

function faceOfCorner(g: Grid, sp: GridSpace, angle: number): GridFace | null {
  let faces = facesOf.get(sp);
  if (faces === undefined) {
    faces = new Map();
    for (const [f, angles] of sp.faceAngles.entries())
      for (const a of angles) faces.set(a, f);
    facesOf.set(sp, faces);
  }
  const f = faces.get(angle);
  return f === undefined ? null : g.faces[f];
}

/** A corner's angle: its dot, the direction of its first edge, and the signed
 * turn to its second, positive the way `Math.atan2` increases. */
export interface CornerArc {
  readonly dot: GridDot;
  readonly from: number;
  readonly sweep: number;
}

export function cornerArc(g: Grid, sp: GridSpace, angle: number): CornerArc {
  const dot = g.dots[sp.angleCell[angle]];
  const [first, second] = sp.angleEdges[angle];
  const from = direction(g, dot, first);
  const up = folded(direction(g, dot, second) - from);
  const face = faceOfCorner(g, sp, angle);
  // Of the two ways round, the one a point just off the dot along its middle
  // lies in the corner's face, or in no face at the dot, for the outside.
  const r = 1e-3 * g.tileSize;
  const x = dot.x + r * Math.cos(from + up / 2);
  const y = dot.y + r * Math.sin(from + up / 2);
  const inCorner =
    face !== null
      ? insideFace(face, x, y)
      : !dot.faces.some((f) => f !== null && insideFace(f, x, y));
  return { dot, from, sweep: inCorner ? up : up - TAU };
}

/** The corner a grid point falls in: the angle, round the dot nearest it,
 * between the two edges either side of it, which works at the rim too. `null`
 * well off the board, where no dot is within two tiles. */
export function cornerAt(g: Grid, sp: GridSpace, x: number, y: number): number | null {
  let best: GridDot | null = null;
  let distance = Number.POSITIVE_INFINITY;
  for (const d of g.dots) {
    const to = (d.x - x) ** 2 + (d.y - y) ** 2;
    if (to < distance) {
      best = d;
      distance = to;
    }
  }
  if (best === null || distance > (2 * g.tileSize) ** 2) return null;
  const theta = Math.atan2(y - best.y, x - best.x);
  const angles = sp.cellAngles[best.index];
  const within = angles.find((a) => {
    const { from, sweep } = cornerArc(g, sp, a);
    return sweep >= 0 ? folded(theta - from) < sweep : folded(from - theta) < -sweep;
  });
  // Only rounding at an edge's own direction lands in none.
  return within ?? angles[0] ?? null;
}

/** The corner Enter notes: at the cursor's dot, following its chosen edge
 * round the dot. `null` until an edge is chosen. */
export function cursorCorner(sp: GridSpace, cursor: DotCursor): number | null {
  const j = sp.cellEdges[cursor.dot].indexOf(cursor.edge);
  return j < 0 ? null : sp.cellAngles[cursor.dot][j];
}

/** The mark the board gives face `f` for good (`play.faces`' `given`), 0 where
 * it gives none. */
export function givenFace(
  module: Pick<FillModule, "play">,
  b: FillBoard,
  f: number,
): number {
  const given = module.play?.tiling?.faces?.given;
  if (given === undefined) return 0;
  return Math.max(0, listOf(b.dealt, given).valueAt[f]);
}

/** The face the mark's keys act on: the one between the cursor's edge and the
 * next round its dot, or the edge's other face where that is the outside.
 * `null` until an edge is chosen. */
export function cursorFace(g: Grid, sp: GridSpace, cursor: DotCursor): number | null {
  const angle = cursorCorner(sp, cursor);
  if (angle === null) return null;
  return faceOfCorner(g, sp, angle)?.index ?? sp.edgeFaces[cursor.edge][0] ?? null;
}

/** A press in notes mode until its release, which says whether it was a tap
 * on a corner or a drag between two edges. */
export type NoteDrag = GridDrag<{
  /** The edge it began on, `null` off the grid. */
  readonly from: number | null;
}>;

export interface NotesInput<D> {
  /** What `raw` does in the notes' own right, `"pass"` where the board's
   * verbs take it. */
  interpret(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
}

/** The note `button` leaves of corner `a`, `null` where it changes nothing. */
function corner(b: FillBoard, a: number, button: number): Edit | null {
  const { corners } = tilingNoteSlot.of(b);
  const was = corners?.[a] ?? 0;
  const next = corners === null ? null : nextCorner(was, button);
  return next === null || next === was ? null : { corner: [a, next] };
}

/** The note `button` leaves of the pair of edges `from` and `to`, `null` where
 * it changes nothing. */
function pair(b: FillBoard, from: number, to: number, button: number): Edit | null {
  const { pairs } = tilingNoteSlot.of(b);
  if (pairs === null || from === to) return null;
  const key = pairKey(b.values.length, from, to);
  const was = pairs.get(key) ?? UNPAIRED;
  const next = nextPair(was, button);
  return next === null || next === was ? null : { pair: [key, next] };
}

/** Takes `held` to the pointer at `p`, and gives it while it runs. */
function movedTo(held: NoteDrag, p: Point, ts: number): NoteDrag | null {
  const drag = liveDrag(held);
  if (drag === null) return null;
  moveDrag(drag, p.x, p.y);
  dragLeft(drag, p.x, p.y, ts / 2);
  return drag;
}

/** The edge nearest `p` on a board of tile size `ts`, or `null`. */
function edgeUnder(g: Grid, ts: number, p: Point): number | null {
  const at = tilingGridPoint(g, ts, p);
  return gridNearestEdge(g, at.x, at.y)?.index ?? null;
}

export function notesInput<D extends { readonly tileSize: number }>(
  spaceOfBoard: (b: FillBoard) => GridSpace,
): NotesInput<D> {
  const released = (b: FillBoard, ds: D, drag: NoteDrag | null): Edit | null => {
    if (drag === null) return null; // one the engine ended notes nothing
    const g = tilingOf(b);
    if (!drag.dragged) {
      const at = tilingGridPoint(g, ds.tileSize, { x: drag.sx, y: drag.sy });
      const a = cornerAt(g, spaceOfBoard(b), at.x, at.y);
      return a === null ? null : corner(b, a, drag.button);
    }
    const to = edgeUnder(g, ds.tileSize, { x: drag.ex, y: drag.ey });
    return drag.of.from === null || to === null
      ? null
      : pair(b, drag.of.from, to, drag.button);
  };
  /** Enter and Space at the cursor, or an erase key. A key that changes
   * nothing still shows the cursor. */
  const keyed = (b: FillBoard, ui: FillUi, button: number): Edit | UiUpdate | null => {
    const cursor = tilingUi.of(ui).dotCursor;
    const shown = ui.cursor.visible ? null : UI_UPDATE;
    ui.cursor.visible = true;
    // Nothing chosen yet.
    if (cursor.edge < 0) return shown;
    if (button === CURSOR_SELECT2) {
      const notes = notesModeOf(ui);
      const pinned = notes.pin;
      if (pinned === null || pinned === cursor.edge) {
        notes.pin = pinned === null ? cursor.edge : null;
        return UI_UPDATE;
      }
      notes.pin = null;
      return pair(b, pinned, cursor.edge, LEFT_BUTTON) ?? UI_UPDATE;
    }
    const a = cursorCorner(spaceOfBoard(b), cursor);
    const move =
      a === null ? null : corner(b, a, button === CURSOR_SELECT ? LEFT_BUTTON : button);
    return move ?? shown;
  };
  return {
    interpret(b, ui, ds, p, raw) {
      const button = stripModifiers(raw);
      const notes = notesModeOf(ui);
      if (button === PENCIL_MODE_BUTTON) {
        notes.on = !notes.on;
        notes.pin = null;
        tilingUi.of(ui).noteDrag = null;
        return UI_UPDATE;
      }
      const held = tilingUi.of(ui).noteDrag;
      // Whatever button the drag and release arrive as: a finger held before
      // dragging arrives as the right button, and the press said which way.
      if (held !== null && (isMouseDrag(button) || isMouseRelease(button))) {
        const drag = movedTo(held, p, ds.tileSize);
        if (isMouseDrag(button)) return UI_UPDATE;
        tilingUi.of(ui).noteDrag = null;
        return released(b, ds, drag) ?? UI_UPDATE;
      }
      if (!notes.on) return "pass";
      if (isMouseDown(button)) {
        hideCursor(ui.cursor);
        notes.pin = null;
        const from = edgeUnder(tilingOf(b), ds.tileSize, p);
        tilingUi.of(ui).noteDrag = beginDrag({ from }, p, button);
        return UI_UPDATE;
      }
      if (button === CURSOR_SELECT || button === CURSOR_SELECT2 || isEraseKey(button))
        return keyed(b, ui, button);
      // Escape lets a pinned edge go.
      if (isCancelKey(button) && notes.pin !== null) {
        notes.pin = null;
        return UI_UPDATE;
      }
      return "pass";
    },
  };
}
