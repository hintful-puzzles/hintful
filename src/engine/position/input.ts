/** A planning game's input, from the gesture its description states. */

import type { Point } from "../contract/types.ts";
import type { GridCursor } from "../input/pointer.ts";
import { squareGrid, type TargetVerbs } from "../input/target-verb.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import { border } from "./render.ts";

/** The gesture that makes the move named `move`: a press gives its binder
 * `tap` the pressed cell. `does` is what it does, as the controls say it. */
export interface PositionGesture {
  readonly move: string;
  readonly tap: string;
  readonly does: string;
}

export interface PositionUi {
  cursor: GridCursor;
}

/** The verbs of a game played by `gesture` alone. */
export function positionVerbs<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(
  gesture: PositionGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
): TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>> {
  return {
    geometry: squareGrid({ size: (s) => s.board, border }),
    primary: {
      does: gesture.does,
      // The compiler holds the tap and the position to give every free binder,
      // so one legal move at most has the pressed cell.
      apply: (s, { x, y }) =>
        rulesOf(s)
          .moves(s.position)
          .find(
            (m) =>
              m.move === gesture.move &&
              (m as Readonly<Record<string, unknown>>)[gesture.tap] ===
                y * s.board.w + x,
          ) ?? null,
    },
  };
}
