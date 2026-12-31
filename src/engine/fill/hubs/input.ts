/**
 * The input of a board of hubs (`play.hubs`): a press on a hub's square aims
 * by the direction from the hub's middle, so a click on a dot and a drag
 * toward the next hub are one gesture, and the release applies its button's
 * verb to the edge aimed at then. The keyboard cursor walks the dots' grid
 * of thirds, a hub every third place and its eight dots round it.
 */

import { fromCoord } from "../../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, type PointerAction } from "../../input/hint-gesture.ts";
import { OCTANTS, octantOf } from "../../input/octants.ts";
import {
  beginDrag,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  liveDrag,
  moveCursor,
  moveDrag,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  buttonVerb,
  ERASE_KEYS,
  interpretTargetVerbs,
  letterKey,
  pressTarget,
  rulingOut,
  type TargetGeometry,
  type TargetVerb,
  type TargetVerbs,
} from "../../input/target-verb.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { buttonsOf } from "../buttons/buttons.ts";
import { elementAtPoint, pointOfElement } from "../edge-target.ts";
import type { Edit } from "../edit.ts";
import { lineFits } from "../line-room.ts";
import { type FillPlay, type FillUi, isLineValue } from "../play.ts";
import { hubsUi } from "./ui.ts";

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

export interface HubsInput<D> {
  readonly targetVerbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>;
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The clicks that make a hint step's edges. */
  gesture(board: FillBoard, ui: FillUi, ds: D, move: Edit): PointerAction[];
}

/** The middle of the tile at place `v` along one axis. */
const middleOf = (v: number, ts: number): number => v * ts + Math.floor(ts / 2);

/** The hub a place on the grid of thirds belongs to, and the offset of its
 * dot, `(0, 0)` on the hub's own middle. */
function onThirds(t: Point): { hx: number; hy: number; ox: number; oy: number } {
  const hx = Math.floor((t.x + 1) / 3);
  const hy = Math.floor((t.y + 1) / 3);
  return { hx, hy, ox: t.x - 3 * hx, oy: t.y - 3 * hy };
}

/** The place of the dot a point on hub `(hx, hy)`'s square aims at, the one
 * toward the neighbor its direction from the middle is nearest, or `null`
 * close to the middle or toward no square. */
function aimed(
  b: FillBoard,
  ts: number,
  hx: number,
  hy: number,
  p: Point,
): Point | null {
  const dx = p.x - middleOf(hx, ts);
  const dy = p.y - middleOf(hy, ts);
  // A point that has not left the hub yet points nowhere in particular.
  if (dx * dx + dy * dy < (ts * ts) / 22) return null;
  const d = OCTANTS[octantOf(dx, dy)];
  const nx = hx + d.x;
  const ny = hy + d.y;
  if (nx < 0 || nx >= b.w || ny < 0 || ny >= b.h) return null;
  return { x: 3 * hx + d.x, y: 3 * hy + d.y };
}

/** Begin a drag from the hub pressed on; false where the press is off the
 * board. */
function pressHub<D extends Tiled>(
  targetVerbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>,
  b: FillBoard,
  ui: FillUi,
  { ts, p, button }: { ts: number; p: Point; button: number },
): boolean {
  const x = fromCoord(p.x, ts, 0);
  const y = fromCoord(p.y, ts, 0);
  if (x < 0 || x >= b.w || y < 0 || y >= b.h) return false;
  hubsUi.of(ui).drag = beginDrag({ from: y * b.w + x, to: -1 }, p, button);
  pressTarget(targetVerbs, ui, aimed(b, ts, x, y, p) ?? { x: 3 * x, y: 3 * y });
  return true;
}

function aimHub(
  b: FillBoard,
  ui: FillUi,
  ts: number,
  p: Point,
): typeof UI_UPDATE | null {
  const drag = liveDrag(hubsUi.of(ui).drag);
  if (drag === null) return null;
  moveDrag(drag, p.x, p.y);
  const sx = drag.of.from % b.w;
  const sy = Math.floor(drag.of.from / b.w);
  const at = aimed(b, ts, sx, sy, p);
  drag.of.to = at === null ? -1 : (at.y - 2 * sy) * b.w + at.x - 2 * sx;
  return UI_UPDATE;
}

/** A release, dragged or not, applies its button's verb to the edge it was
 * aiming at when it let go. */
function releaseHub<D extends Tiled>(
  targetVerbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>,
  b: FillBoard,
  ui: FillUi,
  button: number,
): Edit | typeof UI_UPDATE | null {
  const slot = hubsUi.of(ui);
  const held = slot.drag;
  slot.drag = null;
  if (held === null) return null;
  // One the engine ended applies nothing.
  if (!held.live || held.of.to < 0) return UI_UPDATE;
  const { from, to } = held.of;
  const sx = from % b.w;
  const sy = Math.floor(from / b.w);
  const dot = {
    x: 3 * sx + (to % b.w) - sx,
    y: 3 * sy + Math.floor(to / b.w) - sy,
  };
  return buttonVerb(targetVerbs, button)?.apply(b, dot, ui) ?? UI_UPDATE;
}

/** A target is a dot on the thirds of a square, the edge it points along. */
function hubGeometry<D extends Tiled>(): TargetGeometry<FillBoard, FillUi, D, Point> {
  return {
    noun: "dot",
    pointerTarget(b, ds, p) {
      const ts = ds.tileSize;
      const hx = fromCoord(p.x, ts, 0);
      const hy = fromCoord(p.y, ts, 0);
      if (hx < 0 || hx >= b.w || hy < 0 || hy >= b.h) return null;
      return aimed(b, ts, hx, hy, p);
    },
    pointAt(_b, ds, t) {
      // Past the middle and short of the square's side, along the dot's line.
      const ts = ds.tileSize;
      const { hx, hy, ox, oy } = onThirds(t);
      const r = (0.35 * ts) / Math.hypot(ox, oy);
      return {
        x: Math.round(middleOf(hx, ts) + r * ox),
        y: Math.round(middleOf(hy, ts) + r * oy),
      };
    },
    cursorTarget(_b, ui) {
      const { ox, oy } = onThirds(ui.cursor);
      return ox === 0 && oy === 0 ? null : { x: ui.cursor.x, y: ui.cursor.y };
    },
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = t.y;
    },
    moveCursor: (b, ui, button) =>
      moveCursor(ui.cursor, button, b.w * 3 - 2, b.h * 3 - 2),
  };
}

/** The clicks that make `move`, one an edge it changes. */
function hubClicks<D extends Tiled>(
  sp: GridSpace,
  geometry: ReturnType<typeof hubGeometry<D>>,
  secondary: number,
  {
    b,
    ui,
    ds,
    move,
  }: {
    readonly b: FillBoard;
    readonly ui: FillUi;
    readonly ds: D;
    readonly move: Edit;
  },
): PointerAction[] {
  const set = move.set ?? [];
  const out: PointerAction[] = [];
  for (let i = 0; i < set.length; i += 2) {
    const [e, v] = [set[i], set[i + 1]];
    // A click on what an edge holds would take it off.
    if (b.values[e] === v) continue;
    out.push(
      click(
        geometry.pointAt(b, ds, pointOfElement(sp, e), ui),
        v === secondary ? "secondary" : "primary",
      ),
    );
  }
  return out;
}

export function hubsInput<D extends Tiled>(
  module: FillModule,
  joined: FillPlay,
): HubsInput<D> {
  const play = buttonsOf(joined);
  const { primary, secondary, values } = play;

  type Verb = TargetVerb<FillBoard, FillUi, Point, Edit>;

  /** The edit giving the edge at `t` the value `to(v)` from `v`, or `null`
   * where it means nothing: a hole's edge, one a line crosses, a line past a
   * hub's number, or no change. */
  const setting =
    (to: (v: number) => number) =>
    (b: FillBoard, t: Point): Edit | null => {
      const sp = spaceOf(module, b);
      const e = elementAtPoint(sp, t);
      if (e < 0 || b.fixed[e]) return null;
      const x = sp.crossing[e];
      if (x >= 0 && isLineValue(play, b.values[x])) return null;
      const v = to(b.values[e]);
      if (v === b.values[e]) return null;
      if (v === primary && !lineFits(module, b, e)) return null;
      return { set: [e, v] };
    };
  const toggle = (value: number) => setting((v) => (v === 0 ? value : 0));

  const primaryVerb: Verb = {
    does:
      "draw a line from its hub to the hub it points at, or clear it if it " +
      "already holds a line or a mark",
    apply: toggle(primary),
  };
  const secondaryVerb: Verb = {
    does: "mark it as unused, or clear it if it already holds a line or a mark",
    apply: toggle(secondary),
  };

  const geometry = hubGeometry<D>();

  const targetVerbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit> = {
    geometry,
    primary: primaryVerb,
    secondary: rulingOut(secondaryVerb),
    keyOnly: [
      ...Object.entries(values).map(([k, pv]) => ({
        does: pv.does,
        keys: (typeof pv.key === "string" ? [pv.key] : pv.key).map(letterKey),
        apply: setting(() => Number(k)),
        pointer: {
          kind: "cycle" as const,
          button:
            Number(k) === secondary ? ("secondary" as const) : ("primary" as const),
        },
      })),
      {
        does: "clear it",
        keys: ERASE_KEYS,
        apply: setting(() => 0),
        pointer: { kind: "cycle", button: "primary" },
      },
    ],
  };

  return {
    targetVerbs,
    interpretMove(b, ui, ds, p, raw) {
      const button = stripModifiers(raw);
      const down = button === LEFT_BUTTON || button === RIGHT_BUTTON;
      if (down && !pressHub(targetVerbs, b, ui, { ts: ds.tileSize, p, button }))
        return null;
      if (down || button === LEFT_DRAG || button === RIGHT_DRAG)
        return aimHub(b, ui, ds.tileSize, p);
      if (button === LEFT_RELEASE || button === RIGHT_RELEASE)
        return releaseHub(targetVerbs, b, ui, button);
      return interpretTargetVerbs(targetVerbs, b, ui, ds, p, raw);
    },
    gesture: (b, ui, ds, move) =>
      hubClicks(spaceOf(module, b), geometry, secondary, { b, ui, ds, move }),
  };
}
