/**
 * The hint of a probed board, on the `sounding` fixture: the ladder's steps,
 * then a probe, the squares found by trying, and the check.
 */

import { describe, expect, it } from "vitest";
import * as sounding from "../../../generated/engine/testing/fixtures/sounding/sounding.compiled.ts";
import { CELL, type Sentence, stepMarks } from "../../contract/hint-words.ts";
import { bin2hex, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import { renderScenario } from "../../testing/render-scenario.ts";
import { fillGame } from "../game.ts";

const game = fillGame("sounding", sounding);
type Params = Parameters<typeof game.newState>[0];
const params = (w: number, h: number): Params => ({
  w,
  h,
  diff: 0,
  sizes: { fewest: 1, most: w * h },
});
/** A box that must hold `n` stones, so the count can settle squares no beam
 * reaches. */
const exactly = (n: number): Params => ({
  w: 4,
  h: 4,
  diff: 0,
  sizes: { fewest: n, most: n },
});

const desc = (w: number, h: number, places: readonly (readonly number[])[]) => {
  const bytes = Uint8Array.from([w, h, ...places.flat()]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};

/** Follow the hint from a fresh board, each step's move as it says it, to the
 * board it leaves solved. */
function follow(p: Params, id: string) {
  let board = game.newState(p, id);
  const rungs: string[] = [];
  const said: string[] = [];
  for (let turns = 0; game.status(board) !== "solved"; turns++) {
    if (turns > 100) throw new Error("the walk does not end");
    const plan = game.hint?.plan(board);
    if (!plan?.ok) throw new Error(`no hint after ${rungs.join(" ")}: ${plan?.error}`);
    for (const step of plan.steps) {
      expect(game.hint?.keepTrack(step.move, step, board)).toBe("completed");
      board = game.executeMove(board, step.move);
      rungs.push(step.rung as string);
      said.push(step.explanation);
      // A step a probe changes the board under is planned again.
      if ("probe" in step.move) break;
    }
  }
  return { board, rungs, said };
}

describe("a probed board's hint", () => {
  it("probes, deduces and checks its way to the answer", () => {
    const { rungs } = follow(params(4, 4), desc(4, 4, [[1, 2]]));
    expect(rungs[0]).toBe("probe");
    expect(rungs).toContain("ray");
    expect(rungs.at(-1)).toBe("check");
  });

  // A slot's index is a square's too, so an outline drawn by index would sit
  // inside the box.
  it("outlines a beam's slots past the edge, and says the other value is lost", () => {
    let board = game.newState(params(4, 4), desc(4, 4, [[1, 2]]));
    let plan = game.hint?.plan(board);
    for (let turns = 0; plan?.ok && plan.steps[0].rung === "probe"; turns++) {
      if (turns > 16) throw new Error("no beam settles a square");
      board = game.executeMove(board, plan.steps[0].move);
      plan = game.hint?.plan(board);
    }
    if (!plan?.ok) throw new Error("no hint");
    const [step] = plan.steps;
    expect(step.rung).toBe("ray");
    const outlined = stepMarks({ words: step.words }).of("outline", CELL);
    expect(outlined.length).toBeGreaterThan(0);
    for (const { x, y } of outlined)
      expect(x === -1 || x === 4 || y === -1 || y === 4).toBe(true);
    expect((step.words as Sentence).form).toEqual({
      relation: "forced",
      rivals: "lost",
    });
  });

  it("puts the stones no beam settles alone as one run", () => {
    const { rungs, said } = follow(exactly(6), "f772d11787ef5582e6bceb115423");
    const first = rungs.indexOf("search");
    expect(said[first]).toMatch(/^No beam settles a square alone.*outlined/);
    expect(said[first + 1]).toMatch(/^(Next|Last), put a stone/);
  });

  it("says where the count alone settles a square", () => {
    const { rungs, said } = follow(exactly(6), "0552ffae26de10db2d10b07d4aa0");
    expect(said[rungs.indexOf("rules")]).toContain("1 more stone hides");
  });

  it("asks for a press on the slot, saying whether any beam was sent", () => {
    const fresh = game.newState(params(4, 4), desc(4, 4, [[1, 2]]));
    const plan = game.hint?.plan(fresh);
    if (!plan?.ok) throw new Error("no hint");
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].move).toEqual({ probe: [0] });
    expect(plan.steps[0].explanation).toContain("No beam is sent yet");
  });

  it("asks for no beam whose way the marks already settle", () => {
    // Every square marked, so no beam would tell more, though none is sent.
    const fresh = game.newState(params(4, 4), desc(4, 4, [[1, 2]]));
    const marked = game.executeMove(fresh, {
      set: Array.from({ length: 16 }, (_, c) => [c, c === 9 ? 1 : 2]).flat(),
    });
    const plan = game.hint?.plan(marked);
    if (!plan?.ok) throw new Error("no hint");
    expect(plan.steps.map((s) => s.move)).toEqual([{ check: [] }]);
  });

  it("is over once the slot it asks for is revealed", () => {
    const fresh = game.newState(params(4, 4), desc(4, 4, [[1, 2]]));
    const plan = game.hint?.plan(fresh);
    if (!plan?.ok) throw new Error("no hint");
    const [step] = plan.steps;
    expect(game.hint?.keepTrack({ set: [0, 2] }, step, fresh)).toBe("off");
    const probed = game.executeMove(fresh, step.move);
    expect(game.hint?.refreshStep?.(step, probed)).toBeNull();
  });

  it("rings the slot to probe, and the check's button", () => {
    const id = `w4h4m1M16:${desc(4, 4, [[1, 2]])}`;
    const rings = (moves: NonNullable<Parameters<typeof renderScenario>[0]["moves"]>) =>
      renderScenario({ game, id, moves, showHint: true }).recording.ops.filter(
        (o) => o.op === "ring",
      );
    expect(rings([])).toHaveLength(1);
    // The stone marked, every probe answers it as the box does.
    expect(
      rings([{ set: [9, 1] }, { probe: [0, 1, 2, 3, 8, 9, 10, 11] }]),
    ).toHaveLength(1);
  });
});
