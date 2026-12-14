/**
 * An answer dealt as paths (`deal.sample`'s `paths`), on the `chaining`
 * fixture: under Pairs many paths filling the board, under Path one through
 * every square with walls beside it, mended and stripped until the board is
 * of its tier; and the walls written in its ID (`wallRuns`).
 */

import { describe, expect, it } from "vitest";
import * as chaining from "../../generated/engine/testing/fixtures/chaining/chaining.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { solveBoard } from "./solving.ts";

const PATH = 0;
const PAIRS = 1;
const SIDE = 5;
const LINE = 1;

/** A dealt board, read back from its ID. */
function deal(ruleset: number, diff: number, seed: number) {
  const p = { w: SIDE, h: SIDE, diff, sizes: { ruleset } };
  const { desc, aux } = dealFill(
    chaining,
    chaining.deal,
    p,
    randomNew(`${ruleset} ${diff} ${seed}`),
  );
  const sp = paramSpaceOf(chaining, p);
  const read = descValue(
    decodeDesc<chaining.Dealt>(
      chaining.deal,
      sp,
      chaining.clueMax,
      desc,
      null,
      [],
      0,
      p.sizes,
    ),
  ).clues;
  const clues = { ...read, ruleset };
  const board = newBoard(chaining, SIDE, SIDE, clues, []);
  const answer = Uint8Array.from(aux, (ch) => Number.parseInt(ch, 36));
  const numbers = new Map<number, number[]>();
  clues.number.at.forEach((c, i) => {
    const n = clues.number.v[i];
    numbers.set(n, [...(numbers.get(n) ?? []), c]);
  });
  return { desc, sp, clues, board, answer, numbers };
}

/** The squares of the piece of line from `from`, in the order walked. */
function walk(
  sp: ReturnType<typeof paramSpaceOf>,
  answer: ArrayLike<number>,
  from: number,
): number[] {
  const out = [from];
  for (let at = from; ; ) {
    const next = sp.adj4[at].find(
      (c, i) => answer[sp.adj4Edges[at][i]] === LINE && !out.includes(c),
    );
    if (next === undefined) return out;
    at = next;
    out.push(at);
  }
}

const boards = [PATH, PAIRS].flatMap((ruleset) =>
  [0, 1, 2].flatMap((diff) =>
    [0, 1, 2, 3].map((seed) => ({ ruleset, diff, ...deal(ruleset, diff, seed) })),
  ),
);

describe("an answer dealt as paths", () => {
  it("is an answer to its board, which is of its tier", () => {
    for (const { diff, sp, clues, board, answer } of boards) {
      expect(chaining.isAnswer(answer, sp, clues)).toBe(true);
      if (diff < 2) expect(solveBoard(chaining, board, diff).verdict).toBe("solved");
      if (diff > 0)
        expect(solveBoard(chaining, board, diff - 1).verdict).toBe("unsolved");
    }
  });

  it("keeps only walls the board needs at its tier", () => {
    let walls = 0;
    for (const { diff, clues } of boards.filter((b) => b.diff < 2)) {
      for (let gone = 0; gone < clues.wall.at.length; gone++) {
        const at = [...clues.wall.at].filter((_, i) => i !== gone);
        const without = {
          ...clues,
          wall: clueList(
            at,
            at.map(() => 1),
            clues.wall.byAt.length,
          ),
        };
        const board = newBoard(chaining, SIDE, SIDE, without, []);
        expect(solveBoard(chaining, board, diff).verdict).not.toBe("solved");
        walls++;
      }
    }
    expect(walls).toBeGreaterThan(3);
  });

  it("writes its board back as it was read", () => {
    for (const { desc, sp, clues } of boards)
      expect(encodeDesc(chaining, chaining.deal, sp, clues)).toBe(desc);
    // A board with walls, and one without.
    expect(boards.some((b) => b.desc.includes(","))).toBe(true);
    expect(boards.some((b) => !b.desc.includes(","))).toBe(true);
  });

  it("numbers one path through every square along from 1 on its ends", () => {
    for (const { sp, clues, answer, numbers } of boards.filter(
      (b) => b.ruleset === PATH,
    )) {
      const highest = numbers.size;
      expect([...numbers.values()].every((cs) => cs.length === 1)).toBe(true);
      const line = walk(sp, answer, numbers.get(1)?.[0] as number);
      expect(line).toHaveLength(sp.cells.length);
      expect(line.at(-1)).toBe(numbers.get(highest)?.[0]);
      const met = line.flatMap((c) => {
        const i = clues.number.byAt[c];
        return i < 0 ? [] : [clues.number.v[i]];
      });
      expect(met).toEqual(Array.from({ length: highest }, (_, i) => i + 1));
      for (const e of clues.wall.at) expect(answer[e]).not.toBe(LINE);
    }
  });

  it("numbers each pair's ends alike in reading order, with no wall", () => {
    for (const { sp, clues, answer, numbers } of boards.filter(
      (b) => b.ruleset === PAIRS,
    )) {
      expect(clues.wall.at).toHaveLength(0);
      const firsts = Array.from({ length: numbers.size }, (_, i) => {
        const [a, b] = numbers.get(i + 1) as number[];
        expect(walk(sp, answer, a).at(-1)).toBe(b);
        return Math.min(a, b);
      });
      expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
    }
  });
});
