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

/** The input of a game whose token is aimed by `aiming`. */
export function aimInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { aims, aim, toward }: AimingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  /** The once layer of the token the board draws, where its square is known
   * with no move to read it from: a lost board has none, and the keys that
   * cannot act there are still found at the token. */
  tokenLayer: string | null = null,
) {
  type State = PositionState<P, B>;
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const movesOf = (s: State): M[] =>
    rulesOf(s)
      .moves(s.position, aims)
      .filter((m) => m.move === aims);
  /** The cell the position gives `aim`, the same in each move, or `null`
   * where the token has no move. */
  const tokenOf = (moves: readonly M[]): number | null =>
    moves.length === 0 ? null : cellOf(moves[0], aim);
  /** The move that sends the token `octant`, if the rules allow it. */
  const sending = (s: State, octant: number): M | null => {
    const moves = movesOf(s);
    const token = tokenOf(moves);
    if (token === null) return null;
    const { x, y } = squareAt(token, s.board);
    const step = OCTANTS[octant];
    const [nx, ny] = [x + step.x, y + step.y];
    if (nx < 0 || ny < 0 || nx >= s.board.w || ny >= s.board.h) return null;
    return moves.find((m) => cellOf(m, toward) === ny * s.board.w + nx) ?? null;
  };
  /** The octant a key names, or `null`. The top row's digits are read as the
   * pad's: a laptop has no pad, and a pad gives a digit only with Num Lock
   * on, so the diagonals would else be out of reach. */
  const keyOctant = (button: number): number | null => {
    const step = numpadDirection(button | MOD_NUM_KEYPAD) ?? cursorDelta(button);
    if (step === null) return null;
    const octant = OCTANTS.findIndex((o) => o.x === step.dx && o.y === step.dy);
    return octant < 0 ? null : octant;
  };

  return {
    newUi: (): PositionUi => ({ aim: null }),

    /** A move, Undo and Redo each call off the aim. */
    changedState(ui: PositionUi): void {
      ui.aim = null;
    },

    /** The token's middle, which a key acts at. */
    keysActAt(s: State, _ui: PositionUi, { tileSize }: { readonly tileSize: number }) {
      const layer = tokenLayer === null ? undefined : s.position[tokenLayer as keyof P];
      const drawn =
        layer === undefined
          ? -1
          : Array.from(layer as ArrayLike<number>).findIndex((v) => v !== 0);
      const token = tokenOf(movesOf(s)) ?? (drawn < 0 ? null : drawn);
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
      const token = tokenOf(movesOf(s));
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
        return sending(s, octant) === null ? -1 : octant;
      };

      if (button === LEFT_BUTTON) {
        if (cell.x === at.x && cell.y === at.y) {
          ui.aim = -1;
          return UI_UPDATE;
        }
        // Away from the token: the octant the press falls in.
        ui.aim = null;
        return sending(s, octantOf(cell.x - at.x, cell.y - at.y));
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
        return was < 0 ? UI_UPDATE : (sending(s, was) ?? UI_UPDATE);
      }
      const octant = keyOctant(button);
      return octant === null ? null : sending(s, octant);
    },
  };
}
