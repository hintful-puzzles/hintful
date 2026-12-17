/**
 * The input of a planning game whose token is aimed: sent one way of eight by
 * an arrow key or a number-pad digit, by a press on the octant of the board
 * beside it, or by a press on the token, dragged out the way it goes and let
 * go. Each makes the same move, and none makes one the rules refuse.
 */

import { coord, fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  cursorDelta,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_NUM_KEYPAD,
  numpadDirection,
  stripModifiers,
} from "../input/pointer.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border } from "./render.ts";

/** The move `aims`, which sends the token on its binder `aim`, a cell, to
 * its binder `toward`, a neighbor of it among the eight. Its other binders
 * are none. */
export interface AimingMove {
  readonly aims: string;
  readonly aim: string;
  readonly toward: string;
}

/** An aim whose keys alone make it, beside a tap that has the press, and
 * the move a key makes `otherwise`, where the aim's is not legal: the legal
 * one whose binder `aim` is the token's cell and `toward` the neighbor. */
export interface KeyedMove extends AimingMove {
  readonly otherwise?: AimingMove;
}

/** The eight directions' steps, clockwise from north: the order of
 * `PositionUi.aim`. */
export const OCTANTS: readonly Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
];

/** The octant (0 north, then clockwise) of an offset from the token:
 * `atan2(dx, -dy)` measures the angle clockwise from north. */
export function octantOf(dx: number, dy: number): number {
  const angle = (Math.atan2(dx, -dy) + Math.PI / 8) / (Math.PI / 4);
  return Math.floor(angle + 16) & 7;
}

/** The step of one of eight ways a key names, or `null`: an arrow, or a
 * number-pad digit. The top row's digits are read as the pad's: a laptop
 * has no pad, and a pad gives a digit only with Num Lock on, so the
 * diagonals would else be out of reach. */
export const keyStep = (button: number): { dx: number; dy: number } | null =>
  numpadDirection(button | MOD_NUM_KEYPAD) ?? cursorDelta(button);

/** What an aim is read by. */
interface Aimer<P extends Layers, M, B, D extends string> {
  readonly by: KeyedMove;
  rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
  readonly tokenLayer: string | null;
}

const cellOf = (m: object, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

function aimedMoves<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>({ by, rulesOf }: Aimer<P, M, B, D>, s: PositionState<P, B>): M[] {
  return rulesOf(s)
    .moves(s.position, by.aims)
    .filter((m) => m.move === by.aims);
}

/** The cell the position gives `aim`, the same in each move, or `null` where
 * the token has no move. */
function tokenOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: Aimer<P, M, B, D>, s: PositionState<P, B>): number | null {
  const moves = aimedMoves(cx, s);
  return moves.length === 0 ? null : cellOf(moves[0], cx.by.aim);
}

/** The token's square the board draws, or `null`. */
function drawnOf<P extends Layers, M, B, D extends string>(
  { tokenLayer }: Aimer<P, M, B, D>,
  s: PositionState<P, B>,
): number | null {
  const layer = tokenLayer === null ? undefined : s.position[tokenLayer as keyof P];
  const drawn =
    layer === undefined
      ? -1
      : Array.from(layer as ArrayLike<number>).findIndex((v) => v !== 0);
  return drawn < 0 ? null : drawn;
}

/** The move that sends the token `octant`, if the rules allow it, or else the
 * one they allow `otherwise` from the token's square that way. A token with no
 * move of its own may have the other (a step walled in by what it could push),
 * so its square is then the one drawn. */
function sending<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: Aimer<P, M, B, D>, s: PositionState<P, B>, octant: number): M | null {
  const { toward, otherwise } = cx.by;
  const token = tokenOf(cx, s) ?? (otherwise === undefined ? null : drawnOf(cx, s));
  if (token === null) return null;
  const { x, y } = squareAt(token, s.board);
  const step = OCTANTS[octant];
  const [nx, ny] = [x + step.x, y + step.y];
  if (nx < 0 || ny < 0 || nx >= s.board.w || ny >= s.board.h) return null;
  const to = ny * s.board.w + nx;
  const own = aimedMoves(cx, s).find((m) => cellOf(m, toward) === to);
  if (own !== undefined || otherwise === undefined) return own ?? null;
  return (
    cx
      .rulesOf(s)
      .moves(s.position, otherwise.aims)
      .find(
        (m) =>
          m.move === otherwise.aims &&
          cellOf(m, otherwise.aim) === token &&
          cellOf(m, otherwise.toward) === to,
      ) ?? null
  );
}

/** The octant a key names, or `null`. */
function keyOctant(button: number): number | null {
  const step = keyStep(button);
  if (step === null) return null;
  const octant = OCTANTS.findIndex((o) => o.x === step.dx && o.y === step.dy);
  return octant < 0 ? null : octant;
}

/** The input of a game whose token is aimed by `aiming`. */
export function aimInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { aims, aim, toward, otherwise }: KeyedMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  /** The once layer of the token the board draws, where its square is known
   * with no move to read it from: a lost board has none, and the keys that
   * cannot act there are still found at the token. */
  tokenLayer: string | null = null,
) {
  type State = PositionState<P, B>;
  const cx: Aimer<P, M, B, D> = {
    by: { aims, aim, toward, otherwise },
    rulesOf,
    tokenLayer,
  };

  return {
    newUi: (): PositionUi => ({ aim: null }),

    /** A move, Undo and Redo each call off the aim. */
    changedState(ui: PositionUi): void {
      ui.aim = null;
    },

    /** The token's middle, which a key acts at. */
    keysActAt(s: State, _ui: PositionUi, { tileSize }: { readonly tileSize: number }) {
      const token = tokenOf(cx, s) ?? drawnOf(cx, s);
      if (token === null) return null;
      const { x, y } = squareAt(token, s.board);
      const inset = border(tileSize);
      return {
        x: coord(x, tileSize, inset) + (tileSize >> 1),
        y: coord(y, tileSize, inset) + (tileSize >> 1),
      };
    },

    interpretMove(
      s: State,
      ui: PositionUi,
      { tileSize }: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): M | UiUpdate | null {
      const button = stripModifiers(rawButton);
      const inset = border(tileSize);
      const cell = {
        x: fromCoord(p.x, tileSize, inset),
        y: fromCoord(p.y, tileSize, inset),
      };
      const token = tokenOf(cx, s) ?? (otherwise === undefined ? null : drawnOf(cx, s));
      if (token === null) {
        // No move: nothing to aim, and an aim that was is put away.
        if (ui.aim === null || ui.aim === undefined) return null;
        ui.aim = null;
        return UI_UPDATE;
      }
      const at = squareAt(token, s.board);
      /** The octant the pointer is aimed at: none while on the token, and
       * none where the rules allow no move that way. */
      const aimed = (): number => {
        const dx = p.x - (coord(at.x, tileSize, inset) + tileSize / 2);
        const dy = p.y - (coord(at.y, tileSize, inset) + tileSize / 2);
        // Half a tile: the token itself, and a little forgiveness around it.
        if (Math.hypot(dx, dy) < tileSize / 2) return -1;
        const octant = octantOf(dx, dy);
        return sending(cx, s, octant) === null ? -1 : octant;
      };

      if (button === LEFT_BUTTON) {
        if (cell.x === at.x && cell.y === at.y) {
          ui.aim = -1;
          return UI_UPDATE;
        }
        // Away from the token: the octant the press falls in.
        ui.aim = null;
        return sending(cx, s, octantOf(cell.x - at.x, cell.y - at.y));
      }
      if (button === LEFT_DRAG && ui.aim !== null && ui.aim !== undefined) {
        const now = aimed();
        if (now === ui.aim) return null;
        ui.aim = now;
        return UI_UPDATE;
      }
      if (button === LEFT_RELEASE && ui.aim !== null && ui.aim !== undefined) {
        const was = ui.aim;
        ui.aim = null;
        // Let go on the token, or aimed at a wall: called off, but the arrow
        // comes off the token, so this repaints.
        return was < 0 ? UI_UPDATE : (sending(cx, s, was) ?? UI_UPDATE);
      }
      const octant = keyOctant(button);
      return octant === null ? null : sending(cx, s, octant);
    },
  };
}

/** `inner`'s input with the keys taken by `keyed`, an aim's input: an arrow
 * or a digit steps the token, and no key moves a cursor, so every key is the
 * aim's and every press `inner`'s. `inner`'s target verbs and its cursor are
 * not the game's: no key could show the cursor or move it, and the help's
 * Controls say what the keys do. */
export function keysBeside<
  S,
  Ds,
  I extends {
    interpretMove(s: S, ui: PositionUi, ds: Ds, p: Point, button: number): unknown;
    newUi(s: S): PositionUi;
  },
  K extends Pick<I, "interpretMove"> & {
    keysActAt(s: S, ui: PositionUi, ds: Ds): Point | null;
  },
>(inner: I, keyed: K): I & Pick<K, "keysActAt"> {
  const { targetVerbs: _keysNotTheirs, ...pressed } = inner as I & {
    targetVerbs?: unknown;
  };
  return {
    ...pressed,
    newUi(s: S): PositionUi {
      const { cursor: _noKeyMovesIt, ...ui } = inner.newUi(s);
      return ui;
    },
    keysActAt: keyed.keysActAt,
    interpretMove(s: S, ui: PositionUi, ds: Ds, p: Point, rawButton: number) {
      const button = stripModifiers(rawButton);
      const pointer =
        isMouseDown(button) || isMouseDrag(button) || isMouseRelease(button);
      return (pointer ? inner : keyed).interpretMove(s, ui, ds, p, rawButton);
    },
  } as I & Pick<K, "keysActAt">;
}
