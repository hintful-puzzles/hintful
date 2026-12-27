/**
 * The planner `merges`, on the `doubling` fixture: what it proves, against a
 * search that tries every merge in every order, and what it says of the merge
 * it offers, replayed on the board.
 */

import { describe, expect, it } from "vitest";
import * as doubling from "../../../generated/engine/testing/fixtures/doubling/doubling.compiled.ts";
import { DESC_NO_SOLUTION, descVerdict, loadDesc } from "../../contract/desc-error.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import type { PositionRules } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { positionGame } from "../game.ts";
import { splitBoard } from "../split-deal.ts";
import { merger } from "./merges.ts";

type Position = doubling.Position;
type Move = doubling.Move;
type Rules = ReturnType<typeof rulesOf>;
type Step = NonNullable<ReturnType<ReturnType<typeof plannerOf>["easiest"]>>;
const game = positionGame("doubling", doubling);

const rulesOf = (w: number, h: number) =>
  doubling.rules(describedSpace(doubling.units, w, h), {} as doubling.Dealt, []);
const plannerOf = (w: number, h: number) => merger(doubling.planner, rulesOf(w, h));
const board = (...rows: number[][]): Position => ({
  number: Float64Array.from(rows.flat()),
});
const merge = (f: number, t: number): Move => ({ move: "merge", f, t });

/** Every way to finish `p` as the set of merges it makes, the last one's two
 * directions alike, by trying every merge in every order. */
function everyWay(
  rules: PositionRules<Position, Move>,
  p: Position,
  known: Map<string, ReadonlySet<string>>,
): ReadonlySet<string> {
  if (rules.finished(p)) return new Set([""]);
  const key = p.number.join();
  const had = known.get(key);
  if (had !== undefined) return had;
  const last = p.number.filter((v) => v > 0).length === 2;
  const out = new Set<string>();
  for (const m of rules.moves(p)) {
    const name = last ? "last" : `${m.f}>${m.t}`;
    for (const rest of everyWay(rules, rules.play(p, m), known))
      out.add([name, ...rest.split(" ").filter((s) => s !== "")].sort().join(" "));
  }
  known.set(key, out);
  return out;
}

describe("a search of the smallest numbers' merges", () => {
  it("finds what trying every merge in every order finds, on every position met", () => {
    const rules = rulesOf(3, 3);
    const planner = plannerOf(3, 3);
    const seen = { lost: 0, one: 0, several: 0 };
    for (let n = 0; n < 25; n++) {
      const known = new Map<string, ReadonlySet<string>>();
      everyWay(rules, { number: splitBoard(3, 3, randomNew(`every-${n}`)) }, known);
      for (const [key, ways] of known) {
        const p = board(key.split(",").map(Number));
        expect(planner.find(p).kind, key).toBe(ways.size > 0 ? "found" : "lost");
        expect(planner.ways(p, 2), key).toBe(Math.min(ways.size, 2));
        seen[ways.size === 0 ? "lost" : ways.size === 1 ? "one" : "several"]++;
      }
    }
    expect(Math.min(seen.lost, seen.one, seen.several)).toBeGreaterThan(100);
  });

  it("is out of reach past its budget", () => {
    const planner = merger({ ...doubling.planner, budget: 3 }, rulesOf(4, 4));
    const p = { number: splitBoard(4, 4, randomNew("budget")) };
    expect(planner.find(p)).toEqual({ kind: "out-of-reach" });
    expect(planner.ways(p, 2)).toBeNull();
  });

  it("throws on a move that is no merge of equals", () => {
    const rules = rulesOf(2, 2);
    const odd = {
      ...rules,
      play: (p: Position, m: Move) => {
        const after = rules.play(p, m);
        after.number[m.t]++;
        return after;
      },
    };
    expect(() => merger(doubling.planner, odd).find(board([1, 1], [2, 4]))).toThrow(
      /no merge of two equal numbers/,
    );
  });
});

describe("the merge it offers", () => {
  it("says that either square will do of the last two numbers", () => {
    expect(plannerOf(2, 2).easiest(board([0, 4], [0, 4]))?.facts).toMatchObject({
      left: 0,
      forced: true,
      why: "either",
      relation: { kind: "oneOf" },
    });
  });

  it("names the number that the other square would leave alone", () => {
    // Ending in the corner, the 2 made is not beside the 2 on the right.
    const step = plannerOf(3, 2).easiest(board([1, 1, 2], [0, 0, 4]));
    expect(step?.move).toEqual(merge(0, 1));
    expect(step?.facts).toMatchObject({
      left: 2,
      why: "sight",
      springs: "alone",
      victims: [0, 2],
      after: [],
    });
  });

  /** Holds that the other square, and the merges said to follow, end where the
   * claim holds and not before. */
  function checkRefuted(rules: Rules, p: Position, { move, facts }: Step): void {
    let end = rules.play(p, merge(move.t, move.f));
    const run = facts.after;
    expect(run.length > 0).toBe(facts.why === "ahead");
    for (let i = 0; i < run.length; i += 2) {
      expect(rules.deadEnd(end)).toBeNull();
      const next = merge(run[i], run[i + 1]);
      expect(rules.legal(end, next)).toBe(true);
      end = rules.play(end, next);
    }
    const claim = rules.deadEnd(end);
    if (claim === null) throw new Error("a refutation that proves nothing");
    expect(claim).toBe(facts.springs);
    expect(facts.victims).toEqual(rules.witnesses(claim, end));
    expect(facts.victims.length).toBeGreaterThan(0);
  }

  /** The hint's own line from a dealt board to its finish, a position and the
   * step from it at a time. */
  function* walked(
    id: string,
    seed: string,
  ): Generator<readonly [Rules, Position, Step]> {
    const params = game.decodeParams(id);
    const rules = rulesOf(params.w, params.h);
    const planner = plannerOf(params.w, params.h);
    let p = board(game.newDesc(params, randomNew(seed)).desc.split(",").map(Number));
    while (!rules.finished(p)) {
      const step = planner.easiest(p);
      if (step === null) throw new Error("a dealt board with no step");
      yield [rules, p, step];
      p = rules.play(p, step.move);
    }
  }

  it("shows a way on that is not lost at a glance, where there is one", () => {
    // The 2 made in the corner could take the 2 beside it and be cut off at once.
    const step = plannerOf(3, 3).easiest(board([1, 2, 16], [1, 2, 4], [2, 2, 2]));
    expect(step?.move).toEqual(merge(0, 3));
    expect(step?.facts).toMatchObject({
      why: "ahead",
      springs: "alone",
      after: [4, 7],
    });
  });

  /** Where `run` leads from `p`, or null where one of it is no merge there. */
  const after = (rules: Rules, p: Position, run: readonly Move[]): Position | null =>
    run.reduce<Position | null>(
      (at, m) => (at !== null && rules.legal(at, m) ? rules.play(at, m) : null),
      p,
    );

  it("shows no merge its dead end comes without", () => {
    let shown = 0;
    for (let n = 0; n < 25; n++)
      for (const [rules, p, { move, facts }] of walked("4x4dn", `needed-${n}`)) {
        expect(facts.after).toHaveLength(2 * facts.chain);
        const back = rules.play(p, merge(move.t, move.f));
        const run = Array.from({ length: facts.chain }, (_, i) =>
          merge(facts.after[2 * i], facts.after[2 * i + 1]),
        );
        for (const left of run) {
          const end = after(
            rules,
            back,
            run.filter((m) => m !== left),
          );
          expect(end === null ? null : rules.deadEnd(end)).toBeNull();
          shown++;
        }
      }
    expect(shown).toBeGreaterThan(50);
  });

  it("is true of the board, whichever reason it gives", () => {
    const met = new Map<string, number>();
    let unforced = 0;
    const boards = [
      ...Array.from({ length: 40 }, (_, n) => (n % 2 === 0 ? "3x3de" : "3x3dn")),
      ...Array.from({ length: 25 }, (_, n) => (n % 2 === 0 ? "4x4de" : "4x4dn")),
      ...Array.from({ length: 4 }, () => "5x5dn"),
    ];
    for (const [n, id] of boards.entries())
      for (const [rules, p, step] of walked(id, `true-${id}-${n}`)) {
        const { move, facts } = step;
        expect(p.number[move.f]).toBe(Math.min(...p.number.filter((v) => v > 0)));
        expect([move.f, move.t]).toContain(facts.single);
        const own = rules
          .moves(p)
          .filter((m) => m.f === facts.single || m.t === facts.single);
        if (facts.forced) expect(own).toHaveLength(2);
        else unforced++;
        met.set(facts.why, (met.get(facts.why) ?? 0) + 1);
        if (facts.why !== "either") checkRefuted(rules, p, step);
      }
    // Every board is of one way, so only the last merge may go either way.
    expect(met.get("either")).toBe(boards.length);
    expect(met.get("sight")).toBeGreaterThan(50);
    expect(met.get("ahead")).toBeGreaterThan(50);
    expect(met.has("unsettled")).toBe(false);
    expect(unforced).toBeGreaterThan(0);
  });
});

describe("the game it plans", () => {
  it("does not load where only a search shows it lost", () => {
    // No number is stuck or cut off yet, and three 1s leave one over.
    const p = game.decodeParams("2x2de");
    expect(rulesOf(2, 2).deadEnd(board([1, 1], [1, 0]))).toBeNull();
    expect(descVerdict(loadDesc(game, p, "1,1,1,0"))).toBe(DESC_NO_SOLUTION);
    expect(descVerdict(loadDesc(game, p, "1,1,1,1"))).toBeNull();
  });

  it("is hinted to its end, solved, and refused where a merge has lost it", () => {
    const rungs = new Set<string>();
    let refused = 0;
    for (let n = 0; n < 20; n++) {
      const rng = randomNew(`played-${n}`);
      const p = game.decodeParams(n % 2 === 0 ? "4x4dn" : "3x3de");
      const dealt = game.newState(p, game.newDesc(p, rng).desc);
      const solved = game.solve(dealt, dealt);
      if (!solved.ok) throw new Error(String(solved.error));
      expect(game.status(game.executeMove(dealt, solved.move))).toBe("solved");
      let s: PositionState<Position, doubling.Dealt> = dealt;
      while (game.status(s) === "ongoing") {
        const got = game.hint.plan(s);
        if (!got.ok) throw new Error("a dealt board with no hint");
        rungs.add(got.steps[0].rung);
        s = game.executeMove(s, got.steps[0].move);
      }
      s = dealt;
      for (;;) {
        const moves = rulesOf(p.w, p.h).moves(s.position);
        if (moves.length === 0) break;
        s = game.executeMove(s, moves[randomUpto(rng, moves.length)]);
      }
      if (game.status(s) !== "solved") {
        expect(game.hint.plan(s).ok).toBe(false);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(10);
    expect([...rungs].sort()).toEqual(["alone", "cut", "last", "later"]);
  });
});
