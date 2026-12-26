/** The input of a planning game played by taps, from the gesture its
 * description states. A held piece's is `hold.ts`'s. */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import type { GridDrag } from "../input/pointer.ts";
import { cursorDelta, type GridCursor, newCursor } from "../input/pointer.ts";
import {
  squareGrid,
  type TargetGeometry,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { AimingMove, KeyedMove } from "./aim-input.ts";
import type { BlockGesture } from "./block-input.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { CarryingMove, HeldPiece } from "./journey.ts";
import type { SlidingMove } from "./line-slide.ts";
import type { Picked, PickingMove } from "./pick-input.ts";
import type { PointGesture, PointsUi } from "./points-input.ts";
import { border } from "./render.ts";
import type { Run, RunningMove } from "./run-input.ts";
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
  /** The view whose cells a first press selects, with the pressed cell as
   * its first parameter, and a second press on one of them makes the move
   * whose binder `tap` is among them. */
  readonly selects?: string;
  /** The arrow keys, in place of a cursor: an arrow presses the cell beside
   * the one the position gives the binder `beside`, on the side the arrow
   * points away from, so the piece there moves the way the arrow points.
   * `does` is what they do, as the controls say it. */
  readonly arrows?: { readonly beside: string; readonly does: string };
  /** The move the keys make, a token's step, where they make one of their
   * own and move no cursor (`aim-input.ts`). */
  readonly keys?: KeyedMove;
  /** The move a drag makes a run of (`run-input.ts`). */
  readonly run?: RunningMove;
}

/** The move `lifts`, which takes the piece on its binder `from` to its
 * binder `to`, each a cell: pressed and dragged to, tapped and tapped, or
 * picked up at the cursor and put down by an arrow. Its other binders are
 * the ones the legal move fixes. `does` is what it does, as the controls say
 * it. (`CarryingMove` is a held piece taken a square at a time.) */
export interface LiftingMove {
  readonly lifts: string;
  readonly from: string;
  readonly to: string;
  readonly does: string;
  /** Whether the target is a column, a tube, in place of a cell: the board's
   * tubes say where each stands, and the cursor is one. */
  readonly columns?: boolean;
  /** The layer of a board of strings, where the columns hang: the source is
   * then the bead pressed, and what is carried every bead from it down. */
  readonly strings?: string;
  /** Whether the target may be any square, whatever the source: the arrows
   * then walk the cursor while a piece is lifted, and Enter or Space puts it
   * down where the cursor is, since an arrow names no one target. */
  readonly walks?: boolean;
  /** The value of `layer` on a square the board has none of, which the
   * cursor never stands on. */
  readonly off?: { readonly layer: string; readonly value: number };
  /** The move that takes the piece itself away, binding `from` and `to` as
   * the carry does: a tap on the piece makes it where it is legal, in place
   * of picking the piece up, and so do Enter and Space at the cursor. */
  readonly takes?: { readonly move: string; readonly does: string };
}

/** How a planning game is played: by taps, by holding a piece, by lifting a
 * piece to a cell, by sliding a line, by a move of a block and its move
 * back, by picking two cells and a move's button, or by putting points
 * anywhere. */
export type PositionGesture =
  | TapGesture
  | BlockGesture
  | CarryingMove
  | AimingMove
  | LiftingMove
  | SlidingMove
  | PickingMove
  | PointGesture;

export interface PositionUi {
  /** The cursor, in a game whose arrow keys move one. */
  cursor?: GridCursor;
  /** The first cell of the block a press would take, in a game played by
   * blocks, while a mouse is over the board. */
  hovered?: Point | null;
  /** The piece held, in a game whose pieces are. */
  held?: HeldPiece | null;
  /** The piece lifted, in a game whose gesture lifts a piece to a cell. */
  lifted?: Lifted | null;
  /** Where the pointer let go of the piece whose move made the board, in pixels,
   * `null` where no drag did. */
  dropped?: Point | null;
  /** Why the rules refused the piece put down last, until the next input,
   * where the board does not show it (`PositionRules.refusal`). */
  refused?: string | null;
  /** The cell of the piece a press holds, traced whole over the rest, in a
   * game whose piece is taken by a tap anywhere along it. */
  traced?: number | null;
  /** The path picked as the one that waits, until the other is, in a game
   * whose player marks paths. */
  picked?: number | null;
  /** The path the pointer's press is on, whether the pointer has been off it
   * since, and the other path a drag is over, in a game whose player marks
   * paths. */
  pressed?: GridDrag<{ readonly path: number; aim: number | null }> | null;
  /** What the plain arrow keys do on a square, in a game whose squares slide
   * their lines: slide and take the cursor with its piece, slide and leave it,
   * or, where `null`, move it. */
  lock?: "tile" | "place" | null;
  /** The line dragged, in a game whose squares slide their lines. */
  dragged?: LineDrag | null;
  /** Whether the last change of the board was a drag let go of, whose line
   * was there already. */
  settled?: boolean;
  /** Whether the last input let go of a dragged piece where it has no move,
   * so that it goes back. */
  returned?: boolean;
  /** How many boards the player's own move lost, in a game that has a lost
   * position. */
  deaths?: number;
  /** The direction, 0 to 7 clockwise from north, a swipe on the token is
   * aimed along while the pointer is held, in a game whose token is aimed:
   * -1 while it is held on the token and no way is aimed, `null` otherwise. */
  aim?: GridDrag<{ octant: number }> | null;
  /** The mover picked, by its value, which the arrow keys and a press send, in
   * a game whose aim picks one of several. */
  mover?: number;
  /** The cell pressed and the cells it selected, in a game whose press
   * selects first, until a move or the other button lets them go. */
  selected?: Selected | null;
  /** The run a drag is aiming while the pointer is down, in a game whose
   * drag makes one. */
  run?: GridDrag<Run> | null;
  /** The cell picked and the button chosen, in a game whose moves are picked
   * by two cells and a button, until a move or Escape puts them down. */
  pick?: Picked | null;
  /** The point held and the cursor's, in a game whose points are put
   * anywhere. */
  points?: PointsUi;
  /** The preferences of a board of points: to put a point on the grid alone,
   * to see crossed lines, to see each point's number. */
  snap?: boolean;
  crossed?: boolean;
  numbers?: boolean;
}

/** A piece lifted from the cell `from`: dragged by the pointer, or picked up
 * (by a tap or at the cursor) and waiting to be put down. */
export interface Lifted {
  readonly from: number;
  readonly dragged: boolean;
  /** Where the pointer is, in pixels, while it drags the piece. */
  readonly pointer: Point | null;
  /** Whether the press that lifted it was on a piece already picked up, so
   * that a tap lets it go. */
  readonly again: boolean;
}

export interface Selected {
  readonly at: number;
  readonly cells: readonly number[];
}

/** What a press selects on a board of `P`: the cells of the view with the
 * pressed cell as its first parameter. */
export type Selection<P extends Layers, B> = (
  s: PositionState<P, B>,
  at: number,
) => readonly number[];

/** What a press on `at` selects, and the move a second press makes: the
 * first legal move of the gesture whose binder `tap` is among the cells.
 * `null` where there is none, so the press selects nothing. */
export function selectingAt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { move, tap }: TapGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  selection: Selection<P, B>,
  s: PositionState<P, B>,
  at: number,
): { readonly cells: readonly number[]; readonly made: M } | null {
  const cells = selection(s, at);
  const made = rulesOf(s)
    .moves(s.position)
    .find(
      (m) =>
        m.move === move &&
        cells.includes((m as Readonly<Record<string, unknown>>)[tap] as number),
    );
  return made === undefined ? null : { cells, made };
}

/** What the engine's input of a game played by `gesture` alone is. */
export function tapInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(
  gesture: TapGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  {
    wrap,
    selection,
    laidOut,
  }: {
    wrap?: true;
    selection?: Selection<P, B>;
    /** Where the board's painter lays its cells out other than as the
     * grid, its targets the cells of the grid all the same. */
    laidOut?: TargetGeometry<PositionState<P, B>, { cursor: GridCursor }, Ds, Point>;
  } = {},
) {
  type State = PositionState<P, B>;
  type Verbs = TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>>;
  const { move, tap, does, otherwise, along, arrows, of } = gesture;
  const geometry: Verbs["geometry"] =
    laidOut ??
    squareGrid<State, Ds>({
      size: (s) => s.board,
      border,
      ...(wrap === true ? { wrap } : {}),
    });
  if (gesture.selects !== undefined) {
    if (selection === undefined)
      throw new Error(`position: a press selects ${gesture.selects}, and no selection`);
    return {
      verbs: selectingVerbs(geometry, gesture, rulesOf, selection),
      newUi: (): PositionUi => ({ cursor: newCursor(), selected: null }),
      // A move, Undo and Redo each let go of what was selected.
      changedState(ui: PositionUi) {
        ui.selected = null;
      },
    };
  }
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

/** The verbs of a tap whose first press selects (`TapGesture.selects`): a
 * press on a selected cell makes the move, or with the other button lets go;
 * elsewhere either button selects, as upstream's Same Game has them. */
function selectingVerbs<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds,
>(
  geometry: TargetVerbs<
    PositionState<P, B>,
    PositionUi,
    Ds,
    Point,
    PositionMove<M>
  >["geometry"],
  gesture: TapGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  selection: Selection<P, B>,
): TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>> {
  type State = PositionState<P, B>;
  const selecting = (s: State, at: number) =>
    selectingAt(gesture, rulesOf, selection, s, at);
  /** A press on `at` where nothing it presses is selected: it selects, or
   * lets go where there is nothing to select. */
  const select = (s: State, at: number, ui: PositionUi): UiUpdate | null => {
    const found = selecting(s, at);
    if (found !== null) {
      ui.selected = { at, cells: found.cells };
      return UI_UPDATE;
    }
    if (!ui.selected) return null;
    ui.selected = null;
    return UI_UPDATE;
  };
  const cellOf = (s: State, { x, y }: Point) => y * s.board.w + x;
  const isSelected = (ui: PositionUi, at: number): boolean =>
    ui.selected?.cells.includes(at) ?? false;
  return {
    geometry,
    primary: {
      does: `highlight the squares that go with it, or ${gesture.does} once they are highlighted`,
      apply(s, t, ui) {
        const at = cellOf(s, t);
        const { selected } = ui;
        if (!selected || !isSelected(ui, at)) return select(s, at, ui);
        ui.selected = null;
        return selecting(s, selected.at)?.made ?? UI_UPDATE;
      },
    },
    secondary: {
      does: "highlight them, or let go of them once they are highlighted",
      apply(s, t, ui) {
        const at = cellOf(s, t);
        if (!isSelected(ui, at)) return select(s, at, ui);
        ui.selected = null;
        return UI_UPDATE;
      },
    },
  };
}
