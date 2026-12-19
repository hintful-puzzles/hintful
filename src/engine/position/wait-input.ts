/**
 * The input of a planning game whose player marks that one path waits on
 * another (`waits.ts`): a drag from the one to the other, by either button, or
 * a press of the right button or Space on each. A left press may begin a drag,
 * so a click acts on its release. A pull of a path with marks is the line of
 * pulls its chain takes, one move, which ends where one of them snags.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  beginDrag,
  isCancelKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  liveDrag,
  stripModifiers,
} from "../input/pointer.ts";
import {
  buttonVerb,
  interpretTargetVerbs,
  pressTarget,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PlayedMove, PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import type { PathLayers } from "./paths.ts";
import { chainOf, type Wait } from "./waits.ts";

/** Holds a press on `path`, or drops the one held where there is none. */
function pressOn(ui: PositionUi, path: number | null, p: Point, button: number): void {
  if (path !== null) ui.pressed = beginDrag({ path, aim: null }, p, button);
  // Only where there is one: a `Ui` change claims the press.
  else if (ui.pressed) ui.pressed = null;
}

/** A press's drag over the path `over`, if any: the mark a release there
 * makes is drawn before it is made. */
function dragOver(
  pressed: NonNullable<PositionUi["pressed"]>,
  over: number | null,
): UiUpdate | null {
  const own = over === pressed.of.path;
  // Still on its own path, the press is no drag yet.
  if (!pressed.dragged && own) return null;
  const aim = own ? null : over;
  if (pressed.dragged && aim === pressed.of.aim) return null;
  pressed.of.aim = aim;
  pressed.dragged = true;
  return UI_UPDATE;
}

/** How a board of marked paths is played, beside its taps. */
export interface WaitPlay<P extends Layers, M, B> {
  isLost(s: PositionState<P, B>): boolean;
  play(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
  /** The move a press makes where its path cannot leave, on the path at
   * `at`, whether or not it could: a circle of marks snags. */
  snag(s: PositionState<P, B>, at: Point): M | null;
}

/** The path on the target `at` of a board of `paths`, or `null` where there
 * is none to press: none of a lost board is. */
const pathUnder =
  <P extends Layers, B>(paths: string, isLost: (s: PositionState<P, B>) => boolean) =>
  (s: PositionState<P, B>, at: Point | null): number | null =>
    at === null || isLost(s)
      ? null
      : s.position[paths][at.y * s.board.w + at.x] || null;

/** A press of `taps`' first button on a board of marked `paths`: the pull of
 * the path pressed with the chain it takes (`chainOf`), as a line that ends
 * where one of them snags. A path with no marks is pulled alone. */
function chainPull<
  P extends Layers,
  M extends { readonly move: string },
  B,
  Ds extends { readonly tileSize: number },
>(
  taps: TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>>,
  paths: string,
  { isLost, play, snag }: WaitPlay<P, M, B>,
) {
  type State = PositionState<P, B>;
  type Made = PositionMove<M> | UiUpdate | null;
  /** A square of `path`, which a press anywhere on it is. */
  const squareOf = (s: State, path: number): Point => {
    const c = s.position[paths].indexOf(path);
    return { x: c % s.board.w, y: Math.floor(c / s.board.w) };
  };
  const played = (m: Made): PlayedMove<M> => {
    if (m === null || m === UI_UPDATE || "line" in m || "place" in m)
      throw new Error(
        `position: a press on a path makes no move it can play in a line`,
      );
    return m;
  };
  /** The press on `path` in `s`. */
  const pressOf = (s: State, path: number, ui: PositionUi): PlayedMove<M> =>
    played(taps.primary.apply(s, squareOf(s, path), ui));
  /** Whether a path leaves once the paths `gone` have, each pressed in turn
   * from `s`, the boards between kept as the chain grows. */
  const leavesFrom = (s: State, ui: PositionUi) => {
    const boards = [s];
    return (p: number, gone: readonly number[]): boolean => {
      while (boards.length <= gone.length) {
        const last = boards[boards.length - 1];
        const next = gone[boards.length - 1];
        boards.push(isLost(last) ? last : play(last, pressOf(last, next, ui)));
      }
      const now = boards[gone.length];
      return !isLost(now) && !isLost(play(now, pressOf(now, p, ui)));
    };
  };
  return (s: State, at: Point, ui: PositionUi): Made => {
    const one = taps.primary.apply(s, at, ui);
    const path = pathUnder(paths, isLost)(s, at);
    if (path === null || one === null || one === UI_UPDATE) return one;
    const { order, circle } = chainOf(s.waits, path, leavesFrom(s, ui));
    if (order.length === 1 && circle === null) return one;
    const line: PlayedMove<M>[] = [];
    let now = s;
    for (const p of order) {
      const m = pressOf(now, p, ui);
      line.push(m);
      now = play(now, m);
      if (isLost(now)) return { line };
    }
    if (circle !== null) line.push(played(snag(now, squareOf(now, circle))));
    return { line };
  };
}

/** The input of a game played by `taps`, with marks between its `paths`, each
 * of which is called a `noun`. */
export function waitInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  Ds extends { readonly tileSize: number },
>(
  taps: TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>>,
  { paths }: PathLayers,
  noun: string,
  playing: WaitPlay<P, M, B>,
) {
  type State = PositionState<P, B>;
  const pathAt = pathUnder<P, B>(paths, playing.isLost);
  const mark = (wait: number, on: number): Wait => ({ wait, on });

  const targetVerbs: typeof taps = {
    ...taps,
    primary: { ...taps.primary, apply: chainPull(taps, paths, playing) },
    secondary: {
      does:
        `pick its ${noun}, and then another to mark that the first ${noun} ` +
        `waits on the second, or to take that mark off; the first again ` +
        `calls it off`,
      apply(s, at, ui) {
        const path = pathAt(s, at);
        if (path === null) return null;
        const { picked = null } = ui;
        if (picked !== null && picked !== path) return mark(picked, path);
        ui.picked = picked === null ? path : null;
        return UI_UPDATE;
      },
    },
    drags: `Or drag, with either button, from the first ${noun} to the second.`,
  };

  return {
    targetVerbs,

    /** Either path may have left the board that replaces this one. */
    changedState(ui: PositionUi): void {
      ui.picked = null;
    },

    interpretMove(
      s: State,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      rawButton: number,
    ): PositionMove<M> | UiUpdate | null {
      const button = stripModifiers(rawButton);
      const pointed = (): Point | null =>
        targetVerbs.geometry.pointerTarget(s, ds, p, ui);

      if (isMouseDown(button)) {
        const at = pointed();
        const path = pathAt(s, at);
        pressOn(ui, path, p, button);
        if (at !== null && path !== null) {
          pressTarget(targetVerbs, ui, at);
          return UI_UPDATE;
        }
      }
      const pressed = liveDrag(ui.pressed);
      if (pressed !== null && isMouseDrag(button))
        return dragOver(pressed, pathAt(s, pointed()));
      if (pressed !== null && isMouseRelease(button)) {
        ui.pressed = null;
        const at = pointed();
        const on = pathAt(s, at);
        if (at === null || on === null) return UI_UPDATE;
        if (on !== pressed.of.path) return mark(pressed.of.path, on);
        // A drag that comes back to its own path is let go of, and is no
        // click: a pull can lose the board.
        if (pressed.dragged) return UI_UPDATE;
        return buttonVerb(targetVerbs, button)?.apply(s, at, ui) ?? UI_UPDATE;
      }

      if (isCancelKey(button)) {
        if ((ui.picked ?? null) === null) return null;
        ui.picked = null;
        return UI_UPDATE;
      }
      return interpretTargetVerbs(targetVerbs, s, ui, ds, p, rawButton);
    },
  };
}
