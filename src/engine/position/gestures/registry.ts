/** The gestures of a planning game's player, registered. */

import { kindsByOneKey } from "../../contract/kinds.ts";
import type { AimingMove } from "../aim-input.ts";
import type { BlockGesture } from "../block-input.ts";
import type { LiftingMove, TapGesture } from "../input.ts";
import type { CarryingMove } from "../journey.ts";
import type { SlidingMove } from "../line-slide.ts";
import type { NamedMove } from "../named-move.ts";
import type { PickingMove } from "../pick-input.ts";
import type { PointGesture } from "../points-input.ts";
import type { Layers } from "../position-runtime.ts";
import { aimsGesture } from "./aims.ts";
import { blockGesture } from "./block.ts";
import { carriesGesture } from "./carries.ts";
import type { BoardMoves, Gesture, GestureGame, GestureKind } from "./gesture.ts";
import { liftsGesture } from "./lifts.ts";
import { picksGesture } from "./picks.ts";
import { putsGesture } from "./puts.ts";
import { slidesGesture } from "./slides.ts";
import { tapGesture } from "./tap.ts";

/** What each gesture is told, under the key that tells it: the move it makes,
 * or, where that key is another gesture's too, the binder a press gives. */
interface GestureKinds {
  readonly tap: TapGesture;
  readonly block: BlockGesture;
  readonly carries: CarryingMove;
  readonly aims: AimingMove;
  readonly lifts: LiftingMove;
  readonly slides: SlidingMove;
  readonly picks: PickingMove;
  readonly puts: PointGesture;
}

/** How a planning game is played. */
export type PositionGesture = GestureKinds[keyof GestureKinds];

const GESTURES: { readonly [K in keyof GestureKinds]: GestureKind<GestureKinds[K]> } = {
  tap: tapGesture,
  block: blockGesture,
  carries: carriesGesture,
  aims: aimsGesture,
  lifts: liftsGesture,
  slides: slidesGesture,
  picks: picksGesture,
  puts: putsGesture,
};

/** The gestures, each asked for by the key it is told by. */
export const gestureKinds = kindsByOneKey<GestureKinds>(
  GESTURES,
  "position: a gesture is told",
);

/** The moves `gesture` makes that are not one compiled move by its name. */
export const boardMovesOf = (gesture: PositionGesture): BoardMoves =>
  gestureKinds.read(gesture, (key, told) => GESTURES[key].moves(told));

/** The gesture `gesture` states, made for one game. */
export const gestureBy = <P extends Layers, M extends NamedMove, B, D extends string>(
  gesture: PositionGesture,
  game: GestureGame<P, M, B, D>,
): Gesture<P, M, B> => ({
  ...gestureKinds.read(gesture, (key, told) => GESTURES[key].make(told, game)),
  moves: boardMovesOf(gesture),
});
