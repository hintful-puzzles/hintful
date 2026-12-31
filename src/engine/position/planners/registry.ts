/** The planners of a planning game's hint, registered. */

import type { Layers } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import type { PlannerName } from "../planners.ts";
import { type BringsMove, bringsPlanner } from "./brings.ts";
import { type ClearsMove, clearsPlanner } from "./clears.ts";
import { type FinishesMove, finishesPlanner } from "./finishes.ts";
import { type FoldsMove, foldsPlanner } from "./folds.ts";
import { type FollowsMove, followsPlanner } from "./follows.ts";
import { type GathersMove, gathersPlanner } from "./gathers.ts";
import { type HomingMove, homingPlanner } from "./homing.ts";
import { type JourneysMove, journeysPlanner } from "./journeys.ts";
import { type LooksMove, looksPlanner } from "./looks.ts";
import { type MendsMove, mendsPlanner, mendsSorter } from "./mends.ts";
import { type MergesMove, mergesPlanner } from "./merges.ts";
import type {
  Builder,
  Planner,
  PlannerContext,
  Sorter,
  SorterContext,
} from "./planner.ts";
import { type PushesMove, pushesPlanner } from "./pushes.ts";
import { type ReachesMove, reachesPlanner, reachesSorter } from "./reaches.ts";
import { type SlidesMove, slidesPlanner } from "./slides.ts";
import { type StagesMove, stagesPlanner } from "./stages.ts";
import { type TogglesMove, togglesPlanner } from "./toggles.ts";
import { type ToursMove, toursPlanner } from "./tours.ts";
import { type UnhooksMove, unhooksPlanner } from "./unhooks.ts";
import { type UntanglesMove, untanglesPlanner } from "./untangles.ts";

/** What each planner is told of its move, under the key that names it. */
export interface PlannerMoves {
  readonly toggles: TogglesMove;
  readonly homing: HomingMove;
  readonly journeys: JourneysMove;
  readonly follows: FollowsMove;
  readonly slides: SlidesMove;
  readonly stages: StagesMove;
  readonly looks: LooksMove;
  readonly clears: ClearsMove;
  readonly finishes: FinishesMove;
  readonly reaches: ReachesMove;
  readonly mends: MendsMove;
  readonly merges: MergesMove;
  readonly brings: BringsMove;
  readonly tours: ToursMove;
  readonly pushes: PushesMove;
  readonly folds: FoldsMove;
  readonly gathers: GathersMove;
  readonly untangles: UntanglesMove;
  readonly unhooks: UnhooksMove;
}

const PLANNERS: { readonly [K in PlannerName]: Builder<PlannerMoves[K]> } = {
  toggles: togglesPlanner,
  homing: homingPlanner,
  journeys: journeysPlanner,
  follows: followsPlanner,
  slides: slidesPlanner,
  stages: stagesPlanner,
  looks: looksPlanner,
  clears: clearsPlanner,
  finishes: finishesPlanner,
  reaches: reachesPlanner,
  mends: mendsPlanner,
  merges: mergesPlanner,
  brings: bringsPlanner,
  tours: toursPlanner,
  pushes: pushesPlanner,
  folds: foldsPlanner,
  gathers: gathersPlanner,
  untangles: untanglesPlanner,
  unhooks: unhooksPlanner,
};

/** The key `how` names its planner by. A compiled planner has exactly one, so
 * the registry's order decides nothing. */
export function plannerKey(how: object): PlannerName {
  const keys = (Object.keys(PLANNERS) as PlannerName[]).filter((k) => k in how);
  if (keys.length !== 1)
    throw new Error(`position: a planner is named by one key, and this by [${keys}]`);
  return keys[0];
}

/** The planner `how` names, built for one game. */
export function buildPlanner<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  how: PlannerMoves[PlannerName],
): Planner<PositionState<P, B>, M> {
  // The key pairs the builder with what it is told, which the union of them
  // does not narrow.
  const build = PLANNERS[plannerKey(how)] as Builder<never>;
  return build(cx, how as never);
}

/** The planners that offer a deal the word on whether a start can be
 * sorted. */
const SORTERS: { readonly [K in PlannerName]?: Sorter<PlannerMoves[K]> } = {
  reaches: reachesSorter,
  mends: mendsSorter,
};

/** Whether a position can be sorted, by the planner `how` names. Throws where
 * it cannot say, since a deal that took that for yes would deal boards nothing
 * finishes. */
export function sorterBy<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: PlannerMoves[PlannerName],
  cx: SorterContext<P, M, D>,
): (position: P) => boolean {
  const key = plannerKey(how);
  const sorter = SORTERS[key] as Sorter<never> | undefined;
  if (sorter === undefined)
    throw new Error(`position: the planner ${key} cannot say what can be sorted`);
  return sorter(how as never, cx);
}
