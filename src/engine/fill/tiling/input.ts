/**
 * The input of a board on a tiling (`tessellation.ts`), upstream Loopy's: a
 * press takes the nearest edge and a drag paints along the edges it passes;
 * the keyboard walks the dots (`input/dot-cursor.ts`); and resting the
 * pointer on a line lights every line joined to it. In notes mode a press
 * writes notes instead (`notes.ts`).
 */

import { type Grid, gridNearestEdge } from "../../board/grid/index.ts";
import { type HintStep, UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  type DotCursor,
  farDot,
  newDotCursor,
  nextEdgeFor,
  walkEdge,
} from "../../input/dot-cursor.ts";
import {
  drag,
  key,
  type PointerAction,
  click as tap,
} from "../../input/hint-gesture.ts";
import {
  isCancelKey,
  isCursorMove,
  isEraseKey,
  MOD_SHFT,
  PENCIL_MODE_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  interpretTargetVerbs,
  type KeyOnlyVerb,
  letterKey,
  rulingOut,
  type TargetGeometry,
  type TargetVerb,
  type TargetVerbs,
  verbClicks,
} from "../../input/target-verb.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import { type ButtonPlay, buttonsOf, valueVerbs } from "../buttons/buttons.ts";
import type { Edit } from "../edit.ts";
import type { BornModule } from "../game.ts";
import type { FiringFillHint } from "../hint/described-firing-hint.ts";
import type { FillHint, fillHint } from "../hint.ts";
import { applyMove, type FillMove } from "../notes.ts";
import { type FillUi, isLineValue } from "../play.ts";
import { type Button, clickOf } from "../square-click.ts";
import { aidedPress } from "./aid.ts";
import { faceMiddles, faceNear, tilingGridPoint, tilingPoint } from "./geometry.ts";
import {
  CORNER_NOTES,
  cornerArc,
  cursorFace,
  givenFace,
  notesInput,
  PAIR_NOTES,
  pairEnds,
  tilingNoteSlot,
} from "./notes.ts";
import { tilingUi } from "./ui.ts";

interface Tiled {
  readonly tileSize: number;
}

const gridOf = (b: FillBoard): Grid => b.tiling as Grid;

/** How a note going round `cycle` gets from `was` to `want`, the shorter way:
 * the left button goes forward and the right back. */
function turns(
  cycle: readonly number[],
  was: number,
  want: number,
): { button: "primary" | "secondary"; times: number } {
  const forward =
    (cycle.indexOf(want) - cycle.indexOf(was) + cycle.length) % cycle.length;
  return forward <= cycle.length / 2
    ? { button: "primary", times: forward }
    : { button: "secondary", times: cycle.length - forward };
}

/** A pixel inside the corner `angle`, near enough its dot to be read as it. */
function cornerPoint(g: Grid, sp: GridSpace, ts: number, angle: number): Point {
  const { dot, from, sweep } = cornerArc(g, sp, angle);
  const shortest = Math.min(
    ...dot.edges.map((e) => Math.hypot(e.dot1.x - e.dot2.x, e.dot1.y - e.dot2.y)),
  );
  const r = 0.3 * Math.min(g.tileSize, shortest);
  return tilingPoint(
    g,
    ts,
    dot.x + r * Math.cos(from + sweep / 2),
    dot.y + r * Math.sin(from + sweep / 2),
  );
}

/** The marks a board of `module` puts on its faces (`play.faces`), or `null`. */
const facesOf = (module: BornModule) => module.play?.tiling?.faces ?? null;

/** A target is an edge, by its index, or a face where faces are marked, by its
 * index past the edges'. */
const faceTarget = (g: Grid, f: number): number => g.numEdges + f;

/** The face target `t` is, `-1` where it is an edge. */
const faceOf = (g: Grid, t: number): number => (t < g.numEdges ? -1 : t - g.numEdges);

/** What target `t` holds: an edge's value, or a face's mark. */
function heldAt(b: FillBoard, t: number): number {
  const f = faceOf(gridOf(b), t);
  return f < 0 ? b.values[t] : (tilingNoteSlot.of(b).faces?.[f] ?? 0);
}

/** The edge nearest pixel `p`, or `null` off the grid. */
function edgeAt(g: Grid, ts: number, p: Point): number | null {
  const { x, y } = tilingGridPoint(g, ts, p);
  return gridNearestEdge(g, x, y)?.index ?? null;
}

const cursorOf = (ui: FillUi): DotCursor => tilingUi.of(ui).dotCursor;

const geometry: TargetGeometry<FillBoard, FillUi, Tiled, number> = {
  noun: "edge",
  pointerTarget: (b, ds, p) => edgeAt(gridOf(b), ds.tileSize, p),
  pointAt(b, ds, e) {
    const g = gridOf(b);
    const f = faceOf(g, e);
    if (f >= 0) {
      const { x, y } = faceMiddles(g)[f];
      return tilingPoint(g, ds.tileSize, x, y);
    }
    const { dot1, dot2 } = g.edges[e];
    return tilingPoint(g, ds.tileSize, (dot1.x + dot2.x) / 2, (dot1.y + dot2.y) / 2);
  },
  cursorTarget: (_, ui) => (cursorOf(ui).edge < 0 ? null : cursorOf(ui).edge),
  parkCursor(ui, e) {
    const cursor = cursorOf(ui);
    cursor.edge = e;
    cursor.arrow = 0;
    // The dot is moved by the next arrow key, which knows the grid.
    tilingUi.of(ui).parked = true;
  },
  moveCursor(b, ui, button) {
    const g = gridOf(b);
    const cursor = cursorOf(ui);
    reseat(g, ui);
    const dot = g.dots[cursor.dot];
    const e = walkEdge(dot, button);
    if (e === null) {
      // No edge heads that way: a first press still shows the cursor.
      const revealed = !ui.cursor.visible;
      ui.cursor.visible = true;
      return revealed;
    }
    cursor.dot = farDot(e, dot).index;
    cursor.edge = e.index;
    cursor.arrow = 0;
    ui.cursor.visible = true;
    return true;
  },
};

/** Puts the cursor's dot on its edge, where a press parked it elsewhere. */
function reseat(g: Grid, ui: FillUi): void {
  const slot = tilingUi.of(ui);
  if (!slot.parked) return;
  slot.parked = false;
  const cursor = cursorOf(ui);
  const { dot1, dot2 } = g.edges[cursor.edge];
  if (dot1.index !== cursor.dot && dot2.index !== cursor.dot) cursor.dot = dot1.index;
}

export interface TilingInput<D> {
  readonly targetVerbs: TargetVerbs<FillBoard, FillUi, D, number, Edit>;
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  hover(board: FillBoard, ui: FillUi, ds: D, p: Point | null): UiUpdate | null;
  /** The clicks that play a step's edges, one each, as many as the player's
   * aids leave. */
  gesture(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    move: Edit,
    step: HintStep<FillMove, FillHint, string>,
    keepTrack: ReturnType<typeof fillHint>["hint"]["keepTrack"],
  ): PointerAction[];
  /** Sets up what a `Ui` holds for this board. */
  start(ui: FillUi, board: FillBoard): void;
}

/** The presses that turn the note `move` places round to what it says. */
function noteGesture<D extends Tiled>(
  module: BornModule,
  b: FillBoard,
  ds: D,
  move: Edit,
): PointerAction[] {
  if (move.corner !== undefined) {
    const [angle, mask] = move.corner;
    const at = cornerPoint(gridOf(b), spaceOf(module, b), ds.tileSize, angle);
    const { button, times } = turns(
      CORNER_NOTES,
      tilingNoteSlot.of(b).corners?.[angle] ?? 0,
      mask,
    );
    return Array.from({ length: times }, () => tap(at, button));
  }
  const [key, relation] = move.pair as readonly number[];
  const [from, to] = pairEnds(b.values.length, key).map((e) =>
    geometry.pointAt(b as FillBoard, ds, e, {} as FillUi),
  );
  const { button, times } = turns(
    PAIR_NOTES,
    tilingNoteSlot.of(b).pairs?.get(key) ?? 0,
    relation,
  );
  // Out past a square and back, so that two edges close together still
  // read as a drag and not as a tap.
  const out = { x: from.x + ds.tileSize, y: from.y };
  return Array.from({ length: times }, () =>
    drag(from, to, { button, through: [out] }),
  );
}

/** {@link TilingInput.gesture}, over the board's verbs and its notes' input,
 * `null` where it keeps none. */
function stepGesture<D extends Tiled>(
  input: {
    readonly module: BornModule;
    readonly targetVerbs: TargetVerbs<FillBoard, FillUi, D, number, Edit>;
    readonly notes: object | null;
  },
  b: FillBoard,
  ui: FillUi,
  ds: D,
  played: {
    readonly move: Edit;
    readonly step: HintStep<FillMove, FillHint, string>;
    readonly keepTrack: ReturnType<typeof fillHint>["hint"]["keepTrack"];
  },
): PointerAction[] {
  const { module, notes } = input;
  const { move } = played;
  // A step on a note is played in notes mode, and one on lines out of it,
  // the mode put back as it was.
  const moded = (noting: boolean, made: PointerAction[]): PointerAction[] =>
    (ui.pencilMode === true) === noting
      ? made
      : [key(PENCIL_MODE_BUTTON), ...made, key(PENCIL_MODE_BUTTON)];
  if (notes !== null && (move.corner !== undefined || move.pair !== undefined))
    return moded(true, noteGesture(module, b, ds, move));
  const wanted = new Map<number, number>();
  const set = move.set ?? [];
  for (let i = 0; i < set.length; i += 2) wanted.set(set[i], set[i + 1]);
  const face = move.face ?? [];
  for (let i = 0; i < face.length; i += 2)
    wanted.set(faceTarget(gridOf(b), face[i]), face[i + 1]);
  const pressed = verbClicks(
    input.targetVerbs,
    {
      executeMove: (s, m: FillMove) => applyMove(module, s, m),
      keepTrack: played.keepTrack,
      settled: (s, e) => heldAt(s, e) === wanted.get(e),
    },
    { state: b, ui, ds },
    // A board of buttons keeps no notes, so its steps are the fill walk's.
    played.step as HintStep<FillMove, FiringFillHint, string>,
    [...wanted.keys()].filter((e) => heldAt(b, e) !== wanted.get(e)),
  );
  return notes === null ? pressed : moded(false, pressed);
}

/** What a drag over targets takes: those that held what the first did, an edge
 * near its middle, by its own length, since a tiling's edges are not one size,
 * and a face anywhere the press is the face's. */
const SWEEP = {
  holds: (b: FillBoard, e: number): string | number =>
    faceOf(gridOf(b), e) < 0 ? b.values[e] : `face ${heldAt(b, e)}`,
  within(ds: Tiled, b: FillBoard, e: number): number {
    const g = gridOf(b);
    const f = faceOf(g, e);
    if (f >= 0) return (faceMiddles(g)[f].r * ds.tileSize) / g.tileSize;
    const { dot1, dot2 } = g.edges[e];
    const from = tilingPoint(g, ds.tileSize, dot1.x, dot1.y);
    const to = tilingPoint(g, ds.tileSize, dot2.x, dot2.y);
    return Math.hypot(to.x - from.x, to.y - from.y) * 0.3;
  },
};

/** Aims the cursor at its dot's next edge toward `button` without moving, for
 * the edges no walk can choose. */
function aimed(g: Grid, ui: FillUi, button: number): UiUpdate | null {
  const cursor = cursorOf(ui);
  reseat(g, ui);
  const e = nextEdgeFor(cursor, g.dots[cursor.dot], button);
  if (e === null) return null;
  cursor.edge = e.index;
  cursor.arrow = button;
  ui.cursor.visible = true;
  return UI_UPDATE;
}

/** Face `f`'s mark set to `v`, or nothing where it is so already or the board
 * gives it. */
function faceSet(module: BornModule, b: FillBoard, f: number, v: number): Edit | null {
  if (givenFace(module, b, f) !== 0) return null;
  return v === (tilingNoteSlot.of(b).faces?.[f] ?? 0) ? null : { face: [f, v] };
}

/** The verbs that mark the face beside the cursor's edge, where faces are
 * marked. */
function faceKeys(module: BornModule): KeyOnlyVerb<FillBoard, FillUi, number, Edit>[] {
  const faces = facesOf(module);
  if (faces === null) return [];
  const at = (b: FillBoard, ui: FillUi): number | null => {
    const f = cursorFace(gridOf(b), spaceOf(module, b), cursorOf(ui));
    return f === null ? null : faceTarget(gridOf(b), f);
  };
  return ([1, 2] as const).map((v) => ({
    does: `${faces.values[v].does}, the one outlined beside the cursor`,
    keys: [letterKey(faces.values[v].key)],
    at,
    apply(b, t) {
      const f = faceOf(gridOf(b), t);
      return faceSet(module, b, f, heldAt(b, t) === v ? 0 : v);
    },
    pointer: { kind: "cycle", button: v === 1 ? "primary" : "secondary" },
  }));
}

/** Where a board of `module` is pressed: the nearest edge, or a face near its
 * middle where faces are marked. */
function pointedAt(module: BornModule): typeof geometry {
  if (facesOf(module) === null) return geometry;
  return {
    ...geometry,
    pointerTarget(b, ds, p, ui) {
      const g = gridOf(b);
      const f = faceNear(g, tilingGridPoint(g, ds.tileSize, p));
      return f === null ? geometry.pointerTarget(b, ds, p, ui) : faceTarget(g, f);
    },
    parkCursor(ui, t) {
      // A face has no edge of its own for the cursor to rest on.
      if (t < tilingUi.of(ui).edges) geometry.parkCursor(ui, t);
    },
  };
}

export function tilingInput<D extends Tiled>(module: BornModule): TilingInput<D> {
  const play: ButtonPlay = buttonsOf(module.play);
  const click = clickOf(play);
  const faces = facesOf(module);
  const setting =
    (to: (v: number) => number) =>
    (b: FillBoard, e: number, ui: FillUi): Edit | null => {
      const v = to(heldAt(b, e));
      const f = faceOf(gridOf(b), e);
      if (f >= 0) return faceSet(module, b, f, v);
      return b.fixed[e] || v === b.values[e]
        ? null
        : aidedPress(module, play, b, ui, e, v);
    };
  const notes =
    module.play?.tiling?.noted === undefined
      ? null
      : notesInput<D>((b) => spaceOf(module, b));
  const clicking = (button: Button): TargetVerb<FillBoard, FillUi, number, Edit> => ({
    does:
      faces === null
        ? click.does(button)
        : `${play.values[play[button]].does}, or near a cell's middle to ` +
          `${faces.values[button === "primary" ? 1 : 2].does}; do it again to take either away`,
    apply: setting((v) => click.next(button, v)),
  });
  const targetVerbs: TargetVerbs<FillBoard, FillUi, D, number, Edit> = {
    geometry: pointedAt(module) as unknown as TargetGeometry<
      FillBoard,
      FillUi,
      D,
      number
    >,
    primary: clicking("primary"),
    secondary: rulingOut(clicking("secondary")),
    keyOnly: [
      ...valueVerbs<FillBoard, number, Edit>(
        play,
        click,
        setting as unknown as (
          to: (v: number) => number,
        ) => (b: FillBoard, e: number) => Edit | null,
      ),
      ...faceKeys(module),
    ],
    sweep: SWEEP,
  };
  return {
    targetVerbs,
    interpretMove(b, ui, ds, p, raw) {
      const g = gridOf(b);
      const button = stripModifiers(raw);
      const noted = notes?.interpret(b, ui, ds, p, raw) ?? "pass";
      if (noted !== "pass") return noted;
      if (isCursorMove(button) && raw & MOD_SHFT) return aimed(g, ui, button);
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
      const slot = tilingUi.of(ui);
      if (next === slot.hoverEdge) return null;
      slot.hoverEdge = next;
      return UI_UPDATE;
    },
    gesture(b, ui, ds, move, step, keepTrack) {
      return stepGesture({ module, targetVerbs, notes }, b, ui, ds, {
        move,
        step,
        keepTrack,
      });
    },
    start(ui, b) {
      startTiling(ui, gridOf(b));
      // The app reads a `Ui` with a pencil mode as one that takes notes.
      if (notes !== null) Object.assign(ui, { pencilMode: false, pin: null });
      delete ui.drag;
    },
  };
}

const startTiling = (ui: FillUi, g: Grid) =>
  tilingUi.put(ui, {
    dotCursor: newDotCursor(g),
    edges: g.numEdges,
    parked: false,
    hoverEdge: -1,
    noteDrag: null,
    ruledOutShown: true,
    autoFollow: 0,
    autoRuleOut: true,
  });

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
