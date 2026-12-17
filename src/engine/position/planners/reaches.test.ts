/**
 * The planner `reaches`, on the `reaching` fixture: the hint it says, rung by
 * rung, on the boards the fixture deals, wandering into positions that cannot
 * be sorted as well. It was first held to the hand-written Ball Sort's hint
 * (the same pour, rung and words at every step) until that was flipped; the
 * pins are in `ballsort.cases.yaml`.
 */

import { describe, expect, it } from "vitest";
import * as reaching from "../../../generated/engine/testing/fixtures/reaching/reaching.compiled.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import type { PositionState } from "../board.ts";
import { positionDeal, positionGame } from "../game.ts";
import { reacher, type Table } from "./reaches.ts";

const game = positionGame("reaching", reaching);
type Pour = Extract<reaching.Move, { move: "pour" }>;
type State = PositionState<reaching.Position, reaching.Dealt>;
const SEEDS = 12;
const deal = positionDeal(reaching);
const BOARDS = ["4h4e2", "7h4e2", "5h4e1", "3h3e1", "6h3e2"];

const spaceOf = (s: State) => describedSpace(reaching.units, s.board.w, s.board.h);
const rulesOf = (s: State) => reaching.rules(spaceOf(s), s.board.dealt, []);

describe("a planner that reaches, on `reaching`", () => {
  it("offers a legal pour, a rung at a time, and refuses where nothing sorts", () => {
    const rungs = new Set<string>();
    let refused = 0;
    let said = 0;
    let started = 0;
    for (const id of BOARDS)
      for (let n = 0; n < SEEDS; n++) {
        const rng = randomNew(`reaches-${id}-${n}`);
        const p = game.decodeParams(id);
        let s = game.newState(p, deal(p, rng).desc);
        for (let step = 0; step < 60 && game.status(s) === "ongoing"; step++) {
          const got = game.hint.plan(s);
          if (!got.ok) {
            refused++;
            break;
          }
          const [b] = got.steps;
          const moves = rulesOf(s).moves(s.position);
          const first = b.move as Pour;
          expect(moves.some((m) => m.f === first.f && m.t === first.t)).toBe(true);
          // `starts` is a fact of a move into an empty tube, said or not: the
          // description says `joins` first, which hides it.
          const planner = reacher(reaching.planner, spaceOf(s), s.position, rulesOf(s));
          const found = planner.find();
          if (found.kind !== "found") throw new Error("a line the hint found");
          const facts = planner.factsOf(found.line, 1);
          const line = found.line[0] as Pour;
          const into = line.t % s.board.w;
          const was = Array.from(
            { length: s.board.h },
            (_, y) => s.position.ball[y * s.board.w + into],
          ).filter((v) => v !== 0).length;
          if (facts.starts) expect(was).toBe(0);
          if (was === 0 && facts.starts) started++;
          rungs.add(b.rung);
          said++;
          // Mostly follow the hint, and now and then wander off it.
          const wander = moves[randomUpto(rng, moves.length)];
          s = game.executeMove(s, n % 3 === 0 && step % 4 === 3 ? wander : first);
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
      const seeds = id.startsWith("1") || id.startsWith("9") ? 5 : 40;
      for (let n = 0; n < seeds; n++) {
        const { desc } = deal(p, randomNew(`reaches-deal-${id}-${n}`));
        const s = game.newState(p, desc);
        const solved = game.solve(s, s);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.status(game.executeMove(s, solved.move))).toBe("solved");
      }
    }
  });

  it("counts the positions it reached", () => {
    const p = game.decodeParams("5h4e2");
    const s = game.newState(p, deal(p, randomNew("reaches-count")).desc);
    const planner = reacher(reaching.planner, spaceOf(s), s.position, rulesOf(s));
    // As many as the hand-written search reached on this board, before it was
    // flipped: the planner takes boards that differ in the order of their
    // tubes as one.
    expect([planner.size, planner.live]).toMatchSnapshot();
  });

  it("settles whether a board sorts by `sorts` as the sweep does, and a kept sweep gives the same line", () => {
    const kept: { table: Table | null } = { table: null };
    for (const id of ["4h4e2", "5h4e1"])
      for (let n = 0; n < 6; n++) {
        const p = game.decodeParams(id);
        let s = game.newState(p, deal(p, randomNew(`sorts-${id}-${n}`)).desc);
        kept.table = null;
        for (let step = 0; step < 6 && game.status(s) === "ongoing"; step++) {
          const fresh = reacher(reaching.planner, spaceOf(s), s.position, rulesOf(s));
          const reused = reacher(
            reaching.planner,
            spaceOf(s),
            s.position,
            rulesOf(s),
            kept,
          );
          expect(fresh.sorts()).toBe(fresh.find().kind === "found");
          expect(reused.find()).toEqual(fresh.find());
          const found = fresh.find();
          if (found.kind !== "found") break;
          s = game.executeMove(s, found.line[0]);
        }
      }
  });

  it("is out of reach past its budget", () => {
    const p = game.decodeParams("5h4e2");
    const s = game.newState(p, deal(p, randomNew("budget")).desc);
    const planner = reacher(
      { ...reaching.planner, budget: 5 },
      spaceOf(s),
      s.position,
      rulesOf(s),
    );
    expect(planner.find()).toEqual({ kind: "out-of-reach" });
  });
});
