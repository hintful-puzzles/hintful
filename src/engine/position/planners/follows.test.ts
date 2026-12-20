/**
 * The planner that follows what a path waits on to one that can leave, on the
 * `departing` fixture: its plan, what its steps show, and the pointer making
 * its moves.
 */

import { describe, expect, it } from "vitest";
import * as departing from "../../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import { GAME_OVER } from "../../contract/hint-refusal.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { seeded } from "../../testing/dealt.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import type { PositionMove, PositionState } from "../board.ts";
import { positionGame } from "../game.ts";
import { WAIT, type Wait } from "../waits.ts";

const game = positionGame("departing", departing);
type Move = PositionMove<departing.Move>;
type State = PositionState<departing.Position, departing.Dealt>;

const load = (params: string, desc: string, ...moves: Move[]): State =>
  moves.reduce(game.executeMove, game.newState(game.decodeParams(params), desc));
const mark = (wait: number, on: number): Wait => ({ wait, on });
const send = (a: number): departing.Move => ({ move: "send", a });
/** The pull of all four trains of `ROW`, the first first. */
const ALL = { line: [send(0), send(2), send(4), send(6)] };

const planOf = (s: State) => {
  const plan = game.hint.plan(s);
  if (!plan.ok) throw new Error(String(plan.error));
  return plan.steps;
};
const movesOf = (s: State) => planOf(s).map(({ move }) => move);

/** Four trains in a row, each with all those before it on its line out. */
const ROW = ["8x1", "LlLlLlLl"] as const;

describe("the plan", () => {
  it("sends a train that can leave, where there are no marks", () => {
    expect(movesOf(load("6x1", "rRrRrR"))).toEqual([send(5)]);
  });

  it("goes on from a train that is waited on, by the nearest each time", () => {
    // Train 1 is the first in reading order, and the last one reached. Its
    // pull takes the chain.
    expect(movesOf(load(...ROW, mark(4, 3)))).toEqual([mark(3, 2), mark(2, 1), ALL]);
  });

  it("marks what a train of the chain waits on before the pull, where it would snag", () => {
    // 3 waits on 1, and the nearest on its way out is 2, which is joined to
    // nothing.
    expect(movesOf(load(...ROW, mark(4, 3), mark(3, 1)))).toEqual([mark(3, 2), ALL]);
  });

  it("makes no mark again, whether or not it is the first", () => {
    expect(movesOf(load(...ROW, mark(4, 3), mark(3, 2)))).toEqual([mark(2, 1), ALL]);
    expect(movesOf(load(...ROW, mark(4, 3), mark(3, 2), mark(2, 1)))).toEqual([ALL]);
  });

  it("is refused on a lost board, which Undo brings back", () => {
    const lost = load(...ROW, mark(4, 3), { move: "collide", a: 2 });
    expect(game.hint.plan(lost)).toEqual({ ok: false, error: GAME_OVER });
  });
});

describe("a planned step", () => {
  it("shows the mark it makes as a line, and says which train waits", () => {
    const [marks, , leaves] = planOf(load(...ROW, mark(4, 3)));
    expect(marks.rung).toBe("waits");
    expect(stepMarks(marks).of("outline", WAIT)).toEqual([mark(3, 2)]);
    expect(leaves.rung).toBe("leaves");
    expect(stepMarks(leaves).of("outline", WAIT)).toEqual([]);
  });

  it("is kept by its own move alone", () => {
    const s = load(...ROW, mark(4, 3));
    const [step] = planOf(s);
    expect(game.hint.keepTrack(mark(3, 2), step, s)).toBe("completed");
    expect(game.hint.keepTrack(mark(2, 3), step, s)).toBe("off");
    expect(game.hint.keepTrack(send(0), step, s)).toBe("off");
  });
});

describe("the hint followed by the pointer", () => {
  /** What the gesture of `step` makes on `s`, with another path picked. */
  const made = (s: State, step: ReturnType<typeof planOf>[number]) => {
    const ui = { ...game.newUi(s), picked: s.position.train.find((n) => n !== 0) };
    const ds = game.newDrawState(s, game.preferredTileSize);
    const [act, more] = game.hint.play.gesture?.(s, ui, ds, step.move, step) ?? [];
    expect(more).toBeUndefined();
    if (act === undefined || act.kind === "key") throw new Error("no pointer gesture");
    const [from, to] = act.kind === "click" ? [act.at, act.at] : [act.from, act.to];
    // A mark is a drag of the right button, and a pull a click of the left.
    const [down, move, up] =
      act.kind === "drag"
        ? [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE]
        : [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE];
    expect(act.button).toBe(act.kind === "drag" ? "secondary" : "primary");
    game.interpretMove(s, ui, ds, from, down);
    if (act.kind === "drag") game.interpretMove(s, ui, ds, to, move);
    return game.interpretMove(s, ui, ds, to, up);
  };

  it("empties dealt boards, along one chain when asked again part way", () => {
    const rungs = { waits: 0, leaves: 0 };
    let chains = 0;
    for (let n = 0; n < 8; n++) {
      const p = game.decodeParams("6x6");
      const rng = randomNew(`followed ${n}`);
      let s = seeded(game, p, `dealt ${n}`).state;
      for (let plans = 0; game.status(s) === "ongoing"; plans++) {
        expect(plans).toBeLessThan(36);
        // The player makes a mark that is so, wherever one can be made.
        const numbers = [...new Set(s.position.train)].filter((v) => v !== 0);
        const before = s;
        const true_ = numbers
          .flatMap((wait) => numbers.map((on) => mark(wait, on)))
          .filter(({ wait, on }) => wait !== on)
          .filter((m) => !before.waits.some((o) => WAIT.key(o) === WAIT.key(m)))
          .filter(
            (m) => game.mistakes?.find?.(game.executeMove(before, m)).length === 0,
          );
        if (true_.length > 0)
          s = game.executeMove(s, true_[randomUpto(rng, true_.length)]);

        const steps = planOf(s);
        expect(steps.map(({ rung }) => rung).indexOf("leaves")).toBe(steps.length - 1);
        for (const [i, step] of steps.entries()) {
          rungs[step.rung]++;
          if ("line" in step.move) chains++;
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          expect(movesOf(s)).toEqual(steps.slice(i).map(({ move }) => move));
          const move = made(s, step);
          expect(move).toEqual(step.move);
          s = game.executeMove(s, step.move);
          expect(game.mistakes?.find?.(s)).toEqual([]);
        }
      }
      expect(game.status(s)).toBe("solved");
    }
    expect(rungs.waits).toBeGreaterThan(10);
    // A pull of a chain takes several trains in one step.
    expect(rungs.leaves).toBeGreaterThan(20);
    expect(chains).toBeGreaterThan(10);
  });
});
