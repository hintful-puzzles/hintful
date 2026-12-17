/**
 * The input of a planning game whose player marks that one path waits on
 * another (`waits.ts`): a drag from the one to the other, by either button, or
 * a press of the right button or Space on each. A left press may begin a drag,
 * so a click acts on its release.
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
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import type { PathLayers } from "./paths.ts";
import type { Wait } from "./waits.ts";

/** Holds a press on `path`, or drops the one held where there is none. */
function pressOn(ui: PositionUi, path: number | null, p: Point, button: number): void {
  if (path !== null) ui.pressed = beginDrag({ path }, p, button);
  // Only where there is one: a `Ui` change claims the press.
  else if (ui.pressed) ui.pressed = null;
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
  isLost: (s: PositionState<P, B>) => boolean,
) {
  type State = PositionState<P, B>;
  /** The path on the target `at`, or `null` where there is none to mark. */
  const pathAt = (s: State, at: Point | null): number | null =>
    at === null || isLost(s)
      ? null
      : s.position[paths][at.y * s.board.w + at.x] || null;
  const mark = (wait: number, on: number): Wait => ({ wait, on });

  const targetVerbs: typeof taps = {
    ...taps,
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
    drags: `Or drag from the first ${noun} to the second.`,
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
      if (pressed !== null && isMouseDrag(button)) {
        if (pressed.dragged || pathAt(s, pointed()) === pressed.of.path) return null;
        pressed.dragged = true;
        return UI_UPDATE;
      }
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
