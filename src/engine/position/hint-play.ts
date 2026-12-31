/** How a planning game's hint makes a step's move, as the player would: by the
 * step its gesture plays, its planner's own, or its targets and verbs. */

import type { GameHint, TargetPlay } from "../contract/game.ts";
import { squareAt } from "../hint/callouts.ts";
import type { PositionMove, PositionState } from "./board.ts";
import { compiled, type Gesture, type PlayedStep } from "./gestures/gesture.ts";
import type { PositionUi } from "./input.ts";
import type { NamedMove } from "./named-move.ts";
import type { Planner, PlannerContext } from "./planners/planner.ts";
import type { Layers } from "./position-runtime.ts";
import type { PositionDrawState } from "./render.ts";

type Verbs<P extends Layers, M, B> = TargetPlay<
  PositionState<P, B>,
  PositionMove<M>,
  PositionUi,
  PositionDrawState,
  unknown
>["verbs"];

type Play<P extends Layers, M extends NamedMove, B> = NonNullable<
  GameHint<
    PositionState<P, B>,
    PositionMove<M>,
    PositionUi,
    PositionDrawState,
    unknown,
    string
  >["play"]
>;

/** What a step's play reads of the game. */
interface On<P extends Layers, M extends NamedMove, B, D extends string> {
  readonly cx: PlannerContext<P, M, B, D>;
  readonly planner: Planner<PositionState<P, B>, M>;
  /** The game's verbs, which make a step that names only its targets, or
   * `null` in a game whose input declares none. */
  readonly verbs: Verbs<P, M, B> | null;
}

/** What a press gives. */
function pressOf<P extends Layers, M, B>({ press }: Gesture<P, M, B>) {
  if (press === null) throw new Error("position: a hint's press, and none is made");
  return press;
}

/** The planner's own way to play a step, or `null` where it has none. */
function plannedStep<P extends Layers, M extends NamedMove, B, D extends string>({
  cx: { drawing, gesture },
  planner,
}: On<P, M, B, D>): PlayedStep<P, M, B> | null {
  const own = planner.gesture?.bind(planner);
  if (own === undefined) return null;
  return (s, _ui, tileSize, m) =>
    own(
      {
        middle: (c) => drawing.middle(s, tileSize, c),
        tap: () => pressOf(gesture).binder,
      },
      s,
      m,
    );
}

/** How the hint makes its steps in the game `on` is of. */
export function playOf<P extends Layers, M extends NamedMove, B, D extends string>(
  on: On<P, M, B, D>,
): Play<P, M, B> {
  const { gesture, drawing } = on.cx;
  const step = gesture.step(drawing) ?? plannedStep(on);
  if (step !== null)
    return { gesture: (s, ui, { tileSize }, m) => step(s, ui, tileSize, m) };
  const { verbs } = on;
  if (verbs === null)
    throw new Error("position: a hint names targets, and the game has no verbs");
  return {
    verbs,
    // A tap makes neither a line nor a journey.
    targets: (s, m) => [
      squareAt(pressOf(gesture).cell(s, compiled(m, "tap at a time")), s.board),
    ],
  };
}
