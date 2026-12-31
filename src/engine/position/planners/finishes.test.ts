/**
 * The planner `finishes`, on the `pegging` fixture: the line it finds, its
 * jump against the compiled move, and Solve. What Pegs' hint says at each rung
 * is the cases of `pegs.cases.yaml`.
 */

import { describe, expect, it } from "vitest";
import * as pegging from "../../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { CURSOR_LEFT, CURSOR_UP } from "../../input/pointer.ts";
import { randomNew } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import type { PositionState } from "../board.ts";
import { positionDeal } from "../deal.ts";
import { positionGame } from "../game.ts";
import { JumpBoard, jumper } from "./finishes.ts";

const game = positionGame("pegging", pegging);
const deal = positionDeal(pegging);
type State = PositionState<pegging.Position, pegging.Dealt>;
const SEEDS = 3;
const boards = game.menu.boards;
const spaceOf = (s: State) => describedSpace(pegging.units, s.board.w, s.board.h);
const rulesOf = (s: State) => pegging.rules(spaceOf(s), s.board.dealt, []);
const stateOf = (p: (typeof boards)[number], seed: string) =>
  game.newState(p, deal(p, randomNew(seed)).desc);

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
    const planner = jumper(
      pegging.planner,
      spaceOf(s),
      s.position,
      rulesOf(s),
      () => [],
    );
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

describe("the cursor of a board with squares it lacks", () => {
  const cross = game.newState(
    game.decodeParams("7x7cross"),
    "OOPPPOOOOPPPOOPPPPPPPPPPHPPPPPPPPPPOOPPPOOOOPPPOO",
  );
  const ds = game.newDrawState(cross, 33);

  it("starts on the first square the board has", () => {
    const { cursor } = game.newUi(cross);
    expect([cursor?.x, cursor?.y]).toEqual([2, 0]);
  });

  it("is refused a square the board lacks, and shown where it is", () => {
    const ui = game.newUi(cross);
    expect(
      game.interpretMove(cross, ui, ds, { x: 0, y: 0 }, CURSOR_LEFT),
    ).not.toBeNull();
    expect([ui.cursor?.x, ui.cursor?.y, ui.cursor?.visible]).toEqual([2, 0, true]);
    // Shown already, there is nothing to update.
    expect(game.interpretMove(cross, ui, ds, { x: 0, y: 0 }, CURSOR_UP)).toBeNull();
    expect([ui.cursor?.x, ui.cursor?.y]).toEqual([2, 0]);
  });
});
