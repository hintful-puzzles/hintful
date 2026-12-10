/**
 * The planner `folds`, on the `combining` fixture, whose moves are Numgame's:
 * its hint and Solve held to the hand-written Numgame's, step by step along
 * the hint's own walk on boards dealt for each of Numgame's menu boards and
 * tiers, its ring on the two cards and the move's button, its proof of a
 * lost board, and a fold that lands on the place it binds second. The deal
 * `cards` and its `aim` are tested beside it, since the aim is what the
 * planner measures.
 */

import { describe, expect, it } from "vitest";
import { numgameHint } from "../../games/numgame/hint.ts";
import { numgameGame } from "../../games/numgame/index.ts";
import { OPS } from "../../games/numgame/solver.ts";
import {
  type NumgameMove,
  type NumgameState,
  executeMove as numgameMove,
  newState as numgameState,
} from "../../games/numgame/state.ts";
import * as combining from "../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import { tierNameOf } from "../contract/difficulty.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import { randomNew } from "../random/index.ts";
import type { PositionRules } from "../solve/position-runtime.ts";
import { folder } from "./folds.ts";
import { positionGame } from "./game.ts";
import { BUTTON } from "./pick-input.ts";

const fixture = positionGame("combining", combining);
type State = ReturnType<typeof fixture.newState>;
const P = fixture.decodeParams("6");

/** The compiled move the hand-written combination is. */
const asCompiled = (m: NumgameMove) => {
  if (m.kind !== "combine") throw new Error("a line, not a combination");
  return {
    move: combining.planner.moves[OPS.indexOf(m.op)],
    a: m.into,
    b: m.from,
  };
};

/** Boards dealt for each of Numgame's menu boards, and its default at each
 * tier. */
const BOARDS = ["l1de", "l2de", "l4de", "l1dn", "l1dt", "l1dh"].flatMap((params) => {
  const p = numgameGame.decodeParams(params);
  const rng = randomNew(`folds ${params}`);
  return Array.from({ length: 4 }, () => numgameGame.newDesc(p, rng).desc);
});

describe("the planner folds", () => {
  it("says every step of the hand-written Numgame's hint, on its walk to the target", () => {
    let steps = 0;
    for (const desc of BOARDS) {
      let theirs: NumgameState = numgameState(numgameGame.decodeParams("l1dn"), desc);
      let ours: State = fixture.newState(P, desc);
      while (fixture.status(ours) !== "solved") {
        const [want, got] = [numgameHint(theirs), fixture.hint.plan(ours)];
        if (!want.ok || !got.ok) throw new Error(`${desc}: a hint refused`);
        const [w, g] = [want.steps[0], got.steps[0]];
        expect(g.explanation, desc).toBe(w.explanation);
        expect(g.rung, desc).toBe(w.rung);
        expect(g.move, desc).toEqual(asCompiled(w.move));
        // The two cards and the move's own button are ringed.
        const { move, a, b } = asCompiled(w.move);
        const marks = stepMarks(g);
        expect(marks.of("ring", BUTTON), desc).toEqual([move]);
        expect(new Set(marks.of("ring", CELL).map((p) => p.x)), desc).toEqual(
          new Set([a, b]),
        );
        theirs = numgameMove(theirs, w.move);
        ours = fixture.executeMove(ours, g.move);
        steps++;
      }
      expect(numgameGame.status(theirs), desc).toBe("solved");
    }
    expect(steps).toBeGreaterThan(BOARDS.length * 2);
  });

  it("solves as the hand-written Numgame did, and finishes the board", () => {
    for (const desc of BOARDS) {
      const theirs = numgameState(numgameGame.decodeParams("l1dn"), desc);
      const ours = fixture.newState(P, desc);
      const [want, got] = [
        numgameGame.solve(theirs, theirs),
        fixture.solve(ours, ours),
      ];
      if (!want.ok || got === undefined || !got.ok)
        throw new Error(`${desc}: unsolved`);
      if (want.move.kind !== "solve" || !("line" in got.move))
        throw new Error("a solve, not a line");
      expect(got.move.line, desc).toEqual(
        want.move.steps.map((s) => asCompiled({ kind: "combine", ...s })),
      );
      expect(fixture.status(fixture.executeMove(ours, got.move)), desc).toBe("solved");
    }
  });

  it("proves a board lost where nothing makes the target, and finishes from the deal", () => {
    // Five products of 1 leave a lone 1, which makes no 7.
    const dealt = fixture.newState(P, "1,1,1,1,1,1=7");
    expect(fixture.hasNoSolution?.(dealt)).toBe(false);
    let s = dealt;
    for (const b of [1, 2, 3, 4, 5])
      s = fixture.executeMove(s, { move: "multiply", a: 0, b });
    expect(fixture.hasNoSolution?.(s)).toBe(true);
    expect(fixture.hint.plan(s)).toMatchObject({ ok: false });
    const solved = fixture.solve(dealt, s);
    if (solved === undefined || !solved.ok || !("line" in solved.move))
      throw new Error("no line from the deal");
    expect(solved.move).toMatchObject({ restart: true });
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
  const { difficulty } = fixture;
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
