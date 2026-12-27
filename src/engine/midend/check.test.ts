/*
 * The check behind Check & save (`Midend.check`): mistakes first, then the
 * hint's verdict, without showing a hint.
 */
import { describe, expect, it, vi } from "vitest";
import { DESC_NO_SOLUTION } from "../contract/desc-error.ts";
import { DRAFT_HINT, type HintResult, type SolveResult } from "../contract/game.ts";
import {
  CONTRADICTION_UNLOCALIZED,
  DEDUCTION_EXHAUSTED,
  FIX_MISTAKES_FIRST,
  type MarkedDeadEnd,
  markedDeadEnd,
  PUZZLE_NOT_REASONABLE,
  SEARCH_OUT_OF_REACH,
} from "../contract/hint-refusal.ts";
import { CELL, mark, phrase, unshaped } from "../contract/hint-words.ts";
import { observeMidend } from "../testing/drive-midend.ts";
import { type FakeMove, type FakeState, fakeGame } from "../testing/fake-game.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { Midend } from "./midend.ts";
import { decodeSave } from "./save.ts";

/** What the hint says at each count below the target; a plan anywhere else. */
const REFUSALS: Record<number, () => HintResult<FakeMove>> = {
  [-1]: () => ({ ok: false, error: CONTRADICTION_UNLOCALIZED }),
  [-2]: () =>
    markedDeadEnd(
      phrase`${mark.the("outline", CELL, [{ x: 0, y: 0 }], "square").capitalized()} is cut off. Undo.`,
    ),
  [-3]: () => ({ ok: false, error: SEARCH_OUT_OF_REACH }),
  [-4]: () => ({ ok: false, error: DEDUCTION_EXHAUSTED }),
};

function plan(s: FakeState): HintResult<FakeMove> {
  if (!fakeGame.hint) throw new Error("fakeGame has a hint");
  return fakeGame.hint.plan(s, undefined, null);
}

const FROM_DEAL = { ok: true, move: "solve", fromDeal: true } as const;

function checkedGame() {
  const hint = vi.fn(
    (s: FakeState): HintResult<FakeMove> => REFUSALS[s.count]?.() ?? plan(s),
  );
  // Past the hint's reach, Solve only goes back to the deal, until told.
  const solve = vi.fn((): SolveResult<FakeMove> => FROM_DEAL);
  const shown: (MarkedDeadEnd | null)[] = [];
  const game: typeof fakeGame = {
    ...fakeGame,
    hint: { ...fakeGame.hint, plan: hint },
    solve,
    mistakes: { find: (s) => (s.count === -9 ? ["wrong"] : []), clear: () => [] },
    redraw: (_dr, ds, frame) => {
      const { deadEnd } = frame;
      ds.redrawCalls += 1;
      shown.push(deadEnd ?? null);
    },
  };
  const m = new Midend(game);
  m.newGameFromId("t3:g3-0");
  const at = (count: number) => {
    const decs: FakeMove[] = Array.from({ length: -count }, () => "dec");
    m.playMoves(decs);
  };
  const paint = (): MarkedDeadEnd | null => {
    m.redraw(new RecordingDrawing(game.colors([0, 0, 0])));
    return shown[shown.length - 1] ?? null;
  };
  return { m, hint, solve, at, paint };
}

describe("the check behind Check & save", () => {
  it("finds mistakes first, and never asks the hint about a wrong board", () => {
    const { m, hint, at } = checkedGame();
    at(-9);
    expect(m.check()).toEqual({ kind: "mistakes", count: 1 });
    expect(hint).not.toHaveBeenCalled();
  });

  it("refuses a dead end the hint names, in its words", () => {
    const { m, at } = checkedGame();
    at(-1);
    expect(m.check()).toEqual({ kind: "dead-end", reason: CONTRADICTION_UNLOCALIZED });
  });

  it("marks a dead end's cause until the next move puts it away", () => {
    const { m, at, paint } = checkedGame();
    at(-2);
    const verdict = m.check();
    expect(verdict).toEqual({
      kind: "dead-end",
      reason: "The outlined square is cut off. Undo.",
    });
    expect(paint()?.words.text).toBe("The outlined square is cut off. Undo.");
    m.playMoves(["inc"]);
    expect(paint()).toBeNull();
  });

  it("marks it on a Hint press too", () => {
    const { m, at, paint } = checkedGame();
    at(-2);
    expect(m.hint()).toBe("The outlined square is cut off. Undo.");
    expect(m.activeHintStep()).toBeNull();
    expect(paint()?.words.text).toBe("The outlined square is cut off. Undo.");
  });

  it("settles nothing past the search's reach, and passes a board deduction ran out on", () => {
    const { m, at, paint } = checkedGame();
    at(-3);
    expect(m.check()).toEqual({ kind: "unsettled" });
    m.playMoves(["dec"]);
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(paint()).toBeNull();
  });

  it("asks Solve where the hint cannot say, and believes one that ends solved", () => {
    const { m, at, solve } = checkedGame();
    at(-3);
    solve.mockReturnValue({ ok: false, error: PUZZLE_NOT_REASONABLE });
    expect(m.check()).toEqual({ kind: "unsettled" });
    // An answer that does not finish the board shows nothing.
    solve.mockReturnValue({ ok: true, move: "inc" });
    expect(m.check()).toEqual({ kind: "unsettled" });
    solve.mockReturnValue({ ok: true, move: "solve" });
    expect(m.check()).toEqual({ kind: "solvable" });
  });

  // Owner, 2026-10-04: a check that finds something saves the player the time
  // of finding it, which is the app doing some of the solving; one that finds
  // nothing does not.
  describe("counts as help exactly when it finds something", () => {
    const helped = (m: { saveGame(): Uint8Array }) =>
      decodeSave(m.saveGame()).hinted === true;

    it("on mistakes, from Check and from the Hint button alike", () => {
      for (const press of ["check", "hint"] as const) {
        const { m, at } = checkedGame();
        at(-9);
        expect(helped(m)).toBe(false);
        m[press]();
        expect(helped(m), press).toBe(true);
      }
    });

    it("on a dead end, marked or not, from either button", () => {
      for (const count of [-1, -2]) {
        for (const press of ["check", "hint"] as const) {
          const { m, at } = checkedGame();
          at(count);
          m[press]();
          expect(helped(m), `${press} at ${count}`).toBe(true);
        }
      }
    });

    it("not on a sound board, nor on one the hint can settle nothing about", () => {
      const { m, at } = checkedGame();
      expect(m.check()).toEqual({ kind: "solvable" });
      expect(helped(m)).toBe(false);
      at(-3);
      expect(m.check()).toEqual({ kind: "unsettled" });
      expect(m.hint()).toBe(SEARCH_OUT_OF_REACH);
      m.playMoves(["dec"]);
      expect(m.check()).toEqual({ kind: "solvable" });
      expect(helped(m)).toBe(false);
    });
  });

  it("shows no hint, and takes a stored plan as its answer", () => {
    const { m, hint } = checkedGame();
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(m.activeHintStep()).toBeNull();
    expect(m.hint()).toBeNull();
    hint.mockClear();
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(hint).not.toHaveBeenCalled();
  });

  it("asks nothing of a finished board, or of a game with neither hook", () => {
    const { m, hint } = checkedGame();
    m.playMoves(["inc", "inc", "inc"]);
    hint.mockClear();
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(hint).not.toHaveBeenCalled();

    const finder = new Midend({ ...fakeGame, hint: { ...fakeGame.hint, finds: true } });
    finder.newGameFromId("t3:g3-0");
    expect(finder.check()).toEqual({
      kind: "solvable",
    });

    const bare = new Midend({ ...fakeGame, hint: DRAFT_HINT });
    bare.newGameFromId("t3:g3-0");
    expect(bare.check()).toEqual({ kind: "solvable" });
  });
});

/*
 * `NoSolutionProof.noSolution` is asked when a board loads, and a game that can be
 * lost answers it for a position played into as well. The midend takes a
 * proof that names its cause as the hint's refusal, so the game's `hint` is
 * not where a dead position is found.
 */
describe("a position the game proves nothing finishes from", () => {
  const SENTENCE = "The outlined square is cut off. Undo.";
  const cutOff = () =>
    markedDeadEnd(
      phrase`${mark.the("outline", CELL, [{ x: 0, y: 0 }], "square").capitalized()} is cut off. Undo.`,
    );

  function provingGame(proof: (s: FakeState) => boolean | MarkedDeadEnd) {
    const hint = vi.fn(plan);
    const m = new Midend({
      ...fakeGame,
      hint: { ...fakeGame.hint, plan: hint },
      mistakes: { noSolution: proof },
    });
    expect(m.newGameFromId("t3:g3-0")).toBeNull();
    return { m, hint };
  }

  it("is refused with the proof's words on a Hint press, and the hint is not asked", () => {
    const { m, hint } = provingGame((s) => s.count < 0 && cutOff());
    expect(m.hint()).toBeNull();
    expect(hint).toHaveBeenCalledTimes(1);
    m.playMoves(["dec"]);
    hint.mockClear();
    expect(m.hint()).toBe(SENTENCE);
    expect(m.activeHintStep()).toBeNull();
    expect(hint).not.toHaveBeenCalled();
  });

  it("is applied by going back to where the board can still be won, which Redo undoes", () => {
    const { m } = provingGame((s) => s.count < 0 && cutOff());
    m.playMoves(["inc", "dec", "dec"]);
    expect(m.hint()).toBe(SENTENCE);
    expect(m.hintWayForward()).toBe("rewind");
    expect(m.executeHint()).toBeNull();
    // One move back, to count 0: the latest position not proved dead.
    expect(m.hint()).toBeNull();
    m.redo();
    expect(m.hint()).toBe(SENTENCE);
  });

  it("past a search's reach, is applied by going back to the last position with a hint, which Redo undoes", () => {
    const { m } = checkedGame();
    // Counts 1, 0, -1, -2, -3: the hint has a plan at 0 and none since.
    m.playMoves(["inc", "dec", "dec", "dec", "dec"]);
    expect(m.hint()).toBe(SEARCH_OUT_OF_REACH);
    expect(m.hintWayForward()).toBe("retrace");
    expect(m.executeHint()).toBeNull();
    expect(m.hint()).toBeNull();
    m.redo();
    expect(m.hint()).toBe(CONTRADICTION_UNLOCALIZED);
  });

  it("past a search's reach from the first position on, is applied by showing the answer", () => {
    const m = new Midend({
      ...fakeGame,
      hint: {
        ...fakeGame.hint,
        plan: () => ({ ok: false, error: SEARCH_OUT_OF_REACH }),
      },
    });
    expect(m.newGameFromId("t3:g3-0")).toBeNull();
    m.playMoves(["inc"]);
    expect(m.hint()).toBe(SEARCH_OUT_OF_REACH);
    expect(m.hintWayForward()).toBe("solve");
  });

  it("clears a board's mistakes in one step of Undo when a refusal for them is applied", () => {
    // Each step below zero is a mistake, and each "inc" takes one off.
    const m = new Midend({
      ...fakeGame,
      mistakes: {
        find: (s: FakeState) =>
          Array.from({ length: Math.max(0, -s.count) }, (_, i) => i),
        clear: (s: FakeState) => Array.from({ length: -s.count }, () => "inc" as const),
      },
    });
    expect(m.newGameFromId("t3:g3-0")).toBeNull();
    m.playMoves(["dec", "dec"]);
    expect(m.hint()).toBe(FIX_MISTAKES_FIRST);
    expect(m.hintWayForward()).toBe("clear");
    expect(m.executeHint()).toBeNull();
    expect(m.findMistakes()).toBe(0);
    m.undo();
    expect(m.findMistakes()).toBe(2);
  });

  it("is a dead end to the check, which does not ask the hint either", () => {
    const { m, hint } = provingGame((s) => s.count < 0 && cutOff());
    m.playMoves(["dec"]);
    expect(m.check()).toEqual({ kind: "dead-end", reason: SENTENCE });
    expect(hint).not.toHaveBeenCalled();
  });

  it("leaves the hint to the game where the proof is a bare verdict", () => {
    const { m, hint } = provingGame((s) => s.count < 0);
    m.playMoves(["dec"]);
    expect(m.hint()).toBeNull();
    expect(hint).toHaveBeenCalledTimes(1);
  });

  it("keeps the dealt board from loading, with words or without", () => {
    for (const proof of [() => true, cutOff]) {
      const m = new Midend({ ...fakeGame, mistakes: { noSolution: proof } });
      expect(m.newGameFromId("t3:g3-0")).toBe(DESC_NO_SOLUTION);
    }
  });
});

describe("the check's verdict on the last move", () => {
  /** A judge that follows a step down from 0 and stays silent on the rest. */
  function judgedGame() {
    const judge = vi.fn((before: FakeState, after: FakeState) =>
      after.count === before.count - 1
        ? {
            followed: before.count === 0,
            words: unshaped(phrase`Correct, and forced: a count.`, "evident"),
          }
        : null,
    );
    const m = new Midend({ ...fakeGame, hint: { ...fakeGame.hint, judgeMove: judge } });
    m.newGameFromId("t3:g3-0");
    const seen = observeMidend(m);
    const said = () => seen.last("status-bar-change");
    return { m, judge, said };
  }

  it("judges the last move on a sound board, and says so where a hint is said", () => {
    const { m, said } = judgedGame();
    m.playMoves(["dec"]);
    expect(m.check()).toEqual({ kind: "solvable", judged: true });
    expect(said()?.activeHintExplanation).toBe("Correct, and forced: a count.");
    expect(said()?.activeCheck).toBe("followed");
    m.playMoves(["dec"]);
    m.check();
    expect(said()?.activeCheck).toBe("unforced");
  });

  it("puts the verdict away on the next move, and judges nothing after an undo", () => {
    const { m, judge, said } = judgedGame();
    m.playMoves(["dec"]);
    m.check();
    m.playMoves(["inc"]);
    expect(said()?.activeHintExplanation).toBeUndefined();
    expect(said()?.activeCheck).toBeUndefined();
    m.undo();
    judge.mockClear();
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(judge).not.toHaveBeenCalled();
    expect(said()?.activeCheck).toBeUndefined();
  });

  it("is not given for a move the judge finds nothing in", () => {
    const { m, said } = judgedGame();
    m.playMoves(["inc"]);
    expect(m.check()).toEqual({ kind: "solvable" });
    expect(said()?.activeCheck).toBeUndefined();
  });
});
