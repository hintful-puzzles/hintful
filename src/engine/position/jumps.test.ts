/**
 * The planner `finishes`, on the `pegging` fixture: the line it finds against
 * the hand-written Pegs' search, its jump against the compiled move, and Solve.
 * What Pegs' hint says at each rung is the hand-written game's, until it is
 * flipped (`cell-to-cell-games-from-their-descriptions` task 2.5).
 */

import { describe, expect, it } from "vitest";
import { newDesc } from "../../games/pegs/generator.ts";
import { findFinish } from "../../games/pegs/solver.ts";
import * as pegs from "../../games/pegs/state.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import type { PositionState } from "./board.ts";
import { positionGame } from "./game.ts";
import { JumpBoard, jumper } from "./jumps.ts";

const game = positionGame("pegging", pegging);
type State = PositionState<pegging.Position, pegging.Dealt>;
const SEEDS = 3;
const boards = pegs.menu.boards;
const paramsOf = (p: pegs.PegsParams) => game.decodeParams(pegs.encodeParams(p, true));
const spaceOf = (s: State) => describedSpace(pegging.units, s.board.w, s.board.h);
const rulesOf = (s: State) => pegging.rules(spaceOf(s), s.board.dealt, []);
const stateOf = (p: pegs.PegsParams, seed: string) =>
  game.newState(paramsOf(p), newDesc(p, randomNew(seed)).desc);

describe("the first jump of the line", () => {
  it("is the hand-written search's, on every menu board", () => {
    let seen = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const s = stateOf(p, `line-${n}`);
        const mine = game.hint.plan(s);
        const theirs = findFinish(
          pegs.newState(p, newDesc(p, randomNew(`line-${n}`)).desc),
        );
        if (theirs.kind !== "found")
          throw new Error("the hand-written search found none");
        if (!mine.ok) throw new Error(String(mine.error));
        const [j] = theirs.line;
        expect(mine.steps[0].move).toEqual({
          move: "jump",
          f: j.from,
          o: j.over,
          t: j.to,
        });
        seen++;
      }
    expect(seen).toBe(boards.length * SEEDS);
  });
});

describe("a planner that finishes, on `pegging`", () => {
  it("is asked again after each jump and leaves one peg on every board it is dealt", () => {
    let said = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const start = stateOf(p, `finishes-${n}`);
        let s = start;
        while (game.status(s) === "ongoing") {
          const plan = game.hint.plan(s);
          if (!plan.ok) throw new Error(String(plan.error));
          const [step] = plan.steps;
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          said++;
          s = game.executeMove(s, step.move);
        }
        expect(game.status(s)).toBe("solved");
        const solved = game.solve(start, start);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.status(game.executeMove(start, solved.move))).toBe("solved");
      }
    expect(said).toBeGreaterThan(boards.length * SEEDS);
  });

  it("says the last jump as the one that finishes", () => {
    // Two pegs side by side with a hole beyond: one jump leaves one peg.
    const s = game.newState(game.decodeParams("3x3random"), "PPHOOOOOO");
    const plan = game.hint.plan(s);
    if (!plan.ok) throw new Error(String(plan.error));
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].rung).toBe("last");
  });

  it("refuses a board nothing finishes, a peg being cut off", () => {
    // The peg in the corner has none beside it and none can arrive.
    const s = game.newState(game.decodeParams("5x1random"), "PPHOP");
    expect(game.hint.plan(s).ok).toBe(false);
  });

  it("throws where the compiled move leaves another board than the jump planned", () => {
    const s = stateOf(boards[0], "agrees");
    const planner = jumper(pegging.planner, spaceOf(s), s.position);
    const found = planner.find();
    if (found.kind !== "found") throw new Error("no line");
    const [j] = found.line;
    const rules = rulesOf(s);
    expect(() => planner.agrees(s.position, j, rules)).not.toThrow();
    const other = { ...rules, play: (p: pegging.Position) => p };
    expect(() => planner.agrees(s.position, j, other)).toThrow("another board");
    const fewer = { ...rules, moves: () => [] };
    expect(() => planner.agrees(s.position, j, fewer)).toThrow("other jumps");
  });
});

describe("the geometry of the board", () => {
  it("has every jump between two squares in a line, and none through an off one", () => {
    // 3 wide: a peg square, then an off one, then a peg square: no jump.
    const board = new JumpBoard([1, 2, 1, 1, 1, 1], 1, 2, 3, 2);
    const jumps = [...board.jumps];
    expect(jumps.length % 3).toBe(0);
    for (let k = 0; k < jumps.length; k += 3) {
      const [a, o, t] = [jumps[k], jumps[k + 1], jumps[k + 2]].map(
        (i) => board.squares[i],
      );
      expect(board.squares).not.toContain(1);
      expect(Math.abs(a - t)).toBeGreaterThan(1);
      expect(Math.abs(a - o)).toBe(Math.abs(o - t));
    }
  });
});
