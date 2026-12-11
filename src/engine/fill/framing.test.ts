/**
 * An answer divided into rectangles (`walls: rectangles`), stretched by a
 * decimal setting (`stretch`), and a number dealt at a random square of each
 * (`deal.oneIn`), moved inside it at the search tier while the search
 * finds another answer, on the `framing` fixture: Rectangles' rules and the
 * plainest of its techniques.
 */

import { describe, expect, it } from "vitest";
import * as framing from "../../generated/engine/testing/fixtures/framing/framing.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { type ClueList, clueList } from "../solve/describe-runtime.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf, solveBoard } from "./board.ts";
import { type DealContext, dealContext } from "./deal/context.ts";
import { partsOf } from "./deal/once-each.ts";
import { oneInMended } from "./deal/one-in.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import { fillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { squareName } from "./hint.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";

const game = fillGame("framing", framing);

const params = (w: number, h: number, e = 0, diff = framing.TIER.easy): FillParams => ({
  w,
  h,
  diff,
  ...(e === 0 ? {} : { settings: { e } }),
});

/** A board of `framing` dealt on `p`, and its answer. */
function dealt(p: FillParams, seed: string) {
  const { desc, aux } = dealFill(framing, framing.deal, p, randomNew(seed));
  const sp = paramSpaceOf(framing, p);
  const clues = decoded(p, desc);
  return { board: newBoard(framing, p.w, p.h, clues), aux, sp, desc };
}

/** The clues of desc `desc` on a board of `p`, its ruleset's size beside them. */
function decoded(p: FillParams, desc: string): framing.Dealt {
  const sizes = { ruleset: p.sizes?.["ruleset"] ?? 0 };
  const sp = paramSpaceOf(framing, p);
  const clues = descValue(
    decodeDesc(framing.deal, sp, framing.clueMax, desc, null, [], 0, sizes),
  );
  return { ...(clues as framing.Dealt), ...sizes };
}

/** Whether the cells `cells` of a board `w` wide fill the rectangle they
 * span. */
function isRectangle(cells: readonly number[], w: number): boolean {
  const xs = cells.map((c) => c % w);
  const ys = cells.map((c) => Math.floor(c / w));
  const across = Math.max(...xs) - Math.min(...xs) + 1;
  const down = Math.max(...ys) - Math.min(...ys) + 1;
  return across * down === cells.length;
}

describe("an answer divided into rectangles, a number in each", () => {
  it("deals a board the ladder finishes, each region a rectangle holding its size once", () => {
    for (const [w, h, e] of [
      [7, 7, 0],
      [8, 10, 0],
      [8, 10, 1],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, e);
        const { board, aux, sp } = dealt(p, `${w}x${h}e${e}${seed}`);
        const got = solveBoard(framing, board, framing.TIER.easy);
        expect(got.verdict, `${w}x${h}e${e} ${seed}`).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        const regions = partsOf(framing.deal.sample as WallsSample, sp, got.values);
        const { at, v } = board.dealt.number;
        for (const cells of regions) {
          expect(isRectangle(cells, w)).toBe(true);
          const held = [...at.keys()].filter((q) => cells.includes(at[q]));
          expect(held).toHaveLength(1);
          expect(v[held[0]]).toBe(cells.length);
        }
      }
  });

  it("divides into rectangles of two squares or more, fewer of them as the board is stretched", () => {
    const sp = paramSpaceOf(framing, { w: 12, h: 12 });
    const count = (e: number): number => {
      let parts = 0;
      for (let s = 0; s < 40; s++) {
        const part = dividePartition(
          { rectangles: true, stretch: "e" },
          sp,
          {},
          randomNew(`stretch-${s}`),
          () => e,
        ) as Int32Array;
        const sizes = new Map<number, number>();
        for (const c of sp.cells) sizes.set(part[c], (sizes.get(part[c]) ?? 0) + 1);
        for (const n of sizes.values()) expect(n).toBeGreaterThan(1);
        for (const k of sizes.keys())
          expect(
            isRectangle(
              sp.cells.filter((c) => part[c] === k),
              12,
            ),
          ).toBe(true);
        parts += sizes.size;
      }
      return parts;
    };
    // Measured 2026-12-11 on these seeds: 1,076 rectangles unstretched, 440
    // stretched to twice the base grid's sides.
    expect(count(1)).toBeLessThan(count(0) / 2);
  });

  it("writes the stretch in the full ID alone, where it is not 0, and reads it back", () => {
    expect(game.encodeParams(params(8, 10, 0.5), true)).toBe("8x10e0.5de");
    expect(game.encodeParams(params(8, 10, 0.5), false)).toBe("8x10");
    expect(game.encodeParams(params(8, 10), true)).toBe("8x10de");
    expect(game.decodeParams("8x10e0.5de").settings?.["e"]).toBe(0.5);
  });
});

describe("an Unreasonable board, its numbers moved while there is another answer", () => {
  it("deals a board the ladder stops short of and the search proves has one answer", () => {
    for (const [w, h] of [
      [7, 7],
      [8, 10],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, 0, framing.TIER.unreasonable);
        const { board, aux } = dealt(p, `u${w}x${h}${seed}`);
        expect(solveBoard(framing, board, framing.TIER.easy).verdict).toBe("unsolved");
        const found = searchBoard(framing, board);
        expect(found.kind, `${w}x${h} ${seed}`).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("mends a board of several answers to one, each number still in its rectangle", () => {
    const p = params(7, 7, 0, framing.TIER.unreasonable);
    let several = 0;
    let mended = 0;
    for (let s = 0; s < 60; s++) {
      // An answer, and its numbers each at a random square of its rectangle.
      const { board, sp } = dealt(params(7, 7), `mend-${s}`);
      const g = solveBoard(framing, board, framing.TIER.easy).values;
      const rs = randomNew(`mend-pick-${s}`);
      const cx = dealContext(framing, framing.deal, p, rs);
      const drawn = framing.deriveClues(g, sp, {}, { ruleset: 0 }, (n) =>
        randomUpto(rs, n),
      );
      if (searchBoard(framing, cx.board(drawn)).kind !== "several") continue;
      several++;
      const got = oneInMended(cx, framing.oneIn, framing.besideKinds, g, drawn);
      if (got === null) continue;
      mended++;
      const found = searchBoard(framing, cx.board(got));
      expect(found.kind).toBe("one");
      if (found.kind === "one")
        expect(encodeAnswer(found.solution)).toBe(encodeAnswer(g));
      for (const cells of partsOf(framing.deal.sample as WallsSample, sp, g)) {
        const held = [...got.number.at.keys()].filter((q) =>
          cells.includes(got.number.at[q]),
        );
        expect(held).toHaveLength(1);
        expect(got.number.v[held[0]]).toBe(cells.length);
      }
    }
    // Measured 2026-12-11 on these seeds: 19 of 60 draws had several answers,
    // and the mend gave every one of them one.
    expect(several).toBeGreaterThan(10);
    expect(mended).toBeGreaterThan((several * 3) / 4);
  });

  it("moves a clue dealt beside a number with it", () => {
    // A Framed draw shows every shape, which left one answer on each of 60
    // at 12x12 (2026-12-11), so the mend never moves one there. `mark` is a
    // kind beside the numbers that the board does not read, valued by the
    // square it is on, so the move shows apart from the search.
    const p = params(7, 7, 0, framing.TIER.unreasonable);
    const mark = {
      of: "number",
      value: (_g: ArrayLike<number>, _sp: unknown, _cl: unknown, at: number) =>
        at + 100,
    };
    let mended = 0;
    for (let s = 0; s < 30 && mended < 5; s++) {
      const { board, sp } = dealt(params(7, 7), `mend-${s}`);
      const g = solveBoard(framing, board, framing.TIER.easy).values;
      const rs = randomNew(`mend-pick-${s}`);
      const cx = dealContext(framing, framing.deal, p, rs);
      const drawn = framing.deriveClues(g, sp, {}, { ruleset: 0 }, (n) =>
        randomUpto(rs, n),
      );
      if (searchBoard(framing, cx.board(drawn)).kind !== "several") continue;
      const at = Array.from(drawn.number.at);
      type Marked = framing.Dealt & { mark: ClueList };
      const marked: Marked = {
        ...drawn,
        mark: clueList(
          at,
          at.map((c) => c + 100),
          sp.cells.length,
        ),
      };
      const got = oneInMended<Marked>(
        cx as unknown as DealContext<Marked>,
        framing.oneIn,
        { mark },
        g,
        marked,
      );
      if (got === null) continue;
      mended++;
      expect(Array.from(got.number.at)).not.toEqual(at);
      expect(Array.from(got.mark.at)).toEqual(Array.from(got.number.at));
      expect(Array.from(got.mark.v)).toEqual(Array.from(got.number.at, (c) => c + 100));
    }
    expect(mended).toBe(5);
  });
});

/** A Framed board's params. */
const framed = (w: number, h: number, diff = framing.TIER.easy): FillParams => ({
  w,
  h,
  diff,
  sizes: { ruleset: 1 },
});

/** The shape a clue names for the rectangle `cells` of a board `w` wide: 1
 * square, 2 tall, 3 wide. */
function shapeOf(cells: readonly number[], w: number): number {
  const across = new Set(cells.map((c) => c % w)).size;
  const down = new Set(cells.map((c) => Math.floor(c / w))).size;
  return across === down ? 1 : down > across ? 2 : 3;
}

describe("a Framed board: a shape beside each number, sizes hidden to ?", () => {
  it("deals each number its rectangle's shape, turns sizes to ? and takes shapes off while the tier still finishes", () => {
    let hidden = 0;
    let bare = 0;
    for (const [w, h, diff] of [
      [7, 7, framing.TIER.easy],
      [8, 10, framing.TIER.easy],
      [7, 7, framing.TIER.unreasonable],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = framed(w, h, diff);
        const { board, aux, sp } = dealt(p, `f${w}x${h}d${diff}${seed}`);
        const { number, shape } = board.dealt;
        if (diff === framing.TIER.easy) {
          const got = solveBoard(framing, board, diff);
          expect(got.verdict, `${w}x${h} ${seed}`).toBe("solved");
          expect(encodeAnswer(got.values)).toBe(aux);
        } else {
          expect(solveBoard(framing, board, framing.TIER.easy).verdict).toBe(
            "unsolved",
          );
          const found = searchBoard(framing, board);
          expect(found.kind, `${w}x${h} ${seed}`).toBe("one");
        }
        const g = Uint8Array.from(aux, (c) => Number(c));
        for (const cells of partsOf(framing.deal.sample as WallsSample, sp, g)) {
          // Every rectangle keeps its clue: a size, or a `?`.
          const held = cells.filter((c) => number.valueAt[c] >= 0);
          expect(held).toHaveLength(1);
          const [at] = held;
          const v = number.valueAt[at];
          expect([0, cells.length]).toContain(v);
          if (v === 0) hidden++;
          // A shape is only ever beside a number, and names the rectangle's.
          if (shape.valueAt[at] >= 0) expect(shape.valueAt[at]).toBe(shapeOf(cells, w));
          else bare++;
          for (const c of cells) if (c !== at) expect(shape.valueAt[c]).toBe(-1);
        }
      }
    expect(hidden).toBeGreaterThan(0);
    expect(bare).toBeGreaterThan(0);
  });

  it("deals a Plain board no shape and no ?", () => {
    const { board } = dealt(params(7, 7), "plain");
    expect(board.dealt.shape.at).toHaveLength(0);
    expect(Array.from(board.dealt.number.v)).not.toContain(0);
  });

  it("writes a shape as its letter, its size after it unless it is ?, and a bare ? as A", () => {
    const p = framed(3, 2);
    const sp = paramSpaceOf(framing, p);
    // S: a square ?; _3, a 3 straight after a clue; W2: a wide 2; A: a ?
    // naming no shape; T4: a tall 4.
    const desc = "S_3W2AT4a";
    const clues = decoded(p, desc);
    const { number, shape } = clues;
    expect(Array.from(number.valueAt)).toEqual([0, 3, 2, 0, 4, -1]);
    expect(Array.from(shape.valueAt)).toEqual([1, -1, 3, -1, 2, -1]);
    expect(encodeDesc(framing, framing.deal, sp, clues)).toBe(desc);
    // `S3_2`: a square 3, then a 2.
    expect(Array.from(decoded(p, "S3_2d").number.valueAt)).toEqual([
      3, 2, -1, -1, -1, -1,
    ]);
    expect(game.encodeParams(p, false)).toBe("3x2p");
  });

  it("names a square by its shape before its size, and one with no size as a clue", () => {
    expect(squareName([4])).toBe("4");
    expect(squareName([4, "tall"])).toBe("tall 4");
    expect(squareName(["?", "tall"])).toBe("tall clue");
    expect(squareName(["?"])).toBe("? clue");
  });

  it("is said by the hint as the board draws each clue", () => {
    const said: string[] = [];
    for (const seed of ["a", "b", "c", "d"]) {
      const p = framed(7, 7);
      const { desc } = dealt(p, `said-${seed}`);
      let at = game.newState(p, desc);
      for (let k = 0; game.status(at) !== "solved" && k < 60; k++) {
        const got = game.hint.plan(at, undefined, game.newUi(at));
        if (!got.ok) throw new Error("no plan");
        said.push(got.steps[0].explanation);
        at = game.executeMove(at, got.steps[0].move);
      }
      expect(game.status(at)).toBe("solved");
    }
    const named = said.flatMap((s) => /fits the ([^.,]+)/.exec(s)?.[1] ?? []);
    expect(named.length).toBeGreaterThan(4);
    for (const n of named)
      expect(n).toMatch(/^((square|tall|wide) )?[0-9]+$|^(square|tall|wide|\?) clue$/);
    // A shape is named, and so is a `?`.
    expect(named.some((n) => /^(square|tall|wide)/.test(n))).toBe(true);
    expect(named.some((n) => / clue$/.test(n))).toBe(true);
  });
});
