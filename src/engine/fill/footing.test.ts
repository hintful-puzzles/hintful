/**
 * An answer built on the walls of crossing runs (`first.crossed`) and mended a
 * value at a time until the ladder finishes its board at the tier
 * (`sample.redrawn`); and the numbers of two runs drawn in one wall
 * (`play.heads`), on the `footing` fixture.
 */

import { describe, expect, it } from "vitest";
import * as footing from "../../generated/engine/testing/fixtures/footing/footing.compiled.ts";
import { COL_CURSOR, COL_ERROR } from "../color/roles.ts";
import { descValue } from "../contract/desc-error.ts";
import { CURSOR_RIGHT } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { crossedWalls } from "./deal/crossed.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { solveBoard } from "./solving.ts";

const { TIER } = footing;

/** The lengths of the runs of open squares through each open square of `wall`,
 * a `w` wide board, across and down. */
function runsThrough(wall: Uint8Array, w: number): number[] {
  const open = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y * w < wall.length && wall[y * w + x] === 0;
  const reach = (x: number, y: number, dx: number, dy: number): number =>
    open(x + dx, y + dy) ? 1 + reach(x + dx, y + dy, dx, dy) : 0;
  return [...wall.keys()]
    .filter((c) => wall[c] === 0)
    .flatMap((c) => {
      const x = c % w;
      const y = (c - x) / w;
      return [
        1 + reach(x, y, 1, 0) + reach(x, y, -1, 0),
        1 + reach(x, y, 0, 1) + reach(x, y, 0, -1),
      ];
    });
}

describe("the walls of crossing runs", () => {
  const told = { share: 0.35, longest: 5, symmetry: "halfTurn" } as const;

  it("leave every open square in a run each way, none past the longest", () => {
    for (const [w, h] of [
      [4, 4],
      [7, 5],
      [10, 10],
    ])
      for (const seed of ["a", "b", "c", "d"]) {
        const wall = crossedWalls(w, h, told, randomNew(seed));
        const runs = runsThrough(wall, w);
        expect(runs.length).toBeGreaterThan(0);
        expect(Math.min(...runs)).toBeGreaterThanOrEqual(2);
        expect(Math.max(...runs)).toBeLessThanOrEqual(5);
      }
  });

  it("stand on the first row and column, and keep the symmetry past them", () => {
    const wall = crossedWalls(9, 8, told, randomNew("turn"));
    for (let c = 0; c < wall.length; c++) {
      const x = c % 9;
      const y = (c - x) / 9;
      if (x === 0 || y === 0) expect(wall[c]).toBe(1);
      else expect(wall[c]).toBe(wall[(8 - y) * 9 + 9 - x]);
    }
  });
});

describe("an answer redrawn a value at a time", () => {
  it("deals each tier a board it finishes and the tier below does not", () => {
    for (const diff of [TIER.easy, TIER.normal])
      for (const seed of ["a", "b", "c"]) {
        const p = { w: 6, h: 6, diff };
        const { desc, aux } = dealFill(footing, footing.deal, p, randomNew(seed));
        const sp = paramSpaceOf(footing, p);
        const { clues } = descValue(
          decodeDesc(footing.deal, sp, footing.clueMax, desc),
        );
        const board = newBoard(footing, 6, 6, clues);
        const got = solveBoard(footing, board, diff);
        expect(got.verdict).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        if (diff > 0)
          expect(solveBoard(footing, board, diff - 1).verdict).toBe("unsolved");
      }
  });
});

describe("the numbers of runs in the walls", () => {
  const game = fillGame("footing", footing);
  const params = game.decodeParams("6x6de");
  const { desc } = game.newDesc(params, randomNew("walls"));
  const board = game.newState(params, desc);
  /** Each number of the runs, `[square, number, the way its run goes]`. */
  const numbers = (["across", "down"] as const).flatMap((kind) => {
    const { at, v } = board.dealt[kind] as { at: Int32Array; v: Int32Array };
    return [...at].map((c, k) => ({ c, v: v[k], kind }));
  });
  /** The squares of the run of a number. */
  const runOf = ({ c, kind }: { c: number; kind: "across" | "down" }): number[] => {
    const step = kind === "across" ? 1 : 6;
    const out: number[] = [];
    for (
      let x = c + step;
      x < 36 && (step === 6 || x % 6 !== 0) && board.fixed[x] === 0;
      x += step
    )
      out.push(x);
    return out;
  };
  const texts = (edits: readonly number[]) => {
    const { recording } = renderScenario({
      game,
      id: `6x6de:${desc}`,
      moves: edits.length === 0 ? [] : [{ set: edits }],
    });
    return recording.ops.flatMap((o) => (o.op === "text" ? [o] : []));
  };

  it("are each drawn once, a wall before two runs holding both", () => {
    const drawn = texts([]);
    expect(drawn.map((o) => o.text).sort()).toEqual(
      numbers.map((n) => String(n.v)).sort(),
    );
    const walls = numbers.map((n) => n.c);
    expect(new Set(walls).size).toBeLessThan(walls.length);
    // No two in one place: a wall's across number is above its down one.
    expect(new Set(drawn.map((o) => `${o.x},${o.y}`)).size).toBe(numbers.length);
  });

  it("change color as their run is filled, and are red where it is broken", () => {
    const head = numbers.find((n) => runOf(n).length === 2);
    if (head === undefined) throw new Error("no run of two");
    const run = runOf(head);
    const colors = (edits: readonly number[]) => texts(edits).map((o) => o.color);
    const open = colors([]);
    expect(new Set(open).size).toBe(1);
    const answer = solveBoard(footing, board, params.diff).values;
    const right = colors(run.flatMap((c) => [c, answer[c]]));
    // No run's number is as low as 2.
    const wrong = colors(run.flatMap((c) => [c, 1]));
    expect(right.filter((c) => c === COL_ERROR)).toEqual([]);
    expect(new Set(right).size).toBeGreaterThan(1);
    expect(wrong).toContain(COL_ERROR);
  });

  it("leave the keyboard's cursor in sight on a wall", () => {
    // The cursor starts on the first square, a wall, and the keys move it to
    // the next, another.
    const { recording } = renderScenario({
      game,
      id: `6x6de:${desc}`,
      presses: [CURSOR_RIGHT, CURSOR_RIGHT],
    });
    const cursor = recording.ops.filter((o) => "color" in o && o.color === COL_CURSOR);
    expect(cursor.length).toBeGreaterThan(0);
  });
});
