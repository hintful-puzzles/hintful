/**
 * The planner `pushes`, on the `pushing` fixture: its own pushes held to the
 * compiled move on boards made here, the hint it says rung by rung, a push
 * marked as one mark of two squares, and the line Solve plays. It was first
 * held to the hand-written Sokoban's hint, step by step along walks of dealt
 * boards (`pieces-and-a-mover-games-from-their-descriptions` design § "Built
 * in 3.4").
 */

import { describe, expect, it } from "vitest";
import * as pushing from "../../../generated/engine/testing/fixtures/pushing/pushing.compiled.ts";
import { JOURNEY, stepMarks } from "../../contract/hint-words.ts";
import { type RandomState, randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import type { PositionRules } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { positionGame } from "../game.ts";
import { pusher } from "./pushes.ts";

const parts = positionGame("pushing", pushing);
const { hint, solve } = parts;
if (hint === undefined || solve === undefined)
  throw new Error("pushing: no hint or Solve");

type State = PositionState<pushing.Position, pushing.Dealt>;
type Rules = PositionRules<pushing.Position, pushing.Move, never>;
type Push = Extract<pushing.Move, { move: "push" }>;

const spaceOf = (s: State) => describedSpace(pushing.units, s.board.w, s.board.h);
const rulesOf = (s: State): Rules =>
  pushing.rules(spaceOf(s), s.board.dealt, []) as Rules;
const how = pushing.planner;

const STEPS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/**
 * A board of `w` by `h` squares walled round, some of its inside wall, with
 * `crates` crates pulled back from their goals at random, so that it can be
 * finished: written as the fixture's id, a letter a square. With `pits`, a
 * few floor squares away from the crates are pits and deep pits, and there
 * are goals to spare.
 */
function board(rng: RandomState, w: number, h: number, crates: number, pits = false) {
  const at = (x: number, y: number) => y * w + x;
  const wall = Array.from({ length: w * h }, (_, c) => {
    const x = c % w;
    const y = Math.floor(c / w);
    return x === 0 || y === 0 || x === w - 1 || y === h - 1 || randomUpto(rng, 7) === 0;
  });
  const floor = () => {
    for (;;) {
      const c = randomUpto(rng, w * h);
      if (!wall[c] && !crate[c] && c !== man) return c;
    }
  };
  const crate = new Array<boolean>(w * h).fill(false);
  const goal = new Array<boolean>(w * h).fill(false);
  let man = -1;
  for (let k = 0; k < crates; k++) {
    const c = floor();
    crate[c] = goal[c] = true;
  }
  man = floor();
  // Pulls: the man beside a crate steps away from it, and it follows.
  for (let k = 0; k < 40 * crates; k++) {
    const [dx, dy] = STEPS[randomUpto(rng, 4)];
    const x = man % w;
    const y = Math.floor(man / w);
    const to = at(x - dx, y - dy);
    const from = at(x + dx, y + dy);
    if (wall[to] || crate[to]) continue;
    if (crate[from]) {
      crate[from] = false;
      crate[man] = true;
    }
    man = to;
  }
  const kind: string[] = wall.map((v) => (v ? "w" : "s"));
  if (pits)
    for (let k = 0; k < 2; k++) {
      const c = floor();
      if (!goal[c]) kind[c] = k === 0 ? "p" : "d";
    }
  return Array.from({ length: w * h }, (_, c) =>
    kind[c] !== "s"
      ? kind[c]
      : c === man
        ? goal[c]
          ? "v"
          : "u"
        : crate[c]
          ? goal[c]
            ? "f"
            : "b"
          : goal[c]
            ? "t"
            : "s",
  ).join("");
}

/** Where a walk that follows the hint says each rung the walks above did
 * not meet, found by a scan of 600 boards: the board, and the step. */
const PINS = {
  judged: {
    size: [8, 7],
    desc: "wwwwwwwwwubssstwwsbtbstwwssssswwwsswssswwsssssswwwwwwwww",
    step: 3,
  },
  first: {
    size: [10, 9],
    desc: "wwwwwwwwwwwfssfsssswwssswswsswwswsssssswwsussswsswwfbsswswwwwsssbwswswwtwsstssswwwwwwwwwww",
    step: 2,
  },
} as const;

const load = (w: number, h: number, desc: string): State =>
  parts.newState(parts.decodeParams(`${w}x${h}`), desc) as State;

describe("a planner of pushes, on `pushing`", () => {
  it("makes the pushes the compiled move makes, and leaves the boards it leaves", () => {
    let compared = 0;
    for (let n = 0; n < 80; n++) {
      const rng = randomNew(`pushes-agree-${n}`);
      let s = load(7, 6, board(rng, 7, 6, 3, n % 2 === 0));
      for (let k = 0; k < 12; k++) {
        const rules = rulesOf(s);
        pusher(how, spaceOf(s), s.position, rules).agrees();
        const pushes = rules.moves(s.position, "push");
        compared += pushes.length;
        if (pushes.length === 0) break;
        s = parts.executeMove(s, pushes[randomUpto(rng, pushes.length)]) as State;
      }
    }
    // Most boards have a few pushes at each of their positions.
    expect(compared).toBeGreaterThan(1000);
  });

  it("throws where the compiled move allows other pushes, or leaves another board", () => {
    const s = load(5, 4, "wwwwwwubtwwsssw" + "wwwww");
    const rules = rulesOf(s);
    const fewer: Rules = { ...rules, moves: () => [] };
    expect(() => pusher(how, spaceOf(s), s.position, fewer).agrees()).toThrow(
      /allows other pushes/,
    );
    const elsewhere: Rules = {
      ...rules,
      play: (p, m) => ({ ...rules.play(p, m), crate: p.crate }),
    };
    expect(() => pusher(how, spaceOf(s), s.position, elsewhere).agrees()).toThrow(
      /leaves another board/,
    );
  });

  it("offers a push a rung at a time, and following it finishes the board", () => {
    const rungs = new Map<string, number>();
    let boards = 0;
    for (let n = 0; n < 40; n++) {
      const rng = randomNew(`pushes-walk-${n}`);
      const desc = board(rng, 8, 7, 3);
      let s = load(8, 7, desc);
      for (let k = 0; parts.status(s) === "ongoing"; k++) {
        expect(k, desc).toBeLessThan(60);
        const got = hint.plan(s);
        if (!got.ok) throw new Error(`${desc}: ${got.error}`);
        for (const step of got.steps) {
          const push = step.move as Push;
          expect(rulesOf(s).moves(s.position, "push"), desc).toContainEqual(push);
          rungs.set(step.rung, (rungs.get(step.rung) ?? 0) + 1);
          // The ring is the push, one mark across its two squares.
          const [ring] = stepMarks(step).of("ring", JOURNEY);
          expect(ring, desc).toEqual({
            from: { x: push.o % 8, y: Math.floor(push.o / 8) },
            to: { x: push.t % 8, y: Math.floor(push.t / 8) },
          });
          s = parts.executeMove(s, push) as State;
        }
      }
      boards++;
    }
    expect(boards).toBe(40);
    expect([...rungs.keys()].sort()).toEqual(["plain", "run", "trap"]);
  });

  it("says the rarer rungs where a walk that follows it meets them", () => {
    for (const [rung, { size, desc, step }] of Object.entries(PINS)) {
      const [w, h] = size;
      let s = load(w, h, desc);
      for (let k = 0; k < step; k++) {
        const got = hint.plan(s);
        if (!got.ok) throw new Error(got.error);
        for (const { move } of got.steps) s = parts.executeMove(s, move) as State;
      }
      const got = hint.plan(s);
      if (!got.ok) throw new Error(got.error);
      expect(got.steps[0].rung, desc).toBe(rung);
    }
  });

  it("keeps its step across a walk, and drops it at another push", () => {
    let walks = 0;
    for (let n = 0; n < 10; n++) {
      const s = load(8, 7, board(randomNew(`pushes-track-${n}`), 8, 7, 3));
      // A board made finished has no step to keep.
      if (parts.status(s) !== "ongoing") continue;
      const got = hint.plan(s);
      if (!got.ok) throw new Error(got.error);
      const [step] = got.steps;
      const moves = rulesOf(s).moves(s.position);
      for (const m of moves) {
        const verdict = hint.keepTrack(m, step, s);
        if (m.move === "walk") {
          walks++;
          expect(verdict).toBe("onTrack");
        } else
          expect(verdict).toBe(
            JSON.stringify(m) === JSON.stringify(step.move) ? "completed" : "off",
          );
      }
    }
    expect(walks).toBeGreaterThan(50);
  });

  it("solves with a line of pushes that finishes", () => {
    for (let n = 0; n < 10; n++) {
      const rng = randomNew(`pushes-solve-${n}`);
      let s = load(8, 7, board(rng, 8, 7, 3));
      const got = solve(s, s);
      if (!got.ok) throw new Error(got.error);
      s = parts.executeMove(s, got.move) as State;
      expect(parts.status(s)).toBe("solved");
    }
  });
});
