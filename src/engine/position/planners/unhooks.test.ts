/** The planner `unhooks`, on boards of the `hooking` fixture: how far it
 * searches, and what it says of a move on a board whose ends are to be brought
 * home. Its steps on boards whose ropes are taken out are pinned in
 * `knots.cases.yaml`. */

import { describe, expect, it } from "vitest";
import * as hooking from "../../../generated/engine/testing/fixtures/hooking/hooking.compiled.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { positionParts } from "../game.ts";
import { hookedOf, taskOf } from "../hooked-ropes/layers.ts";
import { finishing } from "../hooked-ropes/search.ts";
import type { PlannerContext } from "./planner.ts";
import { type UnhooksMove, unhooksPlanner } from "./unhooks.ts";

const game = positionParts("hooking", hooking);
const HOW: UnhooksMove = {
  unhooks: "carry",
  takes: "takeOut",
  from: "f",
  to: "t",
  pegs: "peg",
  tangle: "tangle",
  homes: "home",
  fixed: "fixed",
  budget: 400,
};

type Cx = PlannerContext<
  hooking.Position,
  hooking.Move,
  hooking.Dealt,
  hooking.DeadEndId
>;
// All it reads of its game.
const cx = {
  spaceOf: (s) => describedSpace(hooking.units, s.board.w, s.board.h),
} as Pick<Cx, "spaceOf"> as Cx;
const planner = unhooksPlanner(cx, HOW);

const opened = (params: string, desc: string) =>
  game.newState(game.decodeParams(params), desc);

/** The first step planned from `desc`, or the refusal. */
function planned(params: string, desc: string) {
  const plan = planner.plan(opened(params, desc));
  if (!Array.isArray(plan)) throw new Error("no plan");
  return plan[0];
}

describe("the planner unhooks", () => {
  it("searches further on a small board than its budget of positions", () => {
    // Dealt with an end of every rope fixed, then played eight moves at random.
    const s = opened(
      "4x4r4",
      "6f-7:228.248:178.220:297.183;14f-10:328.160;8f-5:281.198;9-13f:325.259:219.221/0101000010111",
    );
    const board = hookedOf(4, s.position.peg, s.position.tangle);
    expect(finishing(board, HOW.budget, taskOf(HOW, s.position)).kind).toBe(
      "out-of-reach",
    );
    const plan = planner.plan(s);
    expect(Array.isArray(plan) ? plan : null).toHaveLength(1);
  });

  it("says an end lands in a socket of its rope, and that it clears another's", () => {
    // The first rope's end lies in the second's socket.
    const { move, facts } = planned("4x4r2P", "0-15;12-13//0-3;12-15");
    expect(move).toEqual({ move: "carry", f: 15, t: 3 });
    expect(facts).toMatchObject({ home: true, clears: true, left: 2 });
  });

  it("says of no rope that it is freed, where none is taken out", () => {
    const { facts } = planned("4x4r2P", "0-3:200.225;12-15:200.180/10/0-3;12-15");
    expect(facts).toMatchObject({ freed: [], comesOff: false, takesOut: false });
    // The same move, where the ropes are to be taken out.
    const { facts: out } = planned("4x4r2", "0-3:200.225;12-15:200.180/10");
    expect(out).toMatchObject({ freed: [12, 15], unhooked: [12, 15] });
  });
});
