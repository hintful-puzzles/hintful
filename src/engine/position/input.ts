/** The input of a planning game played by taps, from the gesture its
 * description states. A held piece's is `hold.ts`'s. */

import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import { cursorDelta, type GridCursor, newCursor } from "../input/pointer.ts";
import { squareGrid, type TargetVerbs } from "../input/target-verb.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { BlockGesture } from "./block-input.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { CarryingMove, HeldPiece } from "./journey.ts";
import type { SlidingMove } from "./line-slide.ts";
import { border } from "./render.ts";
import type { LineDrag } from "./slide-input.ts";

/** The gesture that makes the move named `move`: a press gives its binder
 * `tap` the pressed cell. `does` is what it does, as the controls say it. */
export interface TapGesture {
  readonly move: string;
  readonly tap: string;
  readonly does: string;
  /** The move a press makes where it cannot make `move`, by the same
   * binder. */
  readonly otherwise?: string;
  /** The layer whose value at the pressed cell `tap` is given, in place of
   * the cell. */
  readonly of?: string;
  /** The layer of paths whose head `tap` is: a press on any of a path's cells
   * gives its head. */
  readonly along?: string;
  /** The arrow keys, in place of a cursor: an arrow presses the cell beside
   * the one the position gives the binder `beside`, on the side the arrow
   * points away from, so the piece there moves the way the arrow points.
   * `does` is what they do, as the controls say it. */
  readonly arrows?: { readonly beside: string; readonly does: string };
}

/** How a planning game is played: by taps, by holding a piece, by sliding a
 * line, or by a move of a block and its move back. */
export type PositionGesture = TapGesture | BlockGesture | CarryingMove | SlidingMove;

export interface PositionUi {
  /** The cursor, in a game whose arrow keys move one. */
  cursor?: GridCursor;
  /** The first cell of the block a press would take, in a game played by
   * blocks, while a mouse is over the board. */
  hovered?: Point | null;
  /** The piece held, in a game whose pieces are. */
  held?: HeldPiece | null;
  /** The path picked as the one that waits, until the other is, in a game
   * whose player marks paths. */
  picked?: number | null;
  /** The path the pointer's press is on, and whether the pointer has been off
   * it since, in a game whose player marks paths. */
  pressed?: { readonly path: number; readonly dragged: boolean } | null;
  /** What the plain arrow keys do on a square, in a game whose squares slide
   * their lines: slide and take the cursor with its piece, slide and leave it,
   * or, where `null`, move it. */
  lock?: "tile" | "place" | null;
  /** The line dragged, in a game whose squares slide their lines. */
  dragged?: LineDrag | null;
  /** Whether the last change of the board was a drag let go of, whose line
   * was there already. */
  settled?: boolean;
  /** How many boards the player's own move lost, in a game that has a lost
   * position. */
  deaths?: number;
}

/** What the engine's input of a game played by `gesture` alone is. */
export function tapInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(gesture: TapGesture, rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>) {
  type State = PositionState<P, B>;
  type Verbs = TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>>;
  const { move, tap, does, otherwise, along, arrows, of } = gesture;
  const geometry: Verbs["geometry"] = squareGrid<State, Ds>({
    size: (s) => s.board,
    border,
  });
  const movesOf = (s: State, name = move): M[] =>
    rulesOf(s)
      .moves(s.position)
      .filter((m) => m.move === name);
  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  /** Whether a press on `pressed` gives the binder `cell`, or the value of
   * `of` that stands for it. */
  const gives = (s: State, pressed: number, cell: number): boolean => {
    if (of !== undefined) return cell === s.position[of][pressed];
    if (along === undefined) return cell === pressed;
    const paths = s.position[along];
    return paths[pressed] !== 0 && paths[cell] === paths[pressed];
  };
  const verbs: Verbs = {
    geometry,
    primary: {
      does,
      apply(s, { x, y }) {
        const pressed = y * s.board.w + x;
        // The compiler holds the tap and the position to give every free
        // binder, and a path has one head, so one legal move of a name at most
        // has the cell the press gives.
        const made = (name: string): M | null =>
          movesOf(s, name).find((m) => gives(s, pressed, cellOf(m, tap))) ?? null;
        return made(move) ?? (otherwise === undefined ? null : made(otherwise));
      },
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
