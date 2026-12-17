/**
 * The planner `looks`, on the `pouring` fixture: its measure, its hint and
 * Solve, the press that names the tint it shows, and the deal of tints at
 * random whose limit is the planner's count and the spare pours.
 */

import { describe, expect, it } from "vitest";
import * as pouring from "../../../generated/engine/testing/fixtures/pouring/pouring.compiled.ts";
import { GAME_OVER } from "../../contract/hint-refusal.ts";
import { NO_SOLUTION_FROM_HERE } from "../../contract/solve-failure.ts";
import { randomNew } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import type { PositionState } from "../board.ts";
import { colorWord } from "../colors-draw.ts";
import { positionGame } from "../game.ts";
import { looksLine, regionScore } from "./looks.ts";

const game = positionGame("pouring", pouring);
type State = PositionState<pouring.Position, pouring.Dealt>;
const read = (params: string, desc: string): State =>
  game.newState(game.decodeParams(params), desc);
const rulesOf = (s: State) =>
  pouring.rules(describedSpace(pouring.units, s.board.w, s.board.h), s.board.dealt, []);
const spaceOf = (s: State) => describedSpace(pouring.units, s.board.w, s.board.h);
const pour = (k: number) => ({ move: "pour", k }) as const;

describe("the measure of a region grown from a cell", () => {
  const adj = describedSpace([], 3, 2).adj4;
  it("is the most changes of value to a cell, how many are that far, and the region", () => {
    // 0 0 1
    // 2 1 1
    expect(regionScore([0, 0, 1, 2, 1, 1], adj, 0)).toEqual([1, 4, -2]);
    // From the far corner, every other cell is one change away.
    expect(regionScore([0, 0, 1, 2, 1, 1], adj, 5)).toEqual([1, 3, -3]);
    expect(regionScore([4, 4, 4, 4, 4, 4], adj, 2)).toEqual([0, 6, -6]);
  });
});

describe("a planner that looks ahead, on `pouring`", () => {
  const boards = game.menu?.boards ?? [];

  it("deals an unfinished board whose limit is its own count and the spare pours", () => {
    for (const p of boards)
      for (let n = 0; n < 6; n++) {
        const { desc } = game.newDesc(p, randomNew(`pour-${n}`));
        const s = game.newState(p, desc);
        expect(game.status(s)).toBe("ongoing");
        // Each square's tint is one the board is dealt.
        expect(Math.max(...s.position.tint)).toBeLessThan(s.board.dealt.shades);
        const unlimited = pouring.rules(
          spaceOf(s),
          { ...s.board.dealt, limit: Number.POSITIVE_INFINITY },
          [],
        );
        const { line, finished } = looksLine(
          pouring.planner,
          unlimited,
          spaceOf(s),
          s.position,
        );
        expect(finished).toBe(true);
        const spare = game.encodeParams(p, true).match(/m(\d+)/)?.[1];
        expect(s.board.dealt.limit).toBe(line.length + Number(spare));
      }
  });

  it("is asked again after each pour, finishes its boards in time and names each tint", () => {
    let said = 0;
    for (const p of boards)
      for (let n = 0; n < 6; n++) {
        const start = game.newState(p, game.newDesc(p, randomNew(`hint-${n}`)).desc);
        let s = start;
        for (let made = 0; game.status(s) === "ongoing"; made++) {
          expect(made).toBeLessThan(s.board.dealt.limit);
          const plan = game.hint.plan(s);
          if (!plan.ok) throw new Error(String(plan.error));
          const [step] = plan.steps;
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          const { k } = step.move as pouring.PourMove;
          expect(step.explanation).toContain(`Pour ${colorWord(k).light}`);
          said++;
          s = game.executeMove(s, step.move);
        }
        expect(game.status(s)).toBe("solved");
        const solved = game.solve(start, start);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.executeMove(start, solved.move).position).toEqual(s.position);
      }
    expect(said).toBeGreaterThan(boards.length * 6);
  });

  it("makes the first of the best moves, tried two ahead, from the spout", () => {
    // 1 0 0
    // 2 2 0
    // The spout is the bottom right 0. Pouring 1 joins one square, after
    // which a 2 finishes; pouring 2 joins two, after which a 1 does. Both
    // finish at the second pour, so the first the rules list, 1, is made.
    const s = read("3x2c3m0", "100220,5");
    const { line, finished } = looksLine(
      pouring.planner,
      rulesOf(s),
      spaceOf(s),
      s.position,
    );
    expect(finished).toBe(true);
    expect(line).toEqual([pour(1), pour(2)]);
  });

  it("looks as many moves ahead as it is told, no more and no fewer", () => {
    // 2 2 2
    // 2 0 0
    // 0 1 2
    // Looking one ahead plans 0 2 0 1, and three ahead 1 0 2.
    const s = read("3x3c3m0", "222200012,9");
    const { line } = looksLine(pouring.planner, rulesOf(s), spaceOf(s), s.position);
    expect(line).toEqual([pour(0), pour(1), pour(0), pour(2)]);
  });

  it("deals no finished board, where one is as likely as not", () => {
    const p = game.decodeParams("2x1c2m0");
    for (let n = 0; n < 16; n++) {
      const s = game.newState(p, game.newDesc(p, randomNew(`even-${n}`)).desc);
      expect(s.position.tint[0]).not.toBe(s.position.tint[1]);
      expect(s.board.dealt.limit).toBe(1);
    }
  });

  it("refuses where its line runs out of pours, and on a lost board", () => {
    // Two pours finish it, and the limit allows one.
    const s = read("3x2c3m0", "100220,1");
    expect(game.hint.plan(s)).toEqual({ ok: false, error: NO_SOLUTION_FROM_HERE });
    expect(game.solve(s, s)).toEqual({ ok: false, error: NO_SOLUTION_FROM_HERE });
    const lost = game.executeMove(s, pour(2));
    expect(game.status(lost)).toBe("lost");
    expect(game.hint.plan(lost)).toEqual({ ok: false, error: GAME_OVER });
  });

  it("pours a square's tint where it is pressed, and has the hint press beside the spout's", () => {
    const s = read("3x2c3m0", "100220,5");
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, 48);
    const at = (x: number, y: number) => {
      const half = 24;
      // The board's border is half a square.
      return { x: 24 + x * 48 + half, y: 24 + y * 48 + half };
    };
    const press = (x: number, y: number) => {
      const { x: px, y: py } = at(x, y);
      return game.interpretMove(s, ui, ds, { x: px, y: py }, 0x200);
    };
    expect(press(0, 0)).toEqual(pour(1));
    expect(press(0, 1)).toEqual(pour(2));
    // The spout's own tint pours nothing.
    expect(press(2, 0)).toBeNull();
    // Of the two 2s, the one beside a square the pour changes.
    expect(game.hint.play.targets?.(s, pour(2), undefined as never)).toEqual([
      { x: 1, y: 1 },
    ]);
  });
});
