/**
 * The planner `homing`: its steps on boards whose hole finishes on any cell,
 * and on the `shunting` fixture, whose bay finishes first, the line it plays
 * by the compiled rules, its facts, and the game dealt, hinted and solved
 * with it.
 */

import { describe, expect, it } from "vitest";
import * as shunting from "../../../generated/engine/testing/fixtures/shunting/shunting.compiled.ts";
import { PUZZLE_NOT_REASONABLE } from "../../contract/hint-refusal.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import { NO_SOLUTION } from "../../contract/solve-failure.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import type { PositionRules } from "../../solve/position-runtime.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import { arranged } from "../deal.ts";
import { positionGame } from "../game.ts";
import { pieceKind } from "../tiles.ts";
import { homingLine, homingStep } from "./homing.ts";

/** The cells beside `c`. */
const beside = (w: number, h: number, c: number): number[] => [
  ...(c % w > 0 ? [c - 1] : []),
  ...(c % w < w - 1 ? [c + 1] : []),
  ...(c >= w ? [c - w] : []),
  ...(c < w * (h - 1) ? [c + w] : []),
];

describe("a step towards home", () => {
  it.each([
    [2, 2],
    [2, 5],
    [5, 2],
    [3, 3],
    [4, 3],
    [3, 5],
    [5, 5],
  ])("finishes a %i by %i board, whichever cell the hole finishes on", (w, h) => {
    const size = w * h;
    for (let end = 0; end < size; end++) {
      const rng = randomNew(`homing-${w}x${h}-${end}`);
      for (let n = 0; n < 4; n++) {
        const home = Array.from({ length: size }, (_, c) => c);
        let hole = end;
        const slide = (to: number): void => {
          expect(beside(w, h, hole)).toContain(to);
          [home[hole], home[to]] = [home[to], home[hole]];
          hole = to;
        };
        for (let i = 0; i < 10 * size; i++) {
          const next = beside(w, h, hole);
          slide(next[randomUpto(rng, next.length)]);
        }
        for (let left = 5 * size ** 3; ; left--) {
          expect(left).toBeGreaterThan(0);
          const step = homingStep({ w, h, home, hole });
          if (step === "done") break;
          if (step === "stuck") throw new Error(`stuck at ${home}`);
          slide(step.to);
        }
        expect(home).toEqual(Array.from({ length: size }, (_, c) => c));
      }
    }
  });

  it("is none where the last corner cannot be finished", () => {
    expect(homingStep({ w: 2, h: 2, home: [1, 0, 2, 3], hole: 3 })).toBe("stuck");
  });
});

const game = positionGame("shunting", shunting);
const at = (params: string, desc: string) =>
  game.newState(game.decodeParams(params), desc);

describe("a line that brings pieces home", () => {
  const spaceOf = (w: number, h: number) => describedSpace(shunting.units, w, h);

  /** The line from `truck` on a board `w` by `h`, by `rules`. */
  const lineOf = (
    w: number,
    h: number,
    truck: readonly number[],
    rules: PositionRules<shunting.Position, shunting.Move> = shunting.rules(
      spaceOf(w, h),
      {},
      [],
    ),
  ) =>
    homingLine(
      shunting.planner,
      rules,
      shunting.finishedLayers(spaceOf(w, h), {}).truck,
      { w, h },
      { truck: Int32Array.from(truck) },
    );

  it("says whose place each move is for, and which pieces stay", () => {
    const { position } = at(
      "3x4",
      game.newDesc(game.decodeParams("3x4"), randomNew("facts")).desc,
    );
    const line = lineOf(3, 4, [...position.truck]);
    if (line === null) throw new Error("no line");
    const rules = shunting.rules(spaceOf(3, 4), {}, []);
    let p = position;
    const moved: number[] = [];
    let held: number | null = null;
    let restored = 0;
    for (const { move, facts } of line) {
      // A truck's number is its place here.
      expect(facts.goal).toBe(facts.home);
      if (held !== null) expect(facts.goal).toBe(held);
      const truck = p.truck[move.t];
      moved.push(truck);
      held = truck === facts.goal && move.e === facts.home ? null : facts.goal;
      if (truck !== facts.goal && move.e === truck && facts.stays) restored++;
      p = rules.play(p, move);
    }
    expect(held).toBeNull();
    expect(rules.finished(p)).toBe(true);
    line.forEach(({ facts }, i) => {
      expect(facts.stays).toBe(!moved.slice(i + 1).includes(moved[i]));
    });
    // Vacuity: a truck moved aside for another was put back.
    expect(restored).toBeGreaterThan(0);
  });

  it("is empty on a finished board, and none where nothing finishes it", () => {
    expect(lineOf(2, 2, [0, 1, 2, 3])).toEqual([]);
    expect(lineOf(2, 2, [0, 2, 1, 3])).toBeNull();
  });

  it("is refused where the rules do not change the places it plans", () => {
    const rules = shunting.rules(spaceOf(2, 2), {}, []);
    const start = [1, 0, 2, 3];
    expect(() => lineOf(2, 2, start, { ...rules, play: (p) => p })).toThrow(
      "shunt: the hole and a piece beside it do not change places",
    );
    // Only down a column.
    const moves = (p: shunting.Position) =>
      rules.moves(p).filter((m) => m.e % 2 === m.t % 2);
    expect(() => lineOf(2, 2, start, { ...rules, moves })).toThrow(
      "shunt: the hole cannot go from 1 to 0",
    );
  });
});

describe("a game whose pieces are brought home", () => {
  it("deals every order its moves can finish but the finished one, mended or not", () => {
    const p = game.decodeParams("2x2");
    const seen = new Set<string>();
    for (let n = 0; n < 200; n++) {
      const { desc } = game.newDesc(p, randomNew(`order-${n}`));
      const s = game.newState(p, desc);
      expect(game.status(s)).toBe("ongoing");
      expect(game.mistakes?.noSolution?.(s)).toBe(false);
      seen.add(desc);
    }
    // Half of the 24 orders can finish, and one of them has.
    expect(seen.size).toBe(11);
  });

  it("is refused a deal whose swap mends nothing, or that has none to swap", () => {
    const sp = describedSpace(shunting.units, 2, 2);
    const deal = (over: Partial<typeof shunting.start>) =>
      arranged(
        { ...shunting.start, broken: () => true, ...over },
        shunting.rules(sp, {}, []),
        sp,
        {},
        4,
        randomNew("mend"),
      );
    expect(() => deal({})).toThrow("mends nothing");
    expect(() => deal({ swaps: () => [1] })).toThrow("no two cells to swap");
  });

  it("is hinted to its finish on its trucks, and solved by the same line", () => {
    const kind = pieceKind(shunting.play.draw);
    const rungs = new Set<string>();
    for (const params of ["2x2", "3x2", "3x3", "4x3", "3x5"])
      for (let n = 0; n < 5; n++) {
        const p = game.decodeParams(params);
        const start = game.newState(
          p,
          game.newDesc(p, randomNew(`${params}-${n}`)).desc,
        );
        const plan = game.hint.plan(start);
        if (!plan.ok) throw new Error(plan.error.toString());
        let s = start;
        for (const step of plan.steps) {
          rungs.add(step.rung);
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          const { e, t } = step.move as shunting.ShuntMove;
          const marks = stepMarks(step);
          expect([...marks.of("ring", kind)]).toEqual([s.position.truck[t]]);
          // The bay, which is no truck, is named by its number too.
          expect([...marks.of("outline", kind)]).toEqual(
            step.rung === "parked" ? [s.position.truck[e]] : [],
          );
          expect(game.hint.play.targets?.(s, step.move, step)).toEqual([
            { x: t % p.w, y: Math.floor(t / p.w) },
          ]);
          s = game.executeMove(s, step.move);
        }
        expect(game.status(s)).toBe("solved");
        const solved = game.solve(start, start);
        if (!solved.ok) throw new Error("no solution");
        // It lands where the steps did, the positions it passed kept beside.
        expect(game.executeMove(start, solved.move)).toEqual({
          ...s,
          via: expect.any(Array),
        });
      }
    expect([...rungs].sort()).toEqual(["aside", "parked"]);
  });

  it("says where nothing finishes a board", () => {
    const s = at("2x2", "0,2,1,3");
    expect(game.mistakes?.noSolution?.(s)).toBe(true);
    expect(game.hint.plan(s)).toEqual({ ok: false, error: PUZZLE_NOT_REASONABLE });
    expect(game.solve(s, s)).toEqual({ ok: false, error: NO_SOLUTION });
  });
});
