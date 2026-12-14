/**
 * The input of a board on a tiling (`tessellation.ts`), upstream Loopy's: a
 * press takes the nearest edge and a drag paints along the edges it passes;
 * the keyboard walks the dots (`input/dot-cursor.ts`); and resting the
 * pointer on a line lights every line joined to it. In notes mode a press
 * writes notes instead (`tiling-notes.ts`).
 */

import { type Grid, gridNearestEdge } from "../board/grid/index.ts";
import { type HintStep, UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  type DotCursor,
  farDot,
  newDotCursor,
  nextEdgeFor,
  walkEdge,
} from "../input/dot-cursor.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import {
  isCancelKey,
  isCursorMove,
  isEraseKey,
  MOD_SHFT,
  stripModifiers,
} from "../input/pointer.ts";
import {
  interpretTargetVerbs,
  rulingOut,
  type TargetGeometry,
  type TargetVerb,
  type TargetVerbs,
  verbClicks,
} from "../input/target-verb.ts";
import { type Clues, type FillBoard, spaceOf } from "./board.ts";
import { type ButtonPlay, buttonsOf, valueVerbs } from "./buttons.ts";
import { type Button, clickOf } from "./click.ts";
import type { Edit } from "./edit.ts";
import type { BornModule } from "./game.ts";
import type { FillHint, FiringFillHint, fillHint } from "./hint.ts";
import { applyMove, type FillMove } from "./notes.ts";
import { type FillUi, isLineValue } from "./play.ts";
import { aidedPress } from "./tiling-aid.ts";
import { tilingGridPoint, tilingPoint } from "./tiling-geometry.ts";
import { notesInput } from "./tiling-notes.ts";

interface Tiled {
  readonly tileSize: number;
}

const gridOf = <C>(b: FillBoard<C>): Grid => b.tiling as Grid;

/** The edge nearest pixel `p`, or `null` off the grid. */
function edgeAt(g: Grid, ts: number, p: Point): number | null {
  const { x, y } = tilingGridPoint(g, ts, p);
  return gridNearestEdge(g, x, y)?.index ?? null;
}

const cursorOf = (ui: FillUi): DotCursor => ui.dotCursor as DotCursor;

/** A target is an edge, by its index. */
const geometry: TargetGeometry<FillBoard<unknown>, FillUi, Tiled, number> = {
  noun: "edge",
  pointerTarget: (b, ds, p) => edgeAt(gridOf(b), ds.tileSize, p),
  pointAt(b, ds, e) {
    const g = gridOf(b);
    const { dot1, dot2 } = g.edges[e];
    return tilingPoint(g, ds.tileSize, (dot1.x + dot2.x) / 2, (dot1.y + dot2.y) / 2);
  },
  cursorTarget: (_, ui) => (cursorOf(ui).edge < 0 ? null : cursorOf(ui).edge),
  parkCursor(ui, e) {
    const cursor = cursorOf(ui);
    cursor.edge = e;
    cursor.arrow = 0;
    // The dot is moved by the next arrow key, which knows the grid.
    ui.parked = true;
  },
  moveCursor(b, ui, button) {
    const g = gridOf(b);
    const cursor = cursorOf(ui);
    reseat(g, ui);
    const dot = g.dots[cursor.dot];
    const e = walkEdge(dot, button);
    if (e === null) return false;
    cursor.dot = farDot(e, dot).index;
    cursor.edge = e.index;
    cursor.arrow = 0;
    ui.cursor.visible = true;
    return true;
  },
};

/** Puts the cursor's dot on its edge, where a press parked it elsewhere. */
function reseat(g: Grid, ui: FillUi): void {
  if (ui.parked !== true) return;
  ui.parked = false;
  const cursor = cursorOf(ui);
  const { dot1, dot2 } = g.edges[cursor.edge];
  if (dot1.index !== cursor.dot && dot2.index !== cursor.dot) cursor.dot = dot1.index;
}

export interface TilingInput<C extends object, D> {
  readonly targetVerbs: TargetVerbs<FillBoard<C>, FillUi, D, number, Edit>;
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  hover(board: FillBoard<C>, ui: FillUi, ds: D, p: Point | null): UiUpdate | null;
  /** The clicks that play a step's edges, one each, as many as the player's
   * aids leave. */
  gesture(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    move: Edit,
    step: HintStep<FillMove, FillHint, string>,
    keepTrack: ReturnType<typeof fillHint<C>>["hint"]["keepTrack"],
  ): PointerAction[];
  /** Sets up what a `Ui` holds for this board. */
  start(ui: FillUi, board: FillBoard<C>): void;
}

export function tilingInput<C extends Clues<C> & object, D extends Tiled>(
  module: BornModule<C>,
): TilingInput<C, D> {
  const play: ButtonPlay = buttonsOf(module.play);
  const click = clickOf(play);
  const setting =
    (to: (v: number) => number) =>
    (b: FillBoard<C>, e: number, ui: FillUi): Edit | null => {
      const v = to(b.values[e]);
      return b.fixed[e] || v === b.values[e]
        ? null
        : aidedPress(module, play, b, ui, e, v);
    };
  const notes =
    module.play?.noted === undefined
      ? null
      : notesInput<C, D>((b) => spaceOf(module, b));
  const clicking = (
    button: Button,
  ): TargetVerb<FillBoard<C>, FillUi, number, Edit> => ({
    does: click.does(button),
    apply: setting((v) => click.next(button, v)),
  });
  const targetVerbs: TargetVerbs<FillBoard<C>, FillUi, D, number, Edit> = {
    geometry: geometry as unknown as TargetGeometry<FillBoard<C>, FillUi, D, number>,
    primary: clicking("primary"),
    secondary: rulingOut(clicking("secondary")),
    keyOnly: valueVerbs<FillBoard<C>, number, Edit>(
      play,
      click,
      setting as unknown as (
        to: (v: number) => number,
      ) => (b: FillBoard<C>, e: number) => Edit | null,
    ),
    // An edge is taken near its middle, by its own length, since a tiling's
    // edges are not one size.
    sweep: {
      holds: (b, e) => b.values[e],
      within(ds, b, e) {
        const g = gridOf(b);
        const { dot1, dot2 } = g.edges[e];
        const from = tilingPoint(g, ds.tileSize, dot1.x, dot1.y);
        const to = tilingPoint(g, ds.tileSize, dot2.x, dot2.y);
        return Math.hypot(to.x - from.x, to.y - from.y) * 0.3;
      },
    },
  };
  return {
    targetVerbs,
    interpretMove(b, ui, ds, p, raw) {
      const g = gridOf(b);
      const button = stripModifiers(raw);
      const cursor = cursorOf(ui);
      const noted = notes?.interpret(b, ui, ds, p, raw) ?? "pass";
      if (noted !== "pass") return noted;
      if (isCursorMove(button) && raw & MOD_SHFT) {
        // Aim without moving, for the edges no walk can choose.
        reseat(g, ui);
        const e = nextEdgeFor(cursor, g.dots[cursor.dot], button);
        if (e === null) return null;
        cursor.edge = e.index;
        cursor.arrow = button;
        ui.cursor.visible = true;
        return UI_UPDATE;
      }
      if (isCancelKey(button) && !isEraseKey(button)) {
        if (!ui.cursor.visible) return null;
        ui.cursor.visible = false;
        return UI_UPDATE;
      }
      return interpretTargetVerbs(targetVerbs, b, ui, ds, p, raw);
    },
    hover(b, ui, ds, p) {
      const e = p === null ? null : edgeAt(gridOf(b), ds.tileSize, p);
      // Only a drawn line has a run to show.
      const next = e !== null && isLineValue(play, b.values[e]) ? e : -1;
      if (next === (ui.hoverEdge ?? -1)) return null;
      ui.hoverEdge = next;
      return UI_UPDATE;
    },
    gesture(b, ui, ds, move, step, keepTrack) {
      const wanted = new Map<number, number>();
      const set = move.set ?? [];
      for (let i = 0; i < set.length; i += 2) wanted.set(set[i], set[i + 1]);
      return verbClicks(
        targetVerbs,
        {
          executeMove: (s, m) => applyMove(module, s, m),
          keepTrack,
          settled: (s, e) => s.values[e] === wanted.get(e),
        },
        b,
        ui,
        ds,
        // A board of buttons keeps no notes, so its steps are the fill walk's.
        step as HintStep<FillMove, FiringFillHint, string>,
        [...wanted.keys()].filter((e) => b.values[e] !== wanted.get(e)),
      );
    },
    start(ui, b) {
      ui.dotCursor = newDotCursor(gridOf(b));
      ui.hoverEdge = -1;
      // The app reads a `Ui` with a pencil mode as one that takes notes.
      if (notes !== null)
        Object.assign(ui, { pencilMode: false, pin: null, noteDrag: null });
      delete ui.drag;
    },
  };
}

/** The drawn edges joined to edge `e`, itself among them; none where it is no
 * line. */
export function lineRun(g: Grid, e: number, lined: (e: number) => boolean): number[] {
  if (e < 0 || !lined(e)) return [];
  const run = new Set<number>([e]);
  const dots = [g.edges[e].dot1, g.edges[e].dot2];
  for (let dot = dots.pop(); dot !== undefined; dot = dots.pop())
    for (const next of dot.edges)
      if (lined(next.index) && !run.has(next.index)) {
        run.add(next.index);
        dots.push(next.dot1, next.dot2);
      }
  return [...run];
}
