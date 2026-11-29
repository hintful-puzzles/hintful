/** A planning game's input, from the gesture its description states. */

import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import { cursorDelta, type GridCursor, newCursor } from "../input/pointer.ts";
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
  /** The arrow keys, in place of a cursor: an arrow presses the cell beside
   * the one the position gives the binder `beside`, on the side the arrow
   * points away from, so the piece there moves the way the arrow points.
   * `does` is what they do, as the controls say it. */
  readonly arrows?: { readonly beside: string; readonly does: string };
}

/** The cursor, in a game whose arrow keys move one. */
export interface PositionUi {
  cursor?: GridCursor;
}

/** What the engine's input of a game played by `gesture` alone is. */
export function positionInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(
  gesture: PositionGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
) {
  type State = PositionState<P, B>;
  type Verbs = TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>>;
  const { move, tap, does, arrows } = gesture;
  const geometry: Verbs["geometry"] = squareGrid<State, Ds>({
    size: (s) => s.board,
    border,
  });
  const movesOf = (s: State): M[] =>
    rulesOf(s)
      .moves(s.position)
      .filter((m) => m.move === move);
  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const verbs: Verbs = {
    geometry,
    primary: {
      does,
      // The compiler holds the tap and the position to give every free binder,
      // so one legal move at most has the pressed cell.
      apply: (s, { x, y }) =>
        movesOf(s).find((m) => cellOf(m, tap) === y * s.board.w + x) ?? null,
    },
  };
  if (arrows === undefined)
    return { verbs, newUi: (): PositionUi => ({ cursor: newCursor() }) };

  /** The cell the position gives `arrows.beside`, the same in each of its
   * moves, or `null` where it has none. */
  const besideOf = (s: State): Point | null => {
    const [m] = movesOf(s);
    return m === undefined ? null : squareAt(cellOf(m, arrows.beside), s.board);
  };
  return {
    verbs: {
      ...verbs,
      arrows: {
        does: arrows.does,
        target(s: State, button: number): Point | null {
          const at = besideOf(s);
          const delta = cursorDelta(button);
          if (at === null || delta === null) return null;
          const x = at.x - delta.dx;
          const y = at.y - delta.dy;
          const { w, h } = s.board;
          return x >= 0 && y >= 0 && x < w && y < h ? { x, y } : null;
        },
      },
    } satisfies Verbs,
    newUi: (): PositionUi => ({}),
    keysActAt(s: State, ui: PositionUi, ds: Ds): Point | null {
      const at = besideOf(s);
      return at && geometry.pointAt(s, ds, at, ui);
    },
  };
}
