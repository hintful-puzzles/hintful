/**
 * The planner `untangles`: the search's moves of a board of points
 * (`points/untangle.ts`), and the drops that follow them, within a half pixel
 * of the spot and with the same crossings.
 */

import { NO_MOVE_WORTH_MAKING } from "../../contract/hint-refusal.ts";
import { dropsLength } from "../../points/drops-line.ts";
import { extentOf, linesOf, pointsOf, type Rational } from "../../points/points.ts";
import { followsSpot, type Untangling, untanglePlan } from "../../points/untangle.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import type { PositionGesture } from "../input.ts";
import type { PositionDraw } from "../look.ts";
import { type Builder, parOf } from "./planner.ts";

export interface UntanglesMove {
  readonly untangles: string;
}

type Puts = Extract<PositionGesture, { puts: unknown }>;
type Points = Extract<PositionDraw, { points: unknown }>["points"];

function boardOf<P extends Layers, B>(
  { at, lines, density }: Points,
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

/** The point `m` puts and where, or `null` of another move. */
function putBy(gesture: Puts, m: object): { point: number; to: Rational } | null {
  const made = m as Readonly<Record<string, unknown>>;
  if (made["move"] !== gesture.puts) return null;
  const [x, y, d] = gesture.at.map((b) => made[b] as number);
  return { point: made[gesture.point] as number, to: { x, y, d } };
}

export const untanglesPlanner: Builder<UntanglesMove> = <
  P extends Layers,
  M extends { readonly move: string },
  B,
>({
  gesture,
  draw,
}: {
  readonly gesture: PositionGesture;
  readonly draw: PositionDraw;
}) => {
  if (!("puts" in gesture) || !("points" in draw))
    throw new Error("position: untangles, and no point is put");
  const [bx, by, bd] = gesture.at;
  return {
    // The hint's line is two or three times as long as a board needs.
    aims(s: PositionState<P, B>, aux?: string) {
      return parOf(dropsLength(boardOf(draw.points, s), aux));
    },
    plan(s: PositionState<P, B>, aux?: string, snap?: boolean) {
      const plan = untanglePlan(boardOf(draw.points, s), aux, snap);
      if (plan === null) return { ok: false, error: NO_MOVE_WORTH_MAKING } as const;
      return plan.map((facts) => {
        const [{ x, y, d }] = facts.spot;
        const move = {
          move: gesture.puts,
          [gesture.point]: facts.point,
          [bx]: x,
          [by]: y,
          [bd]: d,
        } as unknown as M;
        return { move, facts };
      });
    },
    keepTrack(made, asked, s: PositionState<P, B>) {
      const [got, want] = [putBy(gesture, made), putBy(gesture, asked)];
      if (got === null || want === null || got.point !== want.point) return "off";
      return followsSpot(boardOf(draw.points, s), want.point, got.to, want.to)
        ? "completed"
        : "off";
    },
  };
};
