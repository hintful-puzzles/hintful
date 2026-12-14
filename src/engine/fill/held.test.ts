/**
 * An answer the desc holds (`id`'s `held`), on the `seeking` fixture: a board
 * whose counts do not say where its stones are.
 */

import { describe, expect, it } from "vitest";
import * as seeking from "../../generated/engine/testing/fixtures/seeking/seeking.compiled.ts";
import {
  DESC_CONTRADICTORY,
  DESC_MALFORMED,
  DESC_REPEATED,
  DESC_TOO_SHORT,
  loadDesc,
} from "../contract/desc-error.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import { randomNew } from "../random/index.ts";
import { findMistakes, rulesOf, solve } from "./answer.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";

const game = fillGame("seeking", seeking);
const P = { w: 3, h: 3, diff: 0 };

/** The desc of a board of `w` by `h` with stones at `places`, and the counts
 * `counts`, columns then rows. */
const desc = (
  counts: readonly number[],
  places: readonly (readonly [number, number])[],
  w = 3,
  h = 3,
) => {
  const bytes = Uint8Array.from([w, h, ...places.flat()]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return `${counts.join(",")},${bin2hex(bytes)}`;
};

/** A stone on each square of the diagonal, so every line holds one: as its
 * two diagonals and its other turns would. */
const DIAGONAL = [
  [0, 0],
  [1, 1],
  [2, 2],
] as const;
const ONES = [1, 1, 1, 1, 1, 1];
const ID = desc(ONES, DIAGONAL);
const fresh = () => game.newState(P, ID);
const answer = [1, 2, 2, 2, 1, 2, 2, 2, 1];
const set = (cells: readonly (readonly [number, number])[], board = fresh()) =>
  applyEdit(seeking, board, { set: cells.flat() });

describe("an answer the desc holds", () => {
  it("is read off the desc and kept apart from the board's values", () => {
    const board = fresh();
    expect([...(board.held ?? [])]).toEqual(answer);
    expect([...board.values]).toEqual(Array(9).fill(0));
    expect(loadDesc(game, P, ID).ok).toBe(true);
  });

  it("wins the board it names and not another the counts allow", () => {
    const stones = (at: readonly number[]) =>
      set(answer.map((_, c) => [c, at.includes(c) ? 1 : 2] as const));
    expect(game.status(stones([0, 4, 8]))).toBe("solved");
    // The other diagonal meets every count, and breaks no rule.
    const other = stones([2, 4, 6]);
    const rules = rulesOf(seeking);
    expect(rules.isAnswer(other, rules.grid(other))).toBe(true);
    expect(game.status(other)).toBe("ongoing");
    expect(findMistakes(seeking, other).map((m) => m.cell)).toEqual([0, 2, 6, 8]);
  });

  it("is what Solve places, with or without the deal's aux", () => {
    const got = solve(seeking, fresh(), fresh());
    if (!got.ok) throw new Error(got.error);
    const solved = game.executeMove(fresh(), got.move);
    expect([...solved.values]).toEqual(answer);
  });

  it("is not read by a live error", () => {
    // Against the answer, and breaking no count.
    const rules = rulesOf(seeking);
    const wrong = set([[2, 1]]);
    expect(rules.violations(wrong, rules.grid(wrong))).toEqual([]);
    expect(findMistakes(seeking, wrong)).toHaveLength(1);
  });

  it("deals a board that loads, holding the answer its aux says", () => {
    const p = { w: 5, h: 4, diff: 0 };
    const { desc: dealt, aux } = game.newDesc(p, randomNew("seeking"));
    const board = game.newState(p, dealt);
    expect([...(board.held ?? [])].join("")).toBe(aux);
    expect(loadDesc(game, p, dealt).ok).toBe(true);
  });

  it.each([
    ["cut short", ID.slice(0, -2), DESC_TOO_SHORT],
    ["of another size", desc(ONES, DIAGONAL, 3, 4), DESC_MALFORMED],
    ["with a stone twice", desc(ONES, [...DIAGONAL, [0, 0]]), DESC_REPEATED],
    ["whose counts its answer breaks", desc(ONES, [[0, 0]]), DESC_CONTRADICTORY],
  ])("refuses a desc %s", (_, id, refusal) => {
    expect(loadDesc(game, P, id)).toEqual({ ok: false, error: refusal });
  });
});
