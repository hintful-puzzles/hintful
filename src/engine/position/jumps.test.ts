/**
 * The planner `finishes`, on the `pegging` fixture: the line it finds against
 * the hand-written Pegs' search, its jump against the compiled move, and Solve.
 * What Pegs' hint says at each rung is the hand-written game's, until it is
 * flipped (`cell-to-cell-games-from-their-descriptions` task 2.5).
 */

import { describe, expect, it } from "vitest";
import { newDesc } from "../../games/pegs/generator.ts";
import { hint as handHint } from "../../games/pegs/hint.ts";
import { HOLE, JUMP, PEG } from "../../games/pegs/kinds.ts";
import { findFinish } from "../../games/pegs/solver.ts";
import * as pegs from "../../games/pegs/state.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { CELL, JOURNEY, type MarkRole, stepMarks } from "../contract/hint-words.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import { itSlow } from "../testing/slow.ts";
import type { PositionState } from "./board.ts";
import { positionGame } from "./game.ts";
import { JumpBoard, jumper } from "./jumps.ts";

const game = positionGame("pegging", pegging);
type State = PositionState<pegging.Position, pegging.Dealt>;
const SEEDS = 3;
const boards = pegs.menu.boards;
const paramsOf = (p: pegs.PegsParams) => game.decodeParams(pegs.encodeParams(p, true));
const spaceOf = (s: State) => describedSpace(pegging.units, s.board.w, s.board.h);
const rulesOf = (s: State) => pegging.rules(spaceOf(s), s.board.dealt, []);
const stateOf = (p: pegs.PegsParams, seed: string) =>
  game.newState(paramsOf(p), newDesc(p, randomNew(seed)).desc);

describe("the first jump of the line", () => {
  it("is the hand-written search's, on every menu board", () => {
    let seen = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const s = stateOf(p, `line-${n}`);
        const mine = game.hint.plan(s);
        const theirs = findFinish(
          pegs.newState(p, newDesc(p, randomNew(`line-${n}`)).desc),
        );
        if (theirs.kind !== "found")
          throw new Error("the hand-written search found none");
        if (!mine.ok) throw new Error(String(mine.error));
        const [j] = theirs.line;
        expect(mine.steps[0].move).toEqual({
          move: "jump",
          f: j.from,
          o: j.over,
          t: j.to,
        });
        seen++;
      }
    expect(seen).toBe(boards.length * SEEDS);
  });
});

/** What a step marks, as cells and as jumps by their two cells, by role. */
function marksOf(
  step: {
    readonly words?: Parameters<typeof stepMarks>[0] extends infer S
      ? S extends { words?: infer W }
        ? W
        : never
      : never;
  },
  w: number,
  hand: boolean,
) {
  const marks = stepMarks(step as Parameters<typeof stepMarks>[0]);
  const at = (p: { x: number; y: number }) => p.y * w + p.x;
  const out: Record<string, string[]> = {};
  for (const role of ["ring", "outline", "stripes"] as MarkRole[]) {
    const cells = hand
      ? [...marks.of(role, PEG), ...marks.of(role, HOLE)]
      : marks.of(role, CELL).map(at);
    const jumps = (
      hand
        ? marks.of(role, JUMP).map((j) => [j.from, j.to])
        : marks.of(role, JOURNEY).map((j) => [at(j.from), at(j.to)])
    ).map((j) => j.join(">"));
    out[role] = [...cells.map((c) => `cell ${c}`).sort(), ...jumps.sort()];
  }
  return out;
}

describe("the steps said, against the hand-written hint's", () => {
  // In the slow tier: the walk is the board's size, not a configuration, and
  // the per-commit run keeps the first jump of every menu board's line and
  // the whole game of each played through the fixture's steps.
  itSlow(
    "are the same rung, jumps and marks, jump by jump to the finish of each menu board",
    () => {
      const rungs = new Map<string, number>();
      for (const p of boards)
        for (let n = 0; n < SEEDS; n++) {
          const desc = newDesc(p, randomNew(`steps-${n}`)).desc;
          let mine = game.newState(paramsOf(p), desc);
          let theirs = pegs.newState(p, desc);
          while (game.status(mine) === "ongoing") {
            const ours = game.hint.plan(mine);
            const hand = handHint(theirs);
            if (!ours.ok || !hand.ok) throw new Error("a hint refused");
            // The hand-written hint's one rung for a run is two steps here.
            const rung = (r: unknown) => (r === "packageStart" ? "package" : r);
            expect(ours.steps.map((x) => rung(x.rung))).toEqual(
              hand.steps.map((x) => x.rung),
            );
            ours.steps.forEach((step, i) => {
              const ref = hand.steps[i];
              const here = marksOf(step, p.w, false);
              const there = marksOf(ref, p.w, true);
              // A stranded peg's step rings its move as a whole.
              if (step.rung !== "joins") expect(here["ring"]).toEqual(there["ring"]);
              expect(here["outline"]).toEqual(there["outline"]);
              expect(here["stripes"]).toEqual(there["stripes"]);
              rungs.set(String(step.rung), (rungs.get(String(step.rung)) ?? 0) + 1);
            });
            // The first jump of both is the same, and made on both boards.
            const m = ours.steps[0].move as { f: number; o: number; t: number };
            mine = game.executeMove(mine, ours.steps[0].move);
            theirs = {
              ...theirs,
              grid: pegs
                .rulesOf(theirs)
                .play(theirs, { move: "jump", f: m.f, o: m.o, t: m.t }).grid,
            };
          }
        }
      // Every rung but `only`, which these boards' rivals never all lose at.
      expect([...rungs.keys()].sort()).toEqual(
        [
          "alsoThese",
          "anyJump",
          "joins",
          "last",
          "leavesAlone",
          "onlyThese",
          "package",
          "packageStart",
          "plain",
          "trap",
          "trapSoon",
        ].sort(),
      );
    },
    240_000,
  );
});

describe("a planner that finishes, on `pegging`", () => {
  it("is asked again after each jump and leaves one peg on every board it is dealt", () => {
    let said = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const start = stateOf(p, `finishes-${n}`);
        let s = start;
        while (game.status(s) === "ongoing") {
          const plan = game.hint.plan(s);
          if (!plan.ok) throw new Error(String(plan.error));
          const [step] = plan.steps;
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          said++;
          s = game.executeMove(s, step.move);
        }
        expect(game.status(s)).toBe("solved");
        const solved = game.solve(start, start);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.status(game.executeMove(start, solved.move))).toBe("solved");
      }
    expect(said).toBeGreaterThan(boards.length * SEEDS);
  });

  it("says the last jump as the one that finishes", () => {
    // Two pegs side by side with a hole beyond: one jump leaves one peg.
    const s = game.newState(game.decodeParams("3x3random"), "PPHOOOOOO");
    const plan = game.hint.plan(s);
    if (!plan.ok) throw new Error(String(plan.error));
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].rung).toBe("last");
  });

  it("refuses a board nothing finishes, a peg being cut off", () => {
    // The peg in the corner has none beside it and none can arrive.
    const s = game.newState(game.decodeParams("5x1random"), "PPHOP");
    expect(game.hint.plan(s).ok).toBe(false);
  });

  it("throws where the compiled move leaves another board than the jump planned", () => {
    const s = stateOf(boards[0], "agrees");
    const planner = jumper(
      pegging.planner,
      spaceOf(s),
      s.position,
      rulesOf(s),
      () => [],
    );
    const found = planner.find();
    if (found.kind !== "found") throw new Error("no line");
    const [j] = found.line;
    const rules = rulesOf(s);
    expect(() => planner.agrees(s.position, j, rules)).not.toThrow();
    const other = { ...rules, play: (p: pegging.Position) => p };
    expect(() => planner.agrees(s.position, j, other)).toThrow("another board");
    const fewer = { ...rules, moves: () => [] };
    expect(() => planner.agrees(s.position, j, fewer)).toThrow("other jumps");
  });
});

describe("the geometry of the board", () => {
  it("has every jump between two squares in a line, and none through an off one", () => {
    // 3 wide: a peg square, then an off one, then a peg square: no jump.
    const board = new JumpBoard([1, 2, 1, 1, 1, 1], 1, 2, 3, 2);
    const jumps = [...board.jumps];
    expect(jumps.length % 3).toBe(0);
    for (let k = 0; k < jumps.length; k += 3) {
      const [a, o, t] = [jumps[k], jumps[k + 1], jumps[k + 2]].map(
        (i) => board.squares[i],
      );
      expect(board.squares).not.toContain(1);
      expect(Math.abs(a - t)).toBeGreaterThan(1);
      expect(Math.abs(a - o)).toBe(Math.abs(o - t));
    }
  });
});
