/**
 * Clues at centers (`at: center`), the middle of a square, an edge or a
 * corner, on the `orbiting` fixture: Galaxies' rules and the plainest of its
 * techniques. Written as upstream Galaxies' dot runs, a black dot's letter
 * its capital and nothing after the last dot; dealt one at the middle of
 * each region, white; drawn as a disc there, white or black, red where its
 * region breaks it. No wall runs between two squares under one dot: the
 * answer's domain fixes those edges open, drawn as none and never played.
 */

import { describe, expect, it } from "vitest";
import * as orbiting from "../../generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts";
import { COL_ERROR } from "../color/roles.ts";
import {
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
  validateDesc,
} from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../input/pointer.ts";
import { sweepPending } from "../input/target-verb.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { type FillBoard, solveBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";

const game = fillGame("orbiting", orbiting);
type Board = FillBoard<orbiting.Dealt>;

const params = (w: number, h = w) => ({ w, h, diff: orbiting.TIER.easy });
const board = (w: number, h: number, desc: string): Board =>
  game.newState(params(w, h), desc);
const written = (b: Board): string =>
  encodeDesc(orbiting, orbiting.deal, spaceOf(orbiting, b), b.dealt);

/** The squares joined to square `c` across the edges `g` holds open. */
function regionOf(sp: GridSpace, g: ArrayLike<number>, c: number): number[] {
  const seen = new Set([c]);
  for (const x of seen)
    for (const e of sp.edges) {
      const [a, z] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
      if (g[e] !== 2 || (a !== x && z !== x)) continue;
      seen.add(a === x ? z : a);
    }
  return [...seen];
}

// A 4x4 board of four 2x2 regions: their dots at the corners 8, 12, 36 and 40
// of its 7x7 centers, the last black.
const FOUR = "idxD";

describe("a clue at a center in the desc", () => {
  it("reads a letter a dot, its case its color, and writes it back", () => {
    const b = board(4, 4, FOUR);
    expect(Array.from(b.dealt.dot.at)).toEqual([8, 12, 36, 40]);
    expect(Array.from(b.dealt.dot.v)).toEqual([1, 1, 1, 2]);
    expect(written(b)).toBe(FOUR);
  });

  it("reads a z as 25 centers with no dot, whichever color follows", () => {
    // The last center of a 9x9 board's 17x17 is 288, eleven 25s and a 13.
    const z = `${"z".repeat(11)}N`;
    const b = board(9, 9, z);
    expect(Array.from(b.dealt.dot.at)).toEqual([288]);
    expect(Array.from(b.dealt.dot.v)).toEqual([2]);
    expect(written(b)).toBe(z);
  });

  it("refuses a run past the centers, a z ending it, a Z and a closing letter", () => {
    const p = params(4);
    expect(validateDesc(game, p, FOUR)).toBeNull();
    // 49 centers: a dot at 48 is the last, and at 49 past them.
    expect(validateDesc(game, p, "zx")).toBeNull();
    expect(validateDesc(game, p, "zy")).toBe(DESC_TOO_LONG);
    expect(validateDesc(game, p, "idxDz")).toBe(DESC_TOO_SHORT);
    expect(validateDesc(game, p, "iZ")).toBe(descBadCharacter("Z"));
    // The closed form's letter for the eight centers after the last dot.
    expect(validateDesc(game, p, "idxDi")).toBe(DESC_TOO_LONG);
  });
});

describe("a clue at a center dealt", () => {
  it("is one white dot at the center of each region, grown symmetric, and writes back", () => {
    let bent = 0;
    for (const seed of ["a", "b", "c", "d"]) {
      const p = params(5);
      const { desc } = game.newDesc(p, randomNew(seed));
      const b = game.newState(p, desc);
      const solved = solveBoard(orbiting, b, orbiting.TIER.easy);
      expect(solved.verdict).toBe("solved");
      const sp = spaceOf(orbiting, b);
      const g = solved.values;
      expect(orbiting.violations(g, sp, b.dealt)).toEqual([]);
      expect(Array.from(b.dealt.dot.v).every((v) => v === 1)).toBe(true);
      // Each region holds one dot, at the middle of its box, on the half
      // grid where a square's middle is odd both ways.
      const across = 2 * sp.w - 1;
      const held = new Set<number>();
      for (const p of b.dealt.dot.at) {
        const region = regionOf(sp, g, sp.centerCells[p][0]);
        for (const c of region) {
          expect(held.has(c), `square ${c} in two regions`).toBe(false);
          held.add(c);
        }
        const xs = region.map((c) => c % sp.w);
        const ys = region.map((c) => Math.floor(c / sp.w));
        expect((p % across) + 1).toBe(Math.min(...xs) + Math.max(...xs) + 1);
        expect(Math.floor(p / across) + 1).toBe(Math.min(...ys) + Math.max(...ys) + 1);
        const box =
          (Math.max(...xs) - Math.min(...xs) + 1) *
          (Math.max(...ys) - Math.min(...ys) + 1);
        if (box !== region.length) bent++;
      }
      expect(held.size).toBe(sp.cells.length);
      expect(written(b)).toBe(desc);
    }
    // Grown symmetric, not cut into rectangles: some region turns a corner.
    expect(bent).toBeGreaterThan(0);
  });
});

describe("no wall between two squares under one dot", () => {
  /** The edges board `b` deals fixed. */
  const fixedEdges = (b: Board): number[] =>
    spaceOf(orbiting, b).edges.filter((e) => b.fixed[e] === 1);

  it("fixes open the edges a dot sits on or between: four at a corner, one on an edge, none in a square", () => {
    const b = board(4, 4, FOUR);
    const sp = spaceOf(orbiting, b);
    // Each corner dot's four squares and the four edges among them.
    const under = Array.from(b.dealt.dot.at).flatMap((p) => {
      const C = sp.centerCells[p];
      return sp.edges.filter(
        (e) => C.includes(sp.edgeEnds[2 * e]) && C.includes(sp.edgeEnds[2 * e + 1]),
      );
    });
    expect(under.length).toBe(16);
    expect(fixedEdges(b)).toEqual([...under].sort((x, y) => x - y));
    for (const e of under) expect(b.values[e]).toBe(2);
    const edged = board(4, 3, "p");
    expect(fixedEdges(edged)).toEqual([spaceOf(orbiting, edged).edgeOf(4, 5)]);
    expect(fixedEdges(board(3, 3, "m"))).toEqual([]);
  });

  it("finishes a dealt board with no technique for them", () => {
    for (const seed of ["e", "f"]) {
      const p = params(5);
      const b = game.newState(p, game.newDesc(p, randomNew(seed)).desc);
      expect(fixedEdges(b).length).toBeGreaterThan(0);
      expect(solveBoard(orbiting, b, orbiting.TIER.easy).verdict).toBe("solved");
    }
  });

  it("takes no click on a fixed edge, and draws it as none", () => {
    const b = board(4, 3, "p");
    const ds = game.newDrawState(b, TS);
    const o = (game.computeSize(params(4, 3), TS).w - 4 * TS) / 2;
    const click = (x: number) => {
      const ui = game.newUi(b);
      const at = { x: o + x * TS, y: o + 1.5 * TS };
      const made: unknown[] = [];
      for (const button of [LEFT_BUTTON, LEFT_RELEASE])
        do {
          const got = game.interpretMove(b, ui, ds, at, button);
          if (got !== null && got !== UI_UPDATE) made.push(got);
        } while (sweepPending(ui));
      return made;
    };
    // The edge under the dot, between the middle row's first two squares,
    // and the one beside it.
    expect(click(1)).toEqual([]);
    expect(click(2)).toEqual([{ set: [spaceOf(orbiting, b).edgeOf(5, 6), 1] }]);
    const e = spaceOf(orbiting, b).edgeOf(4, 5);
    const fixed = b.fixed.slice();
    fixed[e] = 0;
    const values = b.values.slice();
    values[e] = 0;
    expect(draw(b)).toEqual(draw({ ...b, fixed, values }));
  });
});

const TS = 48;
const colors = game.colors(DEFAULT_BACKGROUND);
function draw(b: Board): readonly DrawOp[] {
  const dr = new RecordingDrawing(colors);
  game.redraw(dr, game.newDrawState(b, TS), {
    state: b,
    prev: null,
    dir: 1,
    ui: game.newUi(b),
    animTime: 0,
    flash: NO_FLASH,
  });
  return dr.ops;
}

describe("a clue at a center drawn", () => {
  const discs = (ops: readonly DrawOp[]) =>
    ops.flatMap((op) => (op.op === "circle" && op.r === TS / 4 ? [op] : []));

  it("draws a disc at each dot's corner, white or black, rimmed in ink", () => {
    const b = board(4, 4, FOUR);
    const o = (game.computeSize(params(4), TS).w - 4 * TS) / 2;
    const ds = discs(draw(b));
    expect(ds.map((d) => [d.cx - o, d.cy - o])).toEqual([
      [TS, TS],
      [3 * TS, TS],
      [TS, 3 * TS],
      [3 * TS, 3 * TS],
    ]);
    expect(ds.map((d) => colors[d.fill])).toEqual([
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
      [0, 0, 0],
    ]);
    expect(ds.every((d) => d.outline !== COL_ERROR)).toBe(true);
  });

  it("draws a dot at a square's middle and at an edge's", () => {
    // A 3x3 board's middle square, 12 of its 5x5 centers; a 4x3 board's
    // edge between its first two squares of the middle row, 15 of 7x5.
    const o3 = (game.computeSize(params(3), TS).w - 3 * TS) / 2;
    expect(discs(draw(board(3, 3, "m"))).map((d) => [d.cx - o3, d.cy - o3])).toEqual([
      [1.5 * TS, 1.5 * TS],
    ]);
    const o4 = (game.computeSize(params(4, 3), TS).w - 4 * TS) / 2;
    expect(discs(draw(board(4, 3, "p"))).map((d) => [d.cx - o4, d.cy - o4])).toEqual([
      [TS, 1.5 * TS],
    ]);
  });

  it("rims a dot red where the region walled round it is not turned about it", () => {
    // The dot between the first two squares of a 4x3 board's middle row,
    // walled into its first `cut` columns: two turn about it, three do not.
    const b = board(4, 3, "p");
    const sp = spaceOf(orbiting, b);
    const red = (cut: number) => {
      const values = b.values.slice();
      for (const e of sp.edges)
        if (
          sp.edgeEnds[2 * e] % 4 === cut - 1 &&
          sp.edgeEnds[2 * e + 1] === sp.edgeEnds[2 * e] + 1
        )
          values[e] = 1;
      return discs(draw({ ...b, values })).map((d) => d.outline === COL_ERROR);
    };
    expect(red(3)).toEqual([true]);
    expect(red(2)).toEqual([false]);
  });
});
