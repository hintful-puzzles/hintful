/**
 * The planner `reaches`, on the `reaching` fixture: the hint it says against
 * the hand-written Ball Sort's, rung for rung, on the boards the hand-written
 * generator deals, wandering into positions that cannot be sorted as well.
 */

import { describe, expect, it } from "vitest";
import { newDesc } from "../../games/ballsort/generator.ts";
import { hint as handHint } from "../../games/ballsort/hint.ts";
import { Reach } from "../../games/ballsort/solver.ts";
import * as ballsort from "../../games/ballsort/state.ts";
import * as reaching from "../../generated/engine/testing/fixtures/reaching/reaching.compiled.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { PositionState } from "./board.ts";
import { positionDeal, positionGame } from "./game.ts";
import { reacher } from "./reaches.ts";

const game = positionGame("reaching", reaching);
type Pour = Extract<reaching.Move, { move: "pour" }>;
type State = PositionState<reaching.Position, reaching.Dealt>;
const SEEDS = 12;
const deal = positionDeal(reaching);
const BOARDS = ["4h4e2", "7h4e2", "5h4e1", "3h3e1", "6h3e2"];

const spaceOf = (s: State) => describedSpace(reaching.units, s.board.w, s.board.h);
const rulesOf = (s: State) => reaching.rules(spaceOf(s), s.board.dealt, []);

describe("a planner that reaches, on `reaching`", () => {
  it("says what the hand-written hint says, a rung and a pour at a time", () => {
    const rungs = new Set<string>();
    let refused = 0;
    let said = 0;
    let started = 0;
    for (const id of BOARDS)
      for (let n = 0; n < SEEDS; n++) {
        const by = ballsort.decodeParams(id);
        const rng = randomNew(`reaches-${id}-${n}`);
        const { desc } = newDesc(by, rng);
        let hand = ballsort.newState(by, desc);
        let s = game.newState(game.decodeParams(id), desc);
        for (let step = 0; step < 60 && game.status(s) === "ongoing"; step++) {
          expect(Array.from(s.position.ball)).toEqual(Array.from(hand.ball));
          const want = handHint(hand);
          const got = game.hint.plan(s);
          expect(got.ok).toBe(want.ok);
          if (!want.ok || !got.ok) {
            refused++;
            break;
          }
          const [a] = want.steps;
          const [b] = got.steps;
          expect(b.rung).toBe(a.rung);
          if (a.move.type !== "pour") throw new Error("a hint of a pour");
          expect([
            (b.move as Pour).f % s.board.w,
            (b.move as Pour).t % s.board.w,
          ]).toEqual([a.move.from, a.move.to]);
          expect(b.explanation).toBe(a.explanation);
          // `starts` is a fact of a move into an empty tube, said or not: the
          // description says `joins` first, which hides it.
          const planner = reacher(reaching.planner, spaceOf(s), s.position, rulesOf(s));
          const found = planner.find();
          if (found.kind !== "found") throw new Error("a line the hint found");
          const facts = planner.factsOf(found.line, 1);
          const first = found.line[0] as Pour;
          const into = first.t % s.board.w;
          const was = ballsort.heightOf(hand, into);
          if (facts.starts) expect(was).toBe(0);
          if (was === 0 && facts.starts) started++;
          rungs.add(b.rung);
          said++;
          // Mostly follow the hint, and now and then wander off it.
          const pours = ballsort.legalPours(hand);
          const wander = pours[randomUpto(rng, pours.length)];
          const pour = n % 3 === 0 && step % 4 === 3 ? wander : a.move;
          hand = ballsort.poured(hand, pour);
          const made = rulesOf(s)
            .moves(s.position)
            .find((m) => m.f % s.board.w === pour.from && m.t % s.board.w === pour.to);
          if (made === undefined) throw new Error("the pour is no move");
          s = game.executeMove(s, made);
        }
      }
    expect(said).toBeGreaterThan(BOARDS.length * SEEDS);
    expect(refused).toBeGreaterThan(0);
    expect(started).toBeGreaterThan(0);
    expect([...rungs].sort()).toEqual(
      [
        "last",
        "fills",
        "either",
        "frees",
        "empties",
        "roomiest",
        "joins",
        "starts",
        "plain",
      ].sort(),
    );
  });

  it("deals only boards it sorts, and Solve sorts each", () => {
    for (const id of ["5h4e1", "7h4e2", "4h4e2", "9h4e2", "10h4e2"]) {
      const p = game.decodeParams(id);
      const by = ballsort.decodeParams(id);
      const seeds = id.startsWith("1") || id.startsWith("9") ? 5 : 40;
      for (let n = 0; n < seeds; n++) {
        const { desc } = deal(p, randomNew(`reaches-deal-${id}-${n}`));
        const s = game.newState(p, desc);
        expect(
          Reach.of(ballsort.newState(by, desc))?.distance(ballsort.newState(by, desc)),
        ).not.toBeNull();
        const solved = game.solve(s, s);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.status(game.executeMove(s, solved.move))).toBe("solved");
      }
    }
  });

  it("counts the positions it reached, as the hand-written search does", () => {
    const by = ballsort.decodeParams("5h4e2");
    const { desc } = newDesc(by, randomNew("reaches-count"));
    const s = game.newState(game.decodeParams("5h4e2"), desc);
    const hand = ballsort.newState(by, desc);
    const planner = reacher(reaching.planner, spaceOf(s), s.position, rulesOf(s));
    const theirs = ballsortReach(hand);
    expect(planner.size).toBe(theirs.size);
    expect(planner.live).toBe(theirs.live);
  });

  it("is out of reach past its budget", () => {
    const s = game.newState(
      game.decodeParams("5h4e2"),
      newDesc(ballsort.decodeParams("5h4e2"), randomNew("budget")).desc,
    );
    const planner = reacher(
      { ...reaching.planner, budget: 5 },
      spaceOf(s),
      s.position,
      rulesOf(s),
    );
    expect(planner.find()).toEqual({ kind: "out-of-reach" });
  });
});

function ballsortReach(s: ballsort.BallsortState) {
  const r = Reach.of(s);
  if (r === null) throw new Error("out of reach");
  return r;
}
