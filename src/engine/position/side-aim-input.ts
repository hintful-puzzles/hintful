/**
 * The input of a planning game whose token is aimed across a side of the
 * tile it stands on, on a tiled board (`space.tiles`): a key names a way of
 * eight, which crosses the side that lies that way, and a press anywhere
 * crosses the side whose sector it falls in. The aim's `toward` is the way
 * across a side, numbered as a roll table reads it (`SIDE_WAYS`). Mirrors
 * the input of upstream cube.c's `interpret_move`.
 */

import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON, stripModifiers } from "../input/pointer.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { type AimingMove, keyStep } from "./aim-input.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  beyondSide,
  pixelOf,
  type Tiled,
  tilingLayout,
  wayOfStep,
  wayToward,
} from "./tiling.ts";

/** Reads binder `name` of move `m`, a cell or a way. */
const binderOf = (m: object, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

/** The pixel a hint clicks to aim the token on tile `at` across its side
 * `way`: the tile beyond that side's center, which lies in the side's
 * sector. */
export function sideClick(tiled: Tiled, ts: number, at: number, way: number): Point {
  return pixelOf(tilingLayout(tiled, ts), ts, beyondSide(tiled.tiles[at], way));
}

/** The input of a game whose token, on a board tiled as `tiledOf` says, is
 * aimed across a side by `aiming`. */
export function sideAimInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { aims, aim, toward }: AimingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  tiledOf: (s: PositionState<P, B>) => Tiled,
) {
  type State = PositionState<P, B>;
  const movesOf = (s: State): M[] =>
    rulesOf(s)
      .moves(s.position, aims)
      .filter((m) => m.move === aims);
  /** The token's tile, the same in each move, or `null` where it has none. */
  const tokenOf = (moves: readonly M[]): number | null =>
    moves.length === 0 ? null : binderOf(moves[0], aim);

  return {
    newUi: (): PositionUi => ({}),

    /** The middle of the token's tile, which a key acts at. */
    keysActAt(s: State, _ui: PositionUi, { tileSize }: { readonly tileSize: number }) {
      const token = tokenOf(movesOf(s));
      if (token === null) return null;
      const tiled = tiledOf(s);
      return pixelOf(tilingLayout(tiled, tileSize), tileSize, tiled.tiles[token]);
    },

    interpretMove(
      s: State,
      _ui: PositionUi,
      { tileSize }: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): M | null {
      const button = stripModifiers(rawButton);
      const moves = movesOf(s);
      const token = tokenOf(moves);
      if (token === null) return null;
      const tiled = tiledOf(s);
      const tile = tiled.tiles[token];
      let way: number | null;
      if (button === LEFT_BUTTON) {
        const center = pixelOf(tilingLayout(tiled, tileSize), tileSize, tile);
        way = wayToward(tile, p.x - center.x, p.y - center.y);
      } else {
        const step = keyStep(button);
        way = step === null ? null : wayOfStep(tile, step.dx, step.dy);
      }
      if (way === null) return null;
      return moves.find((m) => binderOf(m, toward) === way) ?? null;
    },
  };
}
