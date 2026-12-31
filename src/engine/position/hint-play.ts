/** How a planning game's hint makes a step's move, as the player would: the
 * gesture of the input the game declares, or its targets and verbs. */

import type { GameHint, TargetPlay } from "../contract/game.ts";
import type { PointerAction } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import { click, drag } from "../input/hint-gesture.ts";
import { newCursor } from "../input/pointer.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { Drawing } from "./drawings/drawing.ts";
import type { PositionGesture, PositionUi } from "./input.ts";
import { arrowOf, asLineSlide } from "./line-slide.ts";
import { pickGesture } from "./pick-input.ts";
import { cellOf, type Planner, type PlannerContext } from "./planners/planner.ts";
import { borderOf, middleAt, type PositionDrawState } from "./render.ts";
import { sideClick } from "./side-aim-input.ts";

type Verbs<P extends Layers, M, B> = TargetPlay<
  PositionState<P, B>,
  PositionMove<M>,
  PositionUi,
  PositionDrawState,
  unknown
>["verbs"];

type Play<P extends Layers, M extends { readonly move: string }, B> = NonNullable<
  GameHint<
    PositionState<P, B>,
    PositionMove<M>,
    PositionUi,
    PositionDrawState,
    unknown,
    string
  >["play"]
>;

type Gesturing<P extends Layers, M extends { readonly move: string }, B> = (
  s: PositionState<P, B>,
  ui: PositionUi,
  tileSize: number,
  m: PositionMove<M>,
) => readonly PointerAction[];

/** What the gestures read of the game. */
interface On<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
> {
  readonly cx: PlannerContext<P, M, B, D>;
  readonly planner: Planner<PositionState<P, B>, M>;
  /** The game's verbs, which make a step that names only its targets, or
   * `null` in a game whose input declares none. */
  readonly verbs: Verbs<P, M, B> | null;
}

/** The binder a press gives. */
function tapOf(gesture: PositionGesture): string {
  if ("block" in gesture) return gesture.block;
  if (!("tap" in gesture)) throw new Error("position: a hint's tap, and no tap");
  return gesture.tap;
}

/** Grab the point and drop it on its spot. */
function putGesture<P extends Layers, M extends { readonly move: string }, B>(
  { drawing }: { readonly drawing: Drawing },
  gesture: Extract<PositionGesture, { puts: unknown }>,
): Gesturing<P, M, B> {
  return (s, _ui, tileSize, m) => {
    const made = m as unknown as Readonly<Record<string, number>>;
    const [x, y, d] = gesture.at.map((b) => made[b]);
    const to = { x: (x * tileSize) / d, y: (y * tileSize) / d };
    return [drag(drawing.middle(s, tileSize, made[gesture.point]), to)];
  };
}

/** The taps from the pick as it stands, on cards laid out as `targets`. */
const pickedGesture =
  <P extends Layers, M extends { readonly move: string }, B>(
    gesture: Extract<PositionGesture, { picks: unknown }>,
    targets: NonNullable<Drawing["targets"]>,
  ): Gesturing<P, M, B> =>
  (s, ui, tileSize, m) => {
    if (!("move" in m)) throw new Error("position: a hint picks one move");
    return pickGesture(gesture, m, ui.pick ?? null, (t) =>
      targets.pointAt(s, { tileSize }, t, { cursor: newCursor() }),
    );
  };

/** The gesture of an input that moves a piece: a pick, a put, a journey, an
 * aim or a lift. `null` where the input is another. */
function movingGesture<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>): Gesturing<P, M, B> | null {
  const { gesture, drawing, tiledOf } = cx;
  const { targets } = drawing;
  if ("picks" in gesture && targets !== null) return pickedGesture(gesture, targets);
  if ("puts" in gesture) return putGesture(cx, gesture);
  if ("carries" in gesture)
    // The press is on the piece's first cell, so the pointer lets go where
    // that cell lands.
    return (s, _ui, tileSize, m) => {
      if (!("hold" in m)) throw new Error("position: a hint makes one journey");
      return [
        drag(
          cx.drawing.middle(s, tileSize, m.hold),
          cx.drawing.middle(s, tileSize, m.to),
        ),
      ];
    };
  if ("aims" in gesture && tiledOf !== null)
    // A click beyond the side the token is aimed across.
    return (s, _ui, tileSize, m) => {
      if (!("move" in m)) throw new Error("position: a hint makes one aim");
      return [
        click(
          sideClick(
            tiledOf(s),
            tileSize,
            cellOf(m, gesture.aim),
            cellOf(m, gesture.toward),
          ),
        ),
      ];
    };
  if ("aims" in gesture)
    // The press is on the token, and the pointer lets go on the neighbor it
    // goes to, which lies in the octant it is aimed.
    return between(cx, gesture.aim, gesture.toward, "aim");
  if ("lifts" in gesture) return liftGesture(cx, gesture);
  return null;
}

/** A lift's gesture: the press is on the source, and the pointer lets go on
 * the target; a move that takes the piece away is a tap on it. */
function liftGesture<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  gesture: Extract<PositionGesture, { lifts: string }>,
): Gesturing<P, M, B> {
  const lift = between(cx, gesture.from, gesture.to, "lift");
  const { takes } = gesture;
  if (takes === undefined) return lift;
  return (s, ui, tileSize, m) =>
    "move" in m && m.move === takes.move
      ? [click(cx.drawing.middle(s, tileSize, cellOf(m, gesture.from)))]
      : lift(s, ui, tileSize, m);
}

/** A drag from the cell of a move's binder `from` to that of its `to`. */
function between<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  from: string,
  to: string,
  made: string,
): Gesturing<P, M, B> {
  return (s, _ui, tileSize, m) => {
    if (!("move" in m)) throw new Error(`position: a hint makes one ${made}`);
    return [
      drag(
        cx.drawing.middle(s, tileSize, cellOf(m, from)),
        cx.drawing.middle(s, tileSize, cellOf(m, to)),
      ),
    ];
  };
}

/** The gesture of an input of runs: a drag of one square from the cell a run
 * drags, and a tap's press. */
function runGesture<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  gesture: Extract<PositionGesture, { tap: unknown }>,
  run: NonNullable<Extract<PositionGesture, { tap: unknown }>["run"]>,
): Gesturing<P, M, B> {
  return (s, _ui, tileSize, m) => {
    if (!("move" in m)) throw new Error("position: a hint makes one move at a time");
    if (m.move === gesture.move || m.move === gesture.otherwise)
      return [click(cx.drawing.middle(s, tileSize, cellOf(m, tapOf(gesture))))];
    if (m.move !== run.runs)
      throw new Error(`position: a hint's ${m.move}, which no pointer makes`);
    const { w } = s.board;
    const [from, back] = [cellOf(m, run.drag), cellOf(m, run.behind)];
    const to =
      from +
      (Math.floor(from / w) - Math.floor(back / w)) * w +
      (from % w) -
      (back % w);
    return [
      drag(cx.drawing.middle(s, tileSize, from), cx.drawing.middle(s, tileSize, to)),
    ];
  };
}

/** The gesture of any other input that is no press on a target. */
function otherGesture<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>({ cx, planner }: On<P, M, B, D>): Gesturing<P, M, B> | null {
  const { gesture } = cx;
  if ("slides" in gesture)
    // Each click of the arrow the step fills is one square.
    return (s, _ui, tileSize, m) => {
      const slide = asLineSlide(m);
      if (slide === null) throw new Error("position: a hint slides one line");
      const at = middleAt(borderOf(gesture), tileSize, arrowOf(slide, s.board));
      return Array.from({ length: Math.abs(slide.by) }, () => click(at));
    };
  const own = planner.gesture?.bind(planner);
  if (own !== undefined)
    return (s, _ui, tileSize, m) =>
      own(
        { middle: (c) => cx.drawing.middle(s, tileSize, c), tap: () => tapOf(gesture) },
        s,
        m,
      );
  if (!("tap" in gesture)) return null;
  if (gesture.run !== undefined) return runGesture(cx, gesture, gesture.run);
  if (gesture.selects === undefined) return null;
  // A press selects the move's cells and a second makes it, so where they are
  // selected, one press makes it.
  return (s, ui, tileSize, m) => {
    if (!("move" in m)) throw new Error("position: a hint makes one tap at a time");
    const cell = cellOf(m, tapOf(gesture));
    const at = click(cx.drawing.middle(s, tileSize, cell));
    return ui.selected?.cells.includes(cell) === true ? [at] : [at, at];
  };
}

/** A cell whose value of `layer` is the one the tap gives `m`: the first
 * beside a cell whose value `m` changes, where the player looks, or else the
 * first. */
function showing<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, s: PositionState<P, B>, m: M, layer: string): number {
  const values = s.position[layer];
  const value = cellOf(m, tapOf(cx.gesture));
  const after = cx.rulesOf(s).play(s.position, m)[layer];
  const changed = (c: number) => after[c] !== values[c];
  const { adj4 } = cx.spaceOf(s);
  const cells = Array.from(values.keys()).filter((c) => values[c] === value);
  const pressed = cells.find((c) => adj4[c].some(changed)) ?? cells[0];
  if (pressed === undefined)
    throw new Error(`position: no cell shows the value ${value} a hint taps`);
  return pressed;
}

/** How the hint makes its steps in the game `on` is of. */
export function playOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(on: On<P, M, B, D>): Play<P, M, B> {
  const { cx, verbs } = on;
  const gesturing = movingGesture(cx) ?? otherGesture(on);
  if (gesturing !== null)
    return { gesture: (s, ui, { tileSize }, m) => gesturing(s, ui, tileSize, m) };
  if (verbs === null)
    throw new Error("position: a hint names targets, and the game has no verbs");
  return {
    verbs,
    targets(s, m) {
      // A tap makes neither a line nor a journey.
      if (!("move" in m)) throw new Error("position: a hint makes one tap at a time");
      const { gesture } = cx;
      const of = "of" in gesture ? gesture.of : undefined;
      const pressed =
        of === undefined ? cellOf(m, tapOf(gesture)) : showing(cx, s, m, of);
      return [squareAt(pressed, s.board)];
    },
  };
}
