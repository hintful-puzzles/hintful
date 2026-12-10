/**
 * The planner `tours`, on the `gliding` fixture: the hint it says, rung by
 * rung, on boards dealt here (the fixture deals none), and the tour Solve
 * plays. It was first held to the hand-written Inertia's hint, which it
 * matched at all 36,096 steps of 3,600 boards of 5 by 5 to 10 by 8 (the same
 * slide and rung each time, and a refusal on the same boards); the pins are in
 * `inertia.cases.yaml` once Inertia is flipped.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import { GAME_OVER } from "../contract/hint-refusal.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import { LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE } from "../input/pointer.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { PositionState } from "./board.ts";
import { playOf, positionParts } from "./game.ts";
import { positionHint } from "./hint.ts";
import { tourer } from "./tours.ts";

const parts = positionParts("gliding", gliding);
const on = playOf("gliding", gliding);
const { hint, solve } = positionHint(
  gliding,
  on,
  gliding.play.gesture,
  gliding.play.draw,
  gliding.play.hintMarks,
  null,
  null,
  gliding.play.id,
);
if (solve === undefined) throw new Error("gliding: no Solve");

type State = PositionState<gliding.Position, gliding.Dealt>;
type Slide = { readonly move: "slide"; readonly b: number; readonly n: number };

/** A board of `w` by `h` squares, a fifth each of walls, stop squares, mines
 * and gems, the ball on a stop square. */
function board(name: string, w: number, h: number): State {
  const rng = randomNew(name);
  const kinds = Array.from({ length: w * h }, () => "b");
  const fifth = Math.floor((w * h) / 5);
  for (const letter of "wmgs")
    for (let n = 0; n < fifth; n++) kinds[randomUpto(rng, w * h)] = letter;
  kinds[randomUpto(rng, w * h)] = "S";
  return parts.newState(parts.decodeParams(`${w}x${h}`), kinds.join("")) as State;
}

const spaceOf = (s: State) => describedSpace(gliding.units, s.board.w, s.board.h);
const rulesOf = (s: State) => gliding.rules(spaceOf(s), s.board.dealt, []);
const gems = (s: State) => s.position.kind.filter((k) => k === 1).length;
const SIZES: readonly (readonly [number, number])[] = [
  [5, 5],
  [7, 6],
  [10, 8],
];

/** Where hint boards of every rung were found: the rung's board, and the step
 * of a walk that follows the hint at which it says it. */
const STRANDS = {
  desc: "bbbmmgggbmsgbsmwmgsbbbgbgbsswbgSwwsbbbsbbbbgbssb",
  w: 8,
  h: 6,
  step: 6,
};

describe("a planner that tours, on `gliding`", () => {
  it("offers a legal slide a rung at a time, and a board it accepts is finished by following it", () => {
    const rungs = new Set<string>();
    let refused = 0;
    let finished = 0;
    for (const [w, h] of SIZES)
      for (let n = 0; n < 60; n++) {
        let s = board(`tours-${w}-${n}`, w, h);
        for (let step = 0; parts.status(s) === "ongoing"; step++) {
          const got = hint.plan(s);
          if (!got.ok) {
            // A board it refuses is refused at the start: a hint never leads
            // the player to a position it has no way on from.
            expect(step).toBe(0);
            refused++;
            break;
          }
          const [first] = got.steps;
          const slide = first.move as Slide;
          expect(rulesOf(s).moves(s.position)).toContainEqual(slide);
          rungs.add(first.rung);
          s = parts.executeMove(s, slide);
          expect(step).toBeLessThan(200);
        }
        if (parts.status(s) === "solved") finished++;
      }
    expect(refused).toBeGreaterThan(0);
    expect(finished).toBeGreaterThan(100);
    expect([...rungs].sort()).toEqual(["collect", "forced", "positioning"]);
  });

  it("says what a grab strands, and the one safe way", () => {
    const { desc, w, h, step } = STRANDS;
    let s = parts.newState(parts.decodeParams(`${w}x${h}`), desc) as State;
    for (let k = 0; k < step; k++) {
      const got = hint.plan(s);
      if (!got.ok) throw new Error("a board it has a hint on");
      s = parts.executeMove(s, got.steps[0].move);
    }
    const got = hint.plan(s);
    if (!got.ok) throw new Error("a board it has a hint on");
    expect(got.steps[0].rung).toBe("strands");
    expect(got.steps[0].explanation).toBe(
      "Sliding east grabs the outlined gem but strands three gems. One safe way: slide south.",
    );
  });

  it("goes by one leg to the gem, and says its goal on every slide of it", () => {
    let legs = 0;
    let longer = 0;
    for (let n = 0; n < 40; n++) {
      const s = board(`leg-${n}`, 8, 6);
      const got = hint.plan(s);
      if (!got.ok) continue;
      legs++;
      if (got.steps.length > 1) longer++;
      const goals = new Set(
        got.steps.map((st) => JSON.stringify(stepMarks(st).of("outline", CELL))),
      );
      expect(goals.size).toBe(1);
      // Only its last slide collects a gem.
      let at = s;
      got.steps.forEach((st, i) => {
        const before = gems(at);
        at = parts.executeMove(at, st.move);
        expect(gems(at) < before).toBe(i === got.steps.length - 1);
      });
    }
    expect(legs).toBeGreaterThan(20);
    expect(longer).toBeGreaterThan(5);
  });

  it("is made by the drag a hint draws, from the ball to the square it goes through", () => {
    const ds = (s: State) => parts.newDrawState(s, parts.preferredTileSize);
    let dragged = 0;
    for (let n = 0; n < 20; n++) {
      const s = board(`drag-${n}`, 8, 6);
      const got = hint.plan(s);
      if (!got.ok) continue;
      dragged++;
      const [first] = got.steps;
      const ui = parts.newUi(s);
      const actions = hint.gesture?.(s, ui, ds(s), first.move, first);
      if (actions === undefined || actions.length !== 1) throw new Error("one drag");
      const [action] = actions;
      if (action.kind !== "drag") throw new Error("a drag");
      const frame = ds(s);
      expect(
        parts.interpretMove(s, ui, frame, action.from, LEFT_BUTTON),
      ).not.toBeNull();
      parts.interpretMove(s, ui, frame, action.to, LEFT_DRAG);
      expect(parts.interpretMove(s, ui, frame, action.to, LEFT_RELEASE)).toEqual(
        first.move,
      );
    }
    expect(dragged).toBeGreaterThan(10);
  });

  it("is solved by a tour that collects every gem, where the hint finds one", () => {
    let solved = 0;
    for (const [w, h] of SIZES)
      for (let n = 0; n < 40; n++) {
        const s = board(`solve-${w}-${n}`, w, h);
        const got = solve(s, s);
        // The hint and Solve find a tour on the same boards.
        expect(got.ok).toBe(hint.plan(s).ok);
        if (!got.ok) continue;
        solved++;
        expect(gems(parts.executeMove(s, got.move))).toBe(0);
      }
    expect(solved).toBeGreaterThan(50);
  });

  it("says its first slide on each of these boards as it is pinned", () => {
    const said: string[] = [];
    for (const [w, h] of SIZES)
      for (let n = 0; n < 8; n++) {
        const got = hint.plan(board(`pin-${w}-${n}`, w, h));
        said.push(
          got.ok ? `${got.steps[0].rung}: ${got.steps[0].explanation}` : "refused",
        );
      }
    expect(said).toMatchSnapshot();
  });

  it("finds the tours the hand-written Inertia's found, as short", () => {
    // The sum of the lengths of Solve's tours over these boards. Inertia's own
    // tour, grown and shortened the same way, came to 768 over its first 25
    // boards of 8 by 10 where this came to 769, and the hint's slides to the
    // gem the fewest slides away were the same at every step.
    let total = 0;
    for (const [w, h] of SIZES)
      for (let n = 0; n < 40; n++) {
        const s = board(`length-${w}-${n}`, w, h);
        const got = solve(s, s);
        if (got.ok) total += "line" in got.move ? got.move.line.length : 1;
      }
    expect(total).toMatchSnapshot();
  });

  it("finds by search a tour its grown ones miss, so a hint never leads the player where it has none", () => {
    // From the ball's seventh square here, neither grown tour finds the way
    // the first six slides began.
    const desc = "sbbbbbsbsggwsmwbgbmbgwswsbbbSbbbgmwsbmbgbg";
    let s = parts.newState(parts.decodeParams("7x6"), desc) as State;
    for (let step = 0; parts.status(s) === "ongoing"; step++) {
      const got = hint.plan(s);
      if (!got.ok) throw new Error(`refused at step ${step}`);
      s = parts.executeMove(s, got.steps[0].move);
      expect(step).toBeLessThan(100);
    }
    expect(parts.status(s)).toBe("solved");
  });

  it("proves a board has no tour only within its budget", () => {
    const s = board("budget-5-6", 5, 5);
    const tour = (budget: number) =>
      tourer({ ...gliding.planner, budget }, spaceOf(s), s.position, rulesOf(s));
    const full = tour(200000);
    expect(full.find()).toEqual({ kind: "lost" });
    expect(full.leg()).toEqual({ kind: "lost" });
    // Enough to play every move from every square it comes to rest on, and not
    // to search the places it can be with the gems it has collected.
    expect(tour(full.plays).find()).toEqual({ kind: "out-of-reach" });
    expect(tour(full.plays).leg()).toEqual({ kind: "out-of-reach" });
  });

  it("refuses a lost ball", () => {
    let seen = 0;
    for (let n = 0; n < 200 && seen < 3; n++) {
      let s = board(`lost-${n}`, 6, 5);
      const rng = randomNew(`lose-${n}`);
      for (let k = 0; k < 20 && parts.status(s) === "ongoing"; k++) {
        const moves = rulesOf(s).moves(s.position);
        s = parts.executeMove(s, moves[randomUpto(rng, moves.length)]);
      }
      if (parts.status(s) !== "lost") continue;
      seen++;
      const got = hint.plan(s);
      expect(got.ok).toBe(false);
      if (!got.ok) expect(got.error).toBe(GAME_OVER);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("is out of reach past its budget", () => {
    const s = board("budget", 8, 6);
    const planner = tourer(
      { ...gliding.planner, budget: 3 },
      spaceOf(s),
      s.position,
      rulesOf(s),
    );
    expect(planner.find()).toEqual({ kind: "out-of-reach" });
    expect(planner.leg()).toEqual({ kind: "out-of-reach" });
  });
});
