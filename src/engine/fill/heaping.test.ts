/**
 * Numbers that are their region's size, on the `heaping` fixture: an answer
 * dealt as areas (`sample.areas`), and a board of numbers whose ladder rules
 * numbers out of squares and shows no note.
 */

import { describe, expect, it } from "vitest";
import * as heaping from "../../generated/engine/testing/fixtures/heaping/heaping.compiled.ts";
import { randomNew } from "../random/index.ts";
import { type FillBoard, solveBoard } from "./board.ts";
import { fillGame } from "./game.ts";

type Board = FillBoard<heaping.Dealt>;

const game = fillGame("heaping", heaping);

function dealt(id: string, seed: string): { b: Board; answer: number[] } {
  const p = game.decodeParams(id);
  const { desc, aux } = game.newDesc(p, randomNew(`heaping-${id}-${seed}`));
  return {
    b: game.newState(p, desc),
    answer: Array.from(aux ?? "", (ch) => Number.parseInt(ch, 36)),
  };
}

/** The size of the group of equal numbers holding each square of `g`. */
function groupSizes(g: ArrayLike<number>, w: number, h: number): number[] {
  const out = new Array<number>(w * h).fill(0);
  for (let from = 0; from < w * h; from++) {
    if (out[from] !== 0) continue;
    const group = [from];
    const seen = new Set(group);
    for (let i = 0; i < group.length; i++) {
      const c = group[i];
      const [x, y] = [c % w, Math.floor(c / w)];
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const o = ny * w + nx;
        if (
          nx >= 0 &&
          nx < w &&
          ny >= 0 &&
          ny < h &&
          !seen.has(o) &&
          g[o] === g[from]
        ) {
          seen.add(o);
          group.push(o);
        }
      }
    }
    for (const c of group) out[c] = group.length;
  }
  return out;
}

describe("numbers dealt as their region's size", () => {
  it("deals a board whose answer's groups each hold their number of squares", () => {
    for (const seed of ["a", "b", "c"]) {
      const { b, answer } = dealt("7x9de", seed);
      expect(answer).toHaveLength(63);
      expect(groupSizes(answer, b.w, b.h)).toEqual(answer);
      expect(Math.max(...answer)).toBeLessThanOrEqual(9);
      const got = solveBoard(heaping, b, heaping.TIER.easy);
      expect(got.verdict).toBe("solved");
      expect(Array.from(got.values)).toEqual(answer);
    }
  });

  it("holds the largest number to the longer side, three at least", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      for (const [id, largest] of [
        ["2x2de", 3],
        ["5x3de", 5],
      ] as const) {
        const { answer } = dealt(id, seed);
        expect(Math.max(...answer)).toBeLessThanOrEqual(largest);
      }
    }
  });

  it("hints a board to its end by steps that fill, never one that only strikes", () => {
    const { b, answer } = dealt("7x9de", "hint");
    const got = game.hint?.plan(b);
    if (!got?.ok) throw new Error("no hint");
    let state = b;
    for (let guard = 0; guard < 200; guard++) {
      const next = game.hint?.plan(state);
      if (!next?.ok) break;
      expect(next.steps[0].explanation).not.toBe("");
      state = game.executeMove(state, next.steps[0].move);
    }
    expect(Array.from(state.values)).toEqual(answer);
  });
});
