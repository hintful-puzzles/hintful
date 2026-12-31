/**
 * The planner `untangles`: the search's moves of a board of points
 * (`points/untangle.ts`), and the drops that follow them, within a half pixel
 * of the spot and with the same crossings.
 */

import { NO_MOVE_WORTH_MAKING } from "../../contract/hint-refusal.ts";
import { extentOf, linesOf, pointsOf } from "../../points/points.ts";
import { followsSpot, type Untangling, untanglePlan } from "../../points/untangle.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import type { PointsDraw } from "../points-draw.ts";
import type { Builder, PlannerContext } from "./planner.ts";

export interface UntanglesMove {
  readonly untangles: string;
}

function boardOf<P extends Layers, B>(
  { at, lines, density }: PointsDraw["points"],
  s: PositionState<P, B>,
): Untangling {
  const n = s.board.w;
  const joined = (s.board.dealt as Record<string, number[][]>)[lines];
  return {
    n,
    w: extentOf(n, density),
    lines: linesOf(joined),
    pts: pointsOf(s.position, at),
  };
}

export const untanglesPlanner: Builder<UntanglesMove> = <
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>({
  gesture: { puts },
  drawing: { points },
}: PlannerContext<P, M, B, D>) => {
  if (puts === undefined || points === undefined)
    throw new Error("position: untangles, and no point is put");
  return {
    plan(s: PositionState<P, B>, aux?: string, snap?: boolean) {
      const plan = untanglePlan(boardOf(points, s), aux, snap);
      if (plan === null) return { ok: false, error: NO_MOVE_WORTH_MAKING } as const;
      return plan.map((facts) => ({
        move: puts.make(facts.point, facts.spot[0]) as M,
        facts,
      }));
    },
    keepTrack(made, asked, s: PositionState<P, B>) {
      const [got, want] = [puts.read(made), puts.read(asked)];
      if (got === null || want === null || got.point !== want.point) return "off";
      return followsSpot(boardOf(points, s), want.point, got.to, want.to)
        ? "completed"
        : "off";
    },
  };
};
