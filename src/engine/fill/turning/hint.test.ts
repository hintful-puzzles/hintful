/**
 * The hint of a board of turned pieces, on the `turning` fixture: its plan
 * finishes an Easy board from the facts alone, its steps in the description's
 * words, a turn made another way kept on track, and Check & Save's verdict on
 * a note and a lock.
 */

import { describe, expect, it } from "vitest";
import * as piping from "../../../generated/engine/testing/fixtures/piping/piping.compiled.ts";
import * as turning from "../../../generated/engine/testing/fixtures/turning/turning.compiled.ts";
import { SQUARE, stepMarks } from "../../contract/hint-words.ts";
import { seeded } from "../../testing/dealt.ts";
import { fillGame } from "../game.ts";
import { ASKED_WIRE } from "../marks.ts";
import type { FillMove } from "../notes.ts";
import { LOCKED, turn, turnedOf } from "./turning.ts";

const game = fillGame("turning", turning);
/** A comb: a spine down the middle column and a dead end each side of it,
 * the top left dead end dealt turned down. */
const comb = () =>
  game.newState({ w: 3, h: 3, diff: 0, sizes: { wrap: 0 } }, "8d41f4174");
type Board = ReturnType<typeof comb>;

function planOf(b: Board) {
  const r = game.hint.plan(b, undefined, game.newUi(b));
  if (!r.ok) throw new Error(`no hint: ${r.error}`);
  return r.steps;
}

const dealt = (wrap: number, seed: string): Board => {
  const p = { w: 5, h: 5, diff: 0, sizes: { wrap } };
  return seeded(game, p, seed).state;
};

const judged = (before: Board, m: FillMove) =>
  game.hint.judgeMove?.(before, game.executeMove(before, m), game.newUi(before));

describe("the hint of a board of turned pieces", () => {
  it("finishes an Easy board, each step's move kept as its own", () => {
    for (const wrap of [0, 1]) {
      let b = dealt(wrap, `turning-hint-${wrap}`);
      // A plan is so many steps long, and asked for again at its end.
      for (let plans = 0; plans < 5 && game.status(b) !== "solved"; plans++)
        for (const step of planOf(b)) {
          expect(game.hint.keepTrack(step.move, { ...step }, b)).toBe("completed");
          b = game.executeMove(b, step.move);
        }
      expect(game.status(b)).toBe("solved");
      expect(turnedOf(b).tiles.every((t) => (t & LOCKED) !== 0)).toBe(true);
    }
  });

  it("turns a square and then locks it, the two one journey", () => {
    const steps = planOf(comb());
    const at = steps.findIndex((s) => "turn" in s.move);
    expect(steps[at].explanation).toMatch(/turn it\.$/);
    expect(steps[at + 1].continuesPrevious).toBe(true);
    expect(steps[at + 1].explanation).toMatch(/^…and lock this /);
    expect(steps[at + 1].highlights).toMatchObject({ kind: "lock" });
  });

  it("keeps a turn the long way round, and asks for the rest of it", () => {
    const b = comb();
    const step = planOf(b).find((s) => "turn" in s.move);
    const h = step?.highlights;
    if (step === undefined || h === undefined || !("cell" in h))
      throw new Error("no turn");
    const now = turnedOf(b).tiles[h.cell] & 0xf;
    const other = [1, -1, 2].find((by) => turn(now, by) !== h.wires) as number;
    const copy = { ...step };
    const m: FillMove = { turn: [h.cell, other] };
    expect(game.hint.keepTrack(m, copy, b)).toBe("onTrack");
    const after = game.executeMove(game.executeMove(b, m), copy.move);
    expect(turnedOf(after).tiles[h.cell] & 0xf).toBe(h.wires);
    // A move at another square is none of the step's.
    const elsewhere: FillMove = { lock: [(h.cell + 1) % 9, 1] };
    expect(game.hint.keepTrack(elsewhere, step, b)).toBe("off");
  });

  it("rings the side a note step asks about, with the note it places", () => {
    let b = dealt(1, "turning-note");
    for (const step of planOf(b)) {
      if ("set" in step.move && step.move.set !== undefined) {
        const [edge, value] = step.move.set;
        expect(stepMarks(step).of("ring", ASKED_WIRE)).toEqual([{ edge, value }]);
        return;
      }
      b = game.executeMove(b, step.move);
    }
    throw new Error("the plan notes no side");
  });

  it("stripes the smaller side of a split, where every square but one is the other", () => {
    // Lying across, the straight at the left of row 4 cuts off the dead end
    // below it, whose other neighbors are all dead ends.
    const p = { w: 5, h: 5, diff: 0, sizes: { wrap: 1 } };
    const [step] = planOf(game.newState(p, "237d19a6497d67ea549641548"));
    expect(step.explanation).toContain("would seal off the striped square, so");
    expect(stepMarks(step).of("stripes", SQUARE)).toEqual([20]);
  });

  it("words a cross, which lies one way however it is turned", () => {
    const said = planOf(comb()).map((s) => s.explanation);
    expect(said).toContain(
      "This cross is the same however it turns, so it wires every side: lock it.",
    );
  });

  it("judges a note and a lock the walk reaches as sound", () => {
    let b = dealt(1, "turning-note");
    let notes = 0;
    for (const step of planOf(b)) {
      if (!("turn" in step.move)) {
        // A lock of a square every side of which is noted adds no fact, and
        // is judged not at all.
        const verdict = judged(b, step.move);
        expect(verdict?.followed).not.toBe(false);
        if ("set" in step.move && verdict?.followed) notes++;
      }
      b = game.executeMove(b, step.move);
    }
    expect(notes).toBeGreaterThan(0);
  });
});

describe("turned pieces with a misfit for their only reason, on `piping`", () => {
  it("is solved by following the hint, with no loop or cut-off to word", () => {
    const piped = fillGame("piping", piping);
    let b = seeded(piped, piped.defaultParams(), "piping-hint").state;
    for (let round = 0; round < 80 && piped.status(b) !== "solved"; round++) {
      const plan = piped.hint.plan(b, undefined, piped.newUi(b));
      if (!plan.ok) throw new Error(`no hint: ${plan.error}`);
      for (const step of plan.steps) b = piped.executeMove(b, step.move);
    }
    expect(piped.status(b)).toBe("solved");
  });
});
