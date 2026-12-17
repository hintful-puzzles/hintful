/**
 * The planner `folds`, on the `combining` fixture, whose moves are Numgame's:
 * along the hint's own walk on dealt boards, each step one move fewer and
 * ringed on the two cards and the move's button, and Solve as short as the
 * hint's count; its proof of a lost board, and a fold that lands on the place
 * it binds second. The deal
 * `cards` and its `aim` are tested beside it, since the aim is what the
 * planner measures.
 */

import { describe, expect, it } from "vitest";
import * as combining from "../../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import { tierNameOf } from "../../contract/difficulty.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import { randomNew } from "../../random/index.ts";
import type { PositionRules } from "../../solve/position-runtime.ts";
import { cardsPosition } from "../cards-deal.ts";
import { positionGame } from "../game.ts";
import { BUTTON } from "../pick-input.ts";
import { folder } from "./folds.ts";

const fixture = positionGame("combining", combining);
type State = ReturnType<typeof fixture.newState>;
const P = fixture.decodeParams("6");

/** Boards the fixture deals at each of its tiers, with one and two large. */
const BOARDS = ["6l1de", "6l2de", "6l1dn", "6l2dn"].flatMap((params) => {
  const p = fixture.decodeParams(params);
  const rng = randomNew(`folds ${params}`);
  return Array.from({ length: 6 }, () => fixture.newDesc(p, rng).desc);
});

describe("the planner folds", () => {
  it("says a step that leaves one move fewer, ringing its two cards and its button", () => {
    let steps = 0;
    for (const desc of BOARDS) {
      let s: State = fixture.newState(P, desc);
      let left: number | null = null;
      while (fixture.status(s) !== "solved") {
        const planned = fixture.hint.plan(s);
        if (!planned.ok) throw new Error(`${desc}: a hint refused`);
        const [step] = planned.steps;
        const m = step.move as { move: string; a: number; b: number };
        // The count the step says is one fewer than the last step's.
        const said = /finish in (\d+) more/.exec(step.explanation);
        const now = step.rung === "last" ? 1 : Number(said?.[1]);
        if (left !== null) expect(now, desc).toBe(left - 1);
        left = now;
        const marks = stepMarks(step);
        expect(marks.of("ring", BUTTON), desc).toEqual([m.move]);
        expect(new Set(marks.of("ring", CELL).map((p) => p.x)), desc).toEqual(
          new Set([m.a, m.b]),
        );
        s = fixture.executeMove(s, step.move);
        steps++;
      }
      expect(left, desc).toBe(1);
    }
    // Each board is walked in its tier's count: one move at Easy, two at Normal.
    expect(steps).toBe(12 * 1 + 12 * 2);
  });

  it("solves in as few moves as the hint first counts, and finishes the board", () => {
    for (const desc of BOARDS) {
      const s = fixture.newState(P, desc);
      const planned = fixture.hint.plan(s);
      const solved = fixture.solve(s, s);
      if (!planned.ok || solved === undefined || !solved.ok || !("line" in solved.move))
        throw new Error(`${desc}: unsolved`);
      const [step] = planned.steps;
      const said = /finish in (\d+) more/.exec(step.explanation);
      expect(solved.move.line.length, desc).toBe(
        step.rung === "last" ? 1 : Number(said?.[1]),
      );
      expect(fixture.status(fixture.executeMove(s, solved.move)), desc).toBe("solved");
    }
  });

  it("proves a board lost where nothing makes the target, and finishes from the deal", () => {
    // Five products of 1 leave a lone 1, which makes no 7.
    const dealt = fixture.newState(P, "1,1,1,1,1,1=7");
    expect(fixture.mistakes?.noSolution?.(dealt)).toBe(false);
    let s = dealt;
    for (const b of [1, 2, 3, 4, 5])
      s = fixture.executeMove(s, { move: "multiply", a: 0, b });
    expect(fixture.mistakes?.noSolution?.(s)).toBe(true);
    expect(fixture.hint.plan(s)).toMatchObject({ ok: false });
    const solved = fixture.solve(dealt, s);
    if (solved === undefined || !solved.ok || !("line" in solved.move))
      throw new Error("no line from the deal");
    expect(solved.move).toMatchObject({ restart: true });
  });

  it("holds a product past what an Int32Array holds, read from an ID or dealt", () => {
    const product = (s: State) => {
      for (const b of [1, 2, 3, 4, 5])
        s = fixture.executeMove(s, { move: "multiply", a: 0, b });
      return s.position.value[0];
    };
    expect(product(fixture.newState(P, "100,100,100,75,50,25=999"))).toBe(
      100 * 100 * 100 * 75 * 50 * 25,
    );
    // The decks bound what an ID may start with.
    expect(() => fixture.newState(P, "101,1,1,1,1,1=999")).toThrow();
    const p = fixture.decodeParams("6l2dn");
    const { desc } = fixture.newDesc(p, randomNew("held"));
    const dealt = fixture.newState(p, desc);
    expect(dealt.position.value).toBeInstanceOf(Float64Array);
    // The deal's own position, which the planner measures its target on.
    expect(
      cardsPosition(combining.start, Int32Array.of(1, 2, 3, 4, 5, 6)),
    ).toMatchObject({
      value: expect.any(Float64Array),
    });
  });

  it("follows a fold that lands its value on its second place", () => {
    // A sum that empties the first place it binds and sets the second, which
    // is the larger, or the later between equals.
    type Sum = { readonly move: "add"; readonly a: number; readonly b: number };
    type Board = { readonly value: Int32Array };
    const goal = 12;
    const lands = (p: Board, { a, b }: Sum) =>
      a !== b &&
      p.value[a] > 0 &&
      p.value[b] > 0 &&
      (p.value[b] > p.value[a] || (p.value[b] === p.value[a] && b > a));
    const rules: PositionRules<Board, Sum> = {
      moves: (p) =>
        [0, 1, 2, 3].flatMap((a) =>
          [0, 1, 2, 3].flatMap((b) =>
            lands(p, { move: "add", a, b }) ? [{ move: "add" as const, a, b }] : [],
          ),
        ),
      legal: lands,
      play: (p, { a, b }) => {
        const value = p.value.slice();
        value[b] += value[a];
        value[a] = 0;
        return { value };
      },
      finished: (p) => p.value.includes(goal),
      lost: () => false,
      deadEnd: () => null,
      witnesses: () => [],
      callouts: () => ({ w: 4, stated: [], found: [] }),
    };
    const how = {
      folds: "join",
      layer: "value",
      binders: ["a", "b"] as const,
      moves: ["add"],
      signs: ["+"],
      goal: () => goal,
    };
    let p: Board = { value: Int32Array.from([5, 1, 2, 4]) };
    const found = folder(how, p, rules, goal).find();
    if (found.kind !== "found") throw new Error("no line");
    expect(found.line).toHaveLength(3);
    for (const m of found.line) p = rules.play(p, m);
    expect(rules.finished(p)).toBe(true);
  });
});

describe("the deal cards, aimed by what folds makes", () => {
  /** A desc's cards and target. */
  const read = (desc: string) => {
    const [cards = "", target = ""] = desc.split("=");
    return { cards: cards.split(",").map(Number), target: Number(target) };
  };
  const { tiers: difficulty } = fixture.deal;
  if (difficulty === undefined) throw new Error("combining has no tiers");

  it("deals each deck's count, and a target the hint makes in exactly the tier's count", () => {
    let boards = 0;
    for (const params of ["3l0de", "3l2dn", "5l0dn", "6l1de", "6l2dn"]) {
      const p = fixture.decodeParams(params);
      const rng = randomNew(`cards ${params}`);
      const count = p.diff + 1;
      for (let i = 0; i < 6; i++) {
        const { desc } = fixture.newDesc(p, rng);
        const { cards, target } = read(desc);
        expect(cards, desc).toHaveLength(p.w);
        const large = cards.filter((v) => v >= 25);
        expect(large, desc).toHaveLength(p.settings?.["large"] ?? -1);
        expect(new Set(large).size, desc).toBe(large.length);
        for (const v of cards.filter((v) => v < 25)) {
          expect(v, desc).toBeLessThanOrEqual(10);
          expect(cards.filter((x) => x === v).length, desc).toBeLessThanOrEqual(2);
        }
        expect(target, desc).toBeGreaterThanOrEqual(10);
        expect(target, desc).toBeLessThanOrEqual(999);
        // The hint's walk to the target is the tier's count.
        let s = fixture.newState(p, desc);
        let steps = 0;
        while (fixture.status(s) !== "solved") {
          const planned = fixture.hint.plan(s);
          if (!planned.ok) throw new Error(`${desc}: a hint refused`);
          s = fixture.executeMove(s, planned.steps[0].move);
          steps++;
        }
        expect(steps, desc).toBe(count);
        // Solved at its tier, and not below it.
        expect(difficulty.solveAtCap(p, desc, p.diff), desc).toBe("solved");
        if (p.diff > 0)
          expect(difficulty.solveAtCap(p, desc, p.diff - 1), desc).toBe("unsolved");
        boards++;
      }
    }
    expect(boards).toBe(30);
  });

  it("calls a board whose numbers cannot make the target impossible at every tier", () => {
    const p = fixture.decodeParams("6l0dn");
    // Six 1s make at most (1 + 1 + 1) × (1 + 1 + 1).
    for (const cap of [0, 1])
      expect(difficulty.solveAtCap(p, "1,1,1,1,1,1=10", cap)).toBe("impossible");
  });

  it("writes the tier in a full ID alone, and offers it in the Custom form", () => {
    const p = fixture.decodeParams("6l2dn");
    expect(fixture.encodeParams(p, true)).toBe("6l2dn");
    // Neither the tier nor a setting only the deal reads changes the board.
    expect(fixture.encodeParams(p, false)).toBe("6");
    expect(tierNameOf(fixture, p)).toBe("Normal");
    expect(tierNameOf(fixture, fixture.defaultParams())).toBe("Normal");
    expect(fixture.menu?.boards.map((b) => fixture.encodeParams(b, true))).toEqual([
      "6l1de",
      "6l2de",
    ]);
  });
});
