/**
 * The planner `untangles`, on the `webbing` fixture: a walk of its hints
 * solves a dealt board, each step's drag lands where the step asks at the
 * sizes where a drop is not exact, and a drop that leaves the point's lines
 * crossing other ones is off the plan.
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import { stepMarks } from "../contract/hint-words.ts";
import { Midend } from "../midend/midend.ts";
import { samePoint } from "../points/geometry.ts";
import { TS_MIN, withinReach } from "../points/landing.ts";
import {
  CROSSING,
  circleOf,
  crossingPairs,
  extentOf,
  linesOf,
  POINT,
  pointsOf,
  type Rational,
  SPOT,
} from "../points/points.ts";
import { solvedPlaces, type Untangling, untanglePlan } from "../points/untangle.ts";
import { randomNew } from "../random/index.ts";
import { positionGame } from "./game.ts";

const game = positionGame("webbing", webbing);
const { hint } = game;
if (hint.keepTrack === undefined) throw new Error("webbing: no hint");
const { keepTrack } = hint;

/** A dealt board of `n` points, walked by its hints to the finish, with each
 * step it was told. */
function walk(n: number, seed: string) {
  const params = game.decodeParams(`${n}`);
  const { desc, aux } = game.newDesc(params, randomNew(seed));
  let s = game.newState(params, desc);
  const steps = [];
  for (let asks = 0; asks < 40 && game.status(s) !== "solved"; asks++) {
    const res = hint.plan(s, aux, game.newUi(s));
    if (!res.ok) throw new Error(res.error);
    for (const step of res.steps) {
      steps.push({ step, state: s });
      s = game.executeMove(s, step.move);
    }
  }
  expect(game.status(s)).toBe("solved");
  return steps;
}

describe("the hint", () => {
  const steps = [walk(6, "a"), walk(10, "b"), walk(15, "c")].flat();

  it("tells a move on its own and a journey's legs", () => {
    const rungs = new Set(steps.map(({ step }) => step.rung));
    expect(rungs).toContain("clear");
    expect(rungs).toContain("journeyFirst");
    expect(rungs).toContain("journeyLast");
    for (const { step } of steps) {
      const later = step.rung === "journeyNext" || step.rung === "journeyLast";
      expect(step.continuesPrevious === true, step.explanation).toBe(later);
    }
  });

  it("rings the point and its spot, and each crossing it says it clears", () => {
    let outlined = 0;
    for (const { step } of steps) {
      const marks = stepMarks(step);
      expect(marks.of("ring", SPOT)).toHaveLength(1);
      expect(marks.of("ring", POINT).length).toBeGreaterThan(0);
      outlined += marks.of("outline", CROSSING).length;
    }
    expect(outlined).toBeGreaterThan(0);
  });

  it("stops where no move helps on lines that cannot be drawn apart", () => {
    // Five points each joined to the other four.
    const lines = linesOf(
      [0, 1, 2, 3, 4].map((a) => [0, 1, 2, 3, 4].filter((b) => b !== a)),
    );
    let pts = circleOf(5, 3);
    let plan = untanglePlan({ n: 5, w: 3, lines, pts });
    for (let asks = 0; asks < 20 && plan !== null; asks++) {
      for (const { point, spot } of plan) pts = pts.with(point, spot[0]);
      plan = untanglePlan({ n: 5, w: 3, lines, pts });
    }
    expect(plan).toBeNull();
  });

  it("is followed by a drop beside the spot, and not by one away from it", () => {
    const { step, state } = steps[0];
    const move = step.move as unknown as Record<"p" | "px" | "py" | "pd", number>;
    const drop = (dx: number, p = move.p) =>
      keepTrack(
        {
          move: "place",
          p,
          px: move.px * 64 + dx * move.pd,
          py: move.py * 64,
          pd: move.pd * 64,
        } as never,
        step,
        state,
      );
    expect(drop(0)).toBe("completed");
    // A sixty-fourth of a unit is within half a pixel at any tile size.
    expect(drop(1)).toBe("completed");
    expect(drop(64)).toBe("off");
    expect(drop(0, (move.p + 1) % state.board.w)).toBe("off");
  });
});

/** A board of `n` points and the lines written as a game ID writes them. */
function boardOf(n: number, desc: string): Untangling {
  const pairs = desc.split(",").map((s) => s.split("-").map(Number));
  const joined = Array.from({ length: n }, (_, a) =>
    pairs.flatMap(([p, q]) => (p === a ? [q] : q === a ? [p] : [])),
  );
  const w = extentOf(n, 3);
  return { n, w, lines: linesOf(joined), pts: circleOf(n, w) };
}

const crossings = ({ pts, lines }: Untangling): number =>
  crossingPairs(pts, lines).length;

/** The crossings `v`'s lines make: the board's, less those left with them
 * taken away, so that it does not count as the planner does. */
const crossingsAt = (board: Untangling, v: number): number =>
  crossings(board) -
  crossings({ ...board, lines: board.lines.filter((l) => l.a !== v && l.b !== v) });

const moved = (board: Untangling, v: number, to: Rational): Untangling => ({
  ...board,
  pts: board.pts.with(v, to),
});

/** Follows the planner from `start` to the finish, holding every number it
 * measures to the board's own, and every journey to what it says. */
function follow(start: Untangling, aux?: string) {
  let board = start;
  let moves = 0;
  let finishing = 0;
  let partial = 0;
  while (crossings(board) > 0 && moves < 60) {
    const plan = untanglePlan(board, aux);
    if (plan === null) break;
    const journey = plan[0].told === "first";
    const places = solvedPlaces(board, aux);
    const placed = (v: number) => {
      const place = places?.[v] ?? null;
      return place !== null && withinReach(board.pts[v], place);
    };
    const before = crossings(board);
    if (journey) {
      expect(plan.length).toBe(plan[0].legs);
      // What keeps a hint asked again after any step from going round: the
      // journey starts off a point that is not on its place, and one that
      // leaves crossings behind moves no point that is.
      expect(placed(plan[0].point)).toBe(false);
      if (!plan[0].finishes)
        expect(plan.map((f) => f.point).filter(placed)).toEqual([]);
    }
    for (const facts of plan) {
      const next = moved(board, facts.point, facts.spot[0]);
      expect(facts.before).toBe(crossingsAt(board, facts.point));
      expect(facts.after).toBe(crossingsAt(next, facts.point));
      expect(facts.cleared.length).toBeGreaterThanOrEqual(facts.before - facts.after);
      board = next;
      moves++;
    }
    if (journey) {
      for (const { point } of plan) expect(crossingsAt(board, point)).toBe(0);
      expect(crossings(board)).toBeLessThan(before);
      expect(crossings(board) === 0).toBe(plan[0].finishes);
      if (plan[0].finishes) finishing++;
      else partial++;
    }
  }
  return { board, moves, finishing, partial };
}

describe("the planner's counts and journeys", () => {
  it("asks for the point a press takes, of points put on one spot", () => {
    const start = boardOf(6, "0-1,0-3,0-5,1-3,1-4,1-5,2-3,2-4,3-4");
    let asked = 0;
    for (let under = 1; under < 6; under++)
      for (let over = 0; over < under; over++) {
        let board = moved(start, under, start.pts[over]);
        for (const { point, spot } of untanglePlan(board, undefined, true) ?? []) {
          const there = board.pts[point];
          expect(board.pts.findIndex((p) => samePoint(p, there))).toBe(point);
          board = moved(board, point, spot[0]);
          asked++;
        }
      }
    expect(asked).toBeGreaterThanOrEqual(15);
  });

  it("finishes the owner's board in about as many moves as the owner", () => {
    // The owner followed hints to move 15 and finished in 5 moves of their
    // own, 20 in all; before the journeys, the hint took 31. `aux` is the
    // deal's answer, which the journeys aim at.
    const aux =
      "11,3,2,3,11,2,13,7,2,11,5,2,11,1,2,9,13,2,1,3,2,3,13,2,1,5,2,5,11,2,9,1,2,7,5,2,3,3,2,13,9,2,3,9,2,1,1,2,11,11,2,7,7,2,9,7,2,11,13,2";
    const out = follow(
      boardOf(
        20,
        "0-3,0-4,0-10,1-7,1-9,1-14,2-3,2-4,2-13,2-18,3-10,3-18,4-10,5-7,5-9,5-16,5-19,6-8,6-12,6-15,7-9,8-11,8-12,8-14,9-14,10-15,11-15,11-17,11-18,12-15,13-16,13-17,13-19,14-17,16-19,17-18",
      ),
      aux,
    );
    expect(crossings(out.board)).toBe(0);
    expect(out.finishing).toBe(1);
    expect(out.moves).toBeLessThanOrEqual(22);
  });

  it("never moves a placed point in a journey that leaves crossings behind", () => {
    // A position reached by following hints from a snapped 25-point scatter,
    // where the best partial journey would move point 4 off its place.
    const desc =
      "0-2,0-20,0-22,0-23,1-6,1-7,1-8,1-17,2-20,2-23,3-9,3-20,3-21,4-5,4-6,4-15,4-16,5-8,5-12,5-16,6-17,6-19,7-8,7-17,7-18,9-14,9-20,9-21,10-11,10-13,10-14,10-15,11-13,11-14,12-16,12-24,13-21,13-24,14-21,15-16,15-24,17-18,18-19,19-22,19-23,22-23";
    const aux =
      "13,1,2,13,13,2,11,3,2,3,1,2,9,13,2,9,15,2,11,11,2,15,13,2,15,15,2,3,3,2,5,9,2,3,9,2,5,15,2,3,11,2,3,5,2,7,11,2,7,13,2,13,11,2,15,9,2,15,7,2,7,3,2,1,5,2,15,5,2,13,5,2,3,15,2";
    const at =
      "198/128,72/128;4/1,7/1;117/64,121/64;173/64,84/64;450/128,826/128;4/1,4/1;" +
      "2/1,7/1;321/64,474/64;72/128,952/128;339/64,140/64;414/64,214/64;" +
      "420/64,152/64;4/1,4/1;469/64,121/64;377/64,121/64;574/128,700/128;2/1,3/1;" +
      "265/64,400/64;265/64,344/64;72/128,450/128;574/128,198/128;284/64,66/64;" +
      "72/128,324/128;80/64,196/64;826/128,952/128";
    const pts = at.split(";").map((p) => {
      const [x, d, y] = p.split(/[/,]/).map(Number);
      return { x, y, d };
    });
    const out = follow({ ...boardOf(25, desc), pts }, aux);
    expect(crossings(out.board)).toBe(0);
    expect(out.partial).toBeGreaterThan(0);
  });

  it("measures what the board then has, on dealt boards, and spreads them", () => {
    for (const seed of ["spread-a", "spread-b", "spread-c"]) {
      const params = game.decodeParams("10");
      const { desc, aux } = game.newDesc(params, randomNew(seed));
      const s = game.newState(params, desc);
      const lines = linesOf(
        (s.board.dealt as unknown as { joined: number[][] }).joined,
      );
      const pts = pointsOf(s.position, ["xnum", "ynum", "denom"]);
      const w = extentOf(10, 3);
      const out = follow({ n: 10, w, lines, pts }, aux);
      expect(crossings(out.board)).toBe(0);
      // Spread about the square, not knotted in its middle.
      for (const axis of ["x", "y"] as const) {
        const at = out.board.pts.map((p) => p[axis] / p.d);
        expect(Math.max(...at) - Math.min(...at)).toBeGreaterThan(w * 0.4);
      }
    }
  });
});

/** Boards whose walk, with spots left where the search found them, asks for a
 * drop that changes the moved point's crossings (found by walking 150
 * generated boards at each size). */
const DESCS = [
  "0-1,0-5,0-9,1-2,1-5,2-6,2-8,2-9,3-4,3-5,3-7,4-7,4-9,5-8,6-7,6-8,6-9,7-8",
  "0-2,0-5,0-6,0-7,1-2,1-4,1-6,2-4,2-5,3-6,3-7,3-9,4-6,5-8,7-8,7-9,8-9",
];

describe("a hint's drag", () => {
  // `TS_MIN` is the smallest tile the spots are planned for, and 23 shares no
  // factor with the laid circle's 64ths.
  it.each([TS_MIN, 23])(
    "lands where its step asks at tile %i, snapped or not",
    (ts) => {
      for (const snap of [false, true]) {
        for (const desc of DESCS) {
          const midend = new Midend(game);
          expect(midend.newGameFromId(`10:${desc}`)).toBeNull();
          midend.setPreferences({ "snap-to-grid": snap });
          const side = Math.floor(Math.sqrt(30)) * ts;
          expect(midend.size({ w: side, h: side })).toEqual({ w: side, h: side });
          let played = 0;
          // `executeHint` throws at a drop that does not complete its step.
          while (played < 300 && midend.executeHint() === null) played++;
          expect(played).toBeGreaterThan(0);
          expect(midend.executeHint()).not.toBeNull();
        }
      }
    },
  );
});
