/**
 * The planner `gathers`, on the `tumbling` fixture: its own rolls held to the
 * compiled roll on positions of every menu board, the hint's walk told in
 * legs to the finish, and the plan Solve plays. It was first held to the
 * hand-written Cube's hint and Solve, step by step along walks of dealt boards
 * (`free-form-games-from-their-descriptions` design § "The planner `gathers`
 * (task 3.6)").
 */

import { describe, expect, it } from "vitest";
import * as tumbling from "../../../generated/engine/testing/fixtures/tumbling/tumbling.compiled.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import type { PositionRules } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { positionGame } from "../game.ts";
import { boardTiling } from "../rolls.ts";
import { gatherer } from "./gathers.ts";

const game = positionGame("tumbling", tumbling);
const { hint, solve } = game;
if (hint === undefined || solve === undefined)
  throw new Error("tumbling: no hint or Solve");

type State = PositionState<tumbling.Position, tumbling.Dealt>;
type Rules = PositionRules<tumbling.Position, tumbling.Move, never>;
type Roll = Extract<tumbling.Move, { move: "roll" }>;

const spaceOf = (s: State) => describedSpace(tumbling.units, s.board.w, s.board.h);
const rulesOf = (s: State): Rules =>
  tumbling.rules(spaceOf(s), s.board.dealt, []) as Rules;
const tiledOf = (s: State) => {
  const sizes = s.board.dealt as unknown as Readonly<Record<string, number>>;
  const tiled = boardTiling(tumbling.play, { w: s.board.w, h: 1, diff: 0, sizes });
  if (tiled === null) throw new Error("tumbling: no tiling");
  return tiled;
};
const how = tumbling.planner;
const planner = (s: State, rules: Rules = rulesOf(s), budget: number = how.budget) =>
  gatherer({ ...how, budget }, tiledOf(s), s.position, rules);

const painted = (s: State): number => s.position.blue.reduce((n, b) => n + b, 0);

/** Whether some roll from `s` lands on `goal`, and every one that does leaves
 * it painted. */
function landsPainted(s: State, goal: number): boolean {
  const onto = rulesOf(s)
    .moves(s.position, "roll")
    .filter((m) => s.board.dealt.dest[m.s][m.r] === goal);
  return (
    onto.length > 0 &&
    onto.every((m) => rulesOf(s).play(s.position, m).blue[goal] === 1)
  );
}

/** The roll across side `r` from where the solid stands. */
const rollOf = (s: State, r: number): Roll => ({
  move: "roll",
  s: s.position.at.indexOf(1),
  r,
});

/** Boards each menu board deals. */
const BOARDS = ["c4x4", "t1x2", "o2x2", "i3x3"].flatMap((params) => {
  const p = game.decodeParams(params);
  const rng = randomNew(`gathers ${params}`);
  return Array.from({ length: 2 }, () => ({ p, desc: game.newDesc(p, rng).desc }));
});

describe("the planner gathers", () => {
  it("rolls as the compiled roll does, paint swapped or not", () => {
    let rolls = 0;
    let swaps = 0;
    for (const { p, desc } of BOARDS) {
      const dealt = game.newState(p, desc);
      const rng = randomNew(`gathers rolls ${desc}`);
      for (let k = 0; k < 30; k++) {
        // A position no deal makes, so paint is on tiles and faces alike.
        const odds = [20, 50, 80][k % 3];
        const at = randomUpto(rng, dealt.position.at.length);
        const s: State = {
          ...dealt,
          position: {
            blue: Int32Array.from(dealt.position.blue, () =>
              randomUpto(rng, 100) < odds ? 1 : 0,
            ),
            at: Int32Array.from(dealt.position.at, (_, c) => (c === at ? 1 : 0)),
            paint: Int32Array.from(dealt.position.paint, () => randomUpto(rng, 2)),
          },
        };
        planner(s).agrees();
        for (const m of rulesOf(s).moves(s.position, "roll")) {
          rolls++;
          const after = rulesOf(s).play(s.position, m);
          if (after.blue.some((b, c) => b !== s.position.blue[c])) swaps++;
        }
      }
    }
    expect(rolls).toBeGreaterThan(500);
    expect(swaps).toBeGreaterThan(100);
  });

  it("throws where the compiled roll allows other rolls, or leaves another board", () => {
    const [{ p, desc }] = BOARDS;
    const s = game.newState(p, desc);
    const rules = rulesOf(s);
    expect(() => planner(s, { ...rules, moves: () => [] }).agrees()).toThrow(
      /allows other rolls/,
    );
    const stays: Rules = {
      ...rules,
      play: (q, m) => ({ ...rules.play(q, m), at: q.at }),
    };
    expect(() => planner(s, stays).agrees()).toThrow(/leaves another board/);
  });

  it("tells the plan in legs, each roll by what it does to the tile it lands on", () => {
    const rungs = new Map<string, number>();
    for (const { p, desc } of BOARDS) {
      let s = game.newState(p, desc);
      for (let k = 0; game.status(s) !== "solved"; k++) {
        expect(k, desc).toBeLessThan(200);
        const planned = hint.plan(s);
        if (!planned.ok) throw new Error(`${desc}: ${planned.error}`);
        let at = s;
        for (const [i, step] of planned.steps.entries()) {
          const m = step.move as Roll;
          const after = game.executeMove(at, m);
          const lands = at.board.dealt.dest;
          rungs.set(step.rung, (rungs.get(step.rung) ?? 0) + 1);
          // The ring is the tile the roll lands on.
          expect(stepMarks(step).of("ring", CELL), desc).toEqual([
            { x: lands[m.s][m.r], y: 0 },
          ]);
          const change = painted(after) - painted(at);
          expect(change, desc).toBe(
            step.rung === "collect"
              ? -1
              : step.rung === "drop" || step.rung === "forcedDrop"
                ? 1
                : 0,
          );
          // A roll that changes no paint comes round to its goal where every
          // roll from here onto the goal, and there is one, leaves it painted.
          const [goal] = stepMarks(step).of("outline", CELL);
          if (change === 0 && goal !== undefined)
            expect(step.rung === "comeRound", desc).toBe(landsPainted(at, goal.x));
          // A leg ends where a tile is picked up, and the next begins.
          const begins = i === 0 || planned.steps[i - 1].rung === "collect";
          expect(step.continuesPrevious === true, desc).toBe(!begins);
          at = after;
        }
        expect(game.status(at), desc).toBe("solved");
        s = game.executeMove(s, planned.steps[0].move);
      }
    }
    expect(rungs.get("collect")).toBeGreaterThan(20);
    expect(rungs.get("travel")).toBeGreaterThan(20);
    expect(rungs.get("drop") ?? 0).toBeGreaterThan(0);
  });

  it("comes round to a goal that every roll onto would land a painted face on", () => {
    // Pinned from the hand-written Cube's hint scan, which met it on 30 of
    // 3,561 positions walked: rolled up, down, down, right, left and down.
    let s = game.newState(game.decodeParams("c4x4"), "C264,4");
    for (const r of [2, 3, 3, 1, 0, 3]) s = game.executeMove(s, rollOf(s, r));
    const planned = hint.plan(s);
    if (!planned.ok) throw new Error(planned.error);
    const [step] = planned.steps;
    expect(step.rung).toBe("comeRound");
    const [goal] = stepMarks(step).of("outline", CELL);
    expect(landsPainted(s, goal.x)).toBe(true);
  });

  it("solves from the deal and from a board part-played, and runs out of budget", () => {
    for (const { p, desc } of BOARDS) {
      let s = game.newState(p, desc);
      const solved = solve(s, s);
      if (!solved.ok || !("line" in solved.move)) throw new Error(`${desc}: unsolved`);
      expect(game.status(game.executeMove(s, solved.move)), desc).toBe("solved");
      for (const m of solved.move.line.slice(0, 3)) s = game.executeMove(s, m);
      const later = solve(s, s);
      if (!later.ok || !("line" in later.move)) throw new Error(`${desc}: unsolved`);
      expect(game.status(game.executeMove(s, later.move)), desc).toBe("solved");
    }
    const [{ p, desc }] = BOARDS;
    const s = game.newState(p, desc);
    expect(planner(s, rulesOf(s), 50).find().kind).toBe("out-of-reach");
    expect(planner(s, rulesOf(s), 50).plan().kind).toBe("out-of-reach");
  });
});
