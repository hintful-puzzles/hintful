/**
 * The finished board of a network: found from its pieces on the `wiring`
 * fixture, against every board its moves reach, and the fixture as a game,
 * whose hint and Solve go to it.
 */

import { describe, expect, it } from "vitest";
import * as wiring from "../../generated/engine/testing/fixtures/wiring/wiring.compiled.ts";
import { stepMarks } from "../contract/hint-words.ts";
import { SOLUTION_UNKNOWN } from "../contract/solve-failure.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { moveEffect } from "../solve/position-runtime.ts";
import { positionPlay } from "./board.ts";
import { shuffledTree } from "./deal.ts";
import { grownFinish } from "./finished.ts";
import { positionGame } from "./game.ts";
import { wiredKind } from "./network-draw.ts";
import { networkTree, parityAllows, reachOfMoves } from "./network-finish.ts";
import { plannedSlides } from "./slide-plan.ts";

const { tree } = wiring.start;
const { gesture } = wiring.play;
const on = positionPlay("wiring", wiring, { sliding: gesture, places: "wire" });
type State = Parameters<typeof on.rulesOf>[0];

/** The start this board deals, and its tree as `aux`. */
function dealt([w, h, round, walls]: readonly number[], seed: string) {
  const sp = describedSpace(wiring.units, w, h);
  const p = { w, h, diff: 0, sizes: { round }, settings: { walls, turns: 0 } };
  const made = shuffledTree<wiring.Position, wiring.Move, wiring.Dealt>(
    wiring.start,
    tree,
    p,
    (beside) => ({ rules: wiring.rules(sp, { beside }, []), dealt: { beside } }),
    sp,
    randomNew(seed),
  );
  return { s: stateOf(w, h, made.across, made.position), aux: made.wires.join() };
}

function stateOf(
  w: number,
  h: number,
  across: wiring.Dealt["beside"],
  position: wiring.Position,
): State {
  const board = {
    w,
    h,
    dealt: { beside: across },
    variations: [],
    par: null,
    target: null,
  };
  return {
    board,
    position,
    count: 0,
    carried: null,
    slid: null,
    block: null,
    start: position,
    waits: [],
    via: [],
  };
}

const wiresOf = (layers: object | null) =>
  layers === null ? null : [...(layers as wiring.Position).wire];

const reachOf = (s: State) => {
  const rules = on.rulesOf(s);
  const n = s.position.wire.length;
  return reachOfMoves(
    rules.moves(s.position).map((m) => moveEffect(rules, ["wire"], n, m, "wire").src),
    n,
  );
};

/** Every board the moves take `s` to. */
function reached(s: State): Set<string> {
  const rules = on.rulesOf(s);
  const moves = rules.moves(s.position);
  const seen = new Set([s.position.wire.join()]);
  let edge = [s.position];
  while (edge.length > 0) {
    const next: wiring.Position[] = [];
    for (const p of edge)
      for (const m of moves) {
        const after = rules.play(p, m);
        const key = after.wire.join();
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(after);
      }
    edge = next;
  }
  return seen;
}

describe("what moves can do to a board's pieces", () => {
  it("is to leave the root alone, and to be even where each line is odd", () => {
    for (const [w, h, even] of [
      [3, 3, true],
      [5, 3, true],
      [4, 3, false],
      [3, 4, false],
    ] as const) {
      const reach = reachOf(dealt([w, h, 0, 0], "reach").s);
      expect(reach.even).toBe(even);
      expect(reach.moves).toEqual(Array.from({ length: w * h }, (_, c) => c > 0));
    }
  });

  it("holds of each finished board just where the moves reach it", () => {
    let [within, beyond, distinct] = [0, 0, 0];
    for (let n = 0; n < 60 && (distinct < 2 || beyond === 0); n++) {
      const { s } = dealt([3, 3, 1, 0], `parity-${n}`);
      const { wire } = s.position;
      // Only where the pieces that move all differ can parity bar a board.
      if (new Set(wire.slice(1)).size < 8) continue;
      distinct++;
      const boards = reached(s);
      const reach = reachOf(s);
      networkTree(wire, s.board.dealt.beside, reach.moves, s.board, (found) => {
        const there = boards.has(found.join());
        expect(parityAllows(reach, wire, found)).toBe(there);
        if (there) within++;
        else beyond++;
        return false;
      });
    }
    // Vacuity: some were in reach, and some were not.
    expect(within).toBeGreaterThan(0);
    expect(beyond).toBeGreaterThan(0);
  });

  it("is anything, where two pieces that move are alike", () => {
    const reach = { moves: [false, true, true, true], even: true };
    const allows = (from: number[], to: number[]): boolean =>
      parityAllows(reach, Int32Array.from(from), Int32Array.from(to));
    expect(allows([1, 2, 3, 4], [1, 3, 2, 4])).toBe(false);
    expect(allows([1, 2, 3, 4], [1, 3, 4, 2])).toBe(true);
    expect(allows([1, 2, 3, 3], [1, 3, 2, 3])).toBe(true);
    // A piece like the one that never moves makes no difference.
    expect(allows([2, 2, 3, 4], [2, 3, 2, 4])).toBe(false);
  });
});

describe("the finished board of a game whose deal grows it", () => {
  it("is one the moves reach, where the first that fits is not", () => {
    const passedOver = Array.from({ length: 400 }, (_, n) =>
      dealt([3, 3, 1, 0], `over-${n}`),
    ).find(({ s }) => {
      const { wire } = s.position;
      const reach = reachOf(s);
      const { beside } = s.board.dealt;
      const first = networkTree(wire, beside, reach.moves, s.board, () => true);
      return first !== null && !parityAllows(reach, wire, first);
    });
    if (passedOver === undefined) throw new Error("no board's first is out of reach");
    const { s } = passedOver;
    const found = wiresOf(grownFinish(tree, on.rulesOf).of(s));
    expect(reached(s).has(found?.join() ?? "")).toBe(true);
  });

  const boards = [
    [3, 3, 1, 0],
    [4, 3, 0, 0.5],
    [4, 4, 1, 0],
    [4, 4, 0, 1],
  ];

  it("is found from the board alone, and is finished, with its pieces", () => {
    for (const board of boards)
      for (const seed of ["a", "b", "c"]) {
        const { s } = dealt(board, seed);
        const rules = on.rulesOf(s);
        const found = wiresOf(grownFinish(tree, on.rulesOf).of(s)) ?? [];
        expect(rules.finished({ wire: Int32Array.from(found) })).toBe(true);
        expect(found.sort()).toEqual([...s.position.wire].sort());
      }
  });

  it("is the same for the whole game, wherever it is asked for", () => {
    const { s } = dealt([4, 3, 1, 0], "whole");
    const first = wiresOf(grownFinish(tree, on.rulesOf).of(s));
    const moves = on
      .rulesOf(s)
      .moves(s.position)
      .filter((m) => m.k === 1);
    const later = moves.reduce((at, m) => on.executeMove(at, m), s);
    expect(later.position.wire).not.toEqual(s.position.wire);
    expect(wiresOf(grownFinish(tree, on.rulesOf).of(later))).toEqual(first);
    // The same, dealt where the moves have led.
    const there = stateOf(4, 3, s.board.dealt.beside, later.position);
    expect(wiresOf(grownFinish(tree, on.rulesOf).of(there))).toEqual(first);
  });

  it("is the deal's, but where that does not finish the board", () => {
    const finish = grownFinish(tree, on.rulesOf);
    // Round its edge, more than one tree has the same wires.
    const own = Array.from({ length: 20 }, (_, n) => dealt([4, 4, 1, 0], `own-${n}`));
    expect(own.map(({ s, aux }) => wiresOf(finish.of(s, aux))?.join())).toEqual(
      own.map(({ aux }) => aux),
    );
    const found = own.map(({ s }) => wiresOf(finish.of(s))?.join());
    expect(found).not.toEqual(own.map(({ aux }) => aux));
    const [{ s }] = own;
    for (const bad of ["", "x", s.position.wire.join(), "15,".repeat(15).concat("15")])
      expect(wiresOf(finish.of(s, bad))?.join()).toBe(found[0]);
  });

  it("is none where its wires cannot be a tree", () => {
    const { s } = dealt([3, 3, 0, 0], "none");
    const bare = (wire: number[]) =>
      stateOf(3, 3, s.board.dealt.beside, { wire: Int32Array.from(wire) });
    const finish = grownFinish(tree, on.rulesOf);
    expect(finish.of(bare([1, 1, 1, 1, 1, 1, 1, 1, 1]))).toBeNull();
    // Arms enough for a tree, and none of them up or left.
    expect(finish.of(bare([9, 9, 9, 9, 9, 9, 9, 1, 1]))).toBeNull();
  });
});

describe("slides to a finished board that holds like pieces", () => {
  const planOf = (s: State, goal: Int32Array) =>
    plannedSlides(
      wiring.planner,
      gesture,
      on.rulesOf(s),
      on.spaceOf(s),
      { goal, stated: false },
      s.board,
      s.position,
      s.slid,
    );

  it("finish it, planned again after each, a click of an arrow each", () => {
    let alike = 0;
    for (const [board, seeds] of [
      [[3, 3, 1, 0], 4],
      [[4, 3, 0, 0.5], 4],
      [[4, 4, 0, 1], 2],
    ] as const)
      for (let n = 0; n < seeds; n++)
        for (const known of [true, false]) {
          const { s: start, aux } = dealt(board, `slides-${n}`);
          let s = start;
          if (new Set(s.position.wire).size < s.position.wire.length) alike++;
          const finish = grownFinish(tree, on.rulesOf);
          for (let asked = 0; on.status(s) !== "solved"; asked++) {
            expect(asked).toBeLessThan(60);
            const goal = finish.of(s, known ? aux : undefined) as wiring.Position;
            const [first] = planOf(s, goal.wire as Int32Array) ?? [];
            expect(Math.abs(first.move.by)).toBe(1);
            s = on.executeMove(s, first.move);
          }
        }
    expect(alike).toBeGreaterThan(10);
  }, 60_000);

  it("stop at any board the rules call finished", () => {
    for (let n = 0; n < 40; n++) {
      const { s, aux } = dealt([4, 4, 1, 0], `own-${n}`);
      const other = wiresOf(grownFinish(tree, on.rulesOf).of(s))?.join();
      if (other === undefined || other === aux) continue;
      // Finished, though it is not the board that is aimed at.
      const done = stateOf(4, 4, s.board.dealt.beside, {
        wire: Int32Array.from(other.split(",").map(Number)),
      });
      const goal = Int32Array.from(aux.split(",").map(Number));
      expect(planOf(done, goal)).toEqual([]);
      return;
    }
    throw new Error("no board with another tree");
  });
});

const game = positionGame("wiring", wiring);

describe("a game whose deal grows its finished board", () => {
  const p = game.decodeParams("4x3");
  const { desc, aux } = game.newDesc(p, randomNew("game-1"));

  it("deals a board its desc gives back, and its tree as aux", () => {
    const s = game.newState(p, desc);
    expect(game.status(s)).toBe("ongoing");
    const wires = (aux ?? "").split(",").map(Number);
    expect([...wires].sort()).toEqual([...s.position.wire].sort());
    expect(game.status(game.executeMove(s, { place: wires }))).toBe("solved");
  });

  it("is solved by its aux, or by the board found, and its hint finishes it", () => {
    for (const known of [aux, undefined]) {
      let s = game.newState(p, desc);
      const solved = game.solve(s, s, known);
      if (!solved.ok) throw new Error(solved.error);
      expect(game.status(game.executeMove(s, solved.move))).toBe("solved");
      for (let asked = 0; game.status(s) !== "solved"; asked++) {
        expect(asked).toBeLessThan(40);
        const plan = game.hint.plan(s, known);
        if (!plan.ok) throw new Error(plan.error);
        s = game.executeMove(s, plan.steps[0].move);
      }
    }
  });

  it("names the piece each step moves, by the first of its words that holds", () => {
    const named = new Map<string, number>();
    let s = game.newState(p, desc);
    const plan = game.hint.plan(s, aux);
    if (!plan.ok) throw new Error(plan.error);
    for (const step of plan.steps) {
      const [piece] = stepMarks(step).of("ring", wiredKind(wiring.play.draw));
      const wire = s.position.wire[piece];
      const arms = [1, 2, 4, 8].filter((k) => (wire & k) !== 0).length;
      const name = arms === 1 ? "end" : arms === 2 ? "bar" : "piece";
      expect(step.explanation).toContain(`this ${name} `);
      named.set(name, (named.get(name) ?? 0) + 1);
      s = game.executeMove(s, step.move);
    }
    expect(game.status(s)).toBe("solved");
    // An end is a bar too, by the second word's formula, and is not called one.
    expect([...named.keys()].sort()).toEqual(["bar", "end", "piece"]);
  });

  it("throws where a step slides a line more than one square", () => {
    const far = positionGame("wiring", {
      ...wiring,
      rules: (...args: Parameters<typeof wiring.rules>) => {
        const { lineCells } = args[0];
        const rules = wiring.rules(...args);
        return {
          ...rules,
          legal: () => true,
          moves: (position: wiring.Position) =>
            rules
              .moves(position)
              .filter(({ L, k }) => lineCells[L].length === 5 && k === 1)
              .map((m) => ({ ...m, t: lineCells[m.L][2], k: 2 })),
        };
      },
    });
    // The second row is three slides of two squares from a finished board.
    const s = far.newState(far.decodeParams("5x2"), "1555c" + "55561");
    expect(() => far.hint.plan(s)).toThrow("a slide made in parts");
  });

  it("says its solution is unknown where there is none to find", () => {
    // Eleven joins take 22 arms, and these are 12.
    const s = game.newState(p, "1".repeat(12));
    const unknown = { ok: false, error: SOLUTION_UNKNOWN };
    expect(game.solve(s, s)).toEqual(unknown);
    expect(game.hint.plan(s)).toEqual(unknown);
  });
});
