/**
 * Clues that are each a number and an arrow, dealt in the squares one loop
 * leaves out, and those squares marked beside lines drawn square to square, on
 * the `skirting` fixture: the deal, the ID, the input, the live errors, the hint
 * and how it is drawn.
 */

import { describe, expect, it } from "vitest";
import * as skirting from "../../generated/engine/testing/fixtures/skirting/skirting.compiled.ts";
import { CLEAR, ERROR, SHADED } from "../color/palette.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import {
  ARROW_WAYS,
  arrowNumber,
  arrowSees,
  arrowValue,
  arrowWay,
} from "./arrow-clue.ts";
import { type FillBoard, paramSpaceOf } from "./board.ts";
import { listOf } from "./clues.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { solveBoard } from "./solving.ts";
import { squareSlot } from "./squares/state.ts";
import { traceUi } from "./trace/ui.ts";

const TS = 32;
const LINE = 1;
const NONE = 2;
const P = { w: 5, h: 5, diff: 0 };

const game = fillGame("skirting", skirting);
const sp = paramSpaceOf(skirting, P);
const dealt = (seed: string) => game.newDesc(P, randomNew(seed)).desc;
/** A 5 by 5 board, an arrow in its middle that points right at one shaded. */
const ID = "lR1l";
const fresh = () => game.newState(P, ID);

describe("a clue that is a number and an arrow", () => {
  it("holds both in its value", () => {
    for (const way of ARROW_WAYS)
      for (const n of [0, 1, 7]) {
        const v = arrowValue(n, way);
        expect([arrowNumber(v), arrowWay(v)]).toEqual([n, way]);
      }
  });

  it("is written as its arrow's letter and its number, and read back", () => {
    const { arrow } = fresh().dealt as unknown as {
      arrow: { at: number[]; v: number[] };
    };
    expect([[...arrow.at], [...arrow.v]]).toEqual([[12], [arrowValue(1, 4)]]);
    expect(arrowSees(sp, 12, arrow.v[0])).toEqual([13, 14]);
    expect(game.textFormat?.(fresh())).toContain("1>");
  });

  it("is refused off the board, past its line, and with no number or arrow", () => {
    expect(() => game.newState(P, ID)).not.toThrow();
    for (const desc of ["U1x", "L0x", "lR9l", "lR", "l1l", "lX1l"])
      expect(() => game.newState(P, desc), desc).toThrow();
  });
});

describe("clues dealt in a loop's gaps", () => {
  it("are true of the one answer, which the ladder finds", () => {
    for (let i = 0; i < 12; i++) {
      const b = game.newState(P, dealt(`gaps ${i}`));
      const got = solveBoard(skirting, b, 0);
      expect(got.verdict).toBe("solved");
      const lined = (c: number) => sp.cellEdges[c].some((e) => got.values[e] === LINE);
      const list = listOf(b.dealt, "arrow");
      list.at.forEach((c, k) => {
        expect(lined(c)).toBe(false);
        const shaded = arrowSees(sp, c, list.v[k]).filter(
          (x) => !lined(x) && list.byAt[x] < 0,
        );
        expect(shaded).toHaveLength(arrowNumber(list.v[k]));
      });
      // Every other square the loop leaves out is shaded, and none touch.
      const shaded = sp.cells.filter((c) => !lined(c) && list.byAt[c] < 0);
      for (const c of shaded)
        expect(sp.adj4[c].some((x) => shaded.includes(x))).toBe(false);
    }
  });

  it("are few, and few of them 0", () => {
    let shown = 0;
    let zeros = 0;
    for (let i = 0; i < 12; i++) {
      const { v } = listOf(game.newState(P, dealt(`thin ${i}`)).dealt, "arrow");
      shown += v.length;
      zeros += v.filter((x) => arrowNumber(x) === 0).length;
    }
    // 55 and 33 as thinned; 71 and 59 with each change kept that leaves the
    // board finished, whatever it shows (2026-12-25).
    expect(shown).toBeLessThan(64);
    expect(zeros).toBeLessThan(46);
  });
});

const ds = game.newDrawState(fresh(), TS);
const border = (game.computeSize(P, TS).w - 5 * TS) / 2;
/** The pixel `(dx, dy)` tiles from square `c`'s middle. */
const near = (c: number, dx = 0, dy = 0) => ({
  x: border + ((c % 5) + 0.5 + dx) * TS,
  y: border + (Math.floor(c / 5) + 0.5 + dy) * TS,
});
/** The board after `events`, each a button and where. */
const sent = (
  events: readonly (readonly [number, { x: number; y: number }])[],
  start: FillBoard = fresh(),
): FillBoard => {
  const ui = game.newUi(start);
  return events.reduce((b, [button, at]) => {
    const move = game.interpretMove(b, ui, ds, at, button);
    return move === null || move === UI_UPDATE ? b : game.executeMove(b, move);
  }, start);
};
const click = (c: number, right = false, dx = 0): Uint8Array =>
  squareSlot.of(
    sent([
      [right ? RIGHT_BUTTON : LEFT_BUTTON, near(c, dx)],
      [right ? RIGHT_RELEASE : LEFT_RELEASE, near(c, dx)],
    ]),
  );

describe("squares marked beside lines drawn square to square", () => {
  it("goes round a square's marks with a click anywhere in it", () => {
    expect(click(6)[6]).toBe(NONE);
    expect(click(6, false, 0.45)[6]).toBe(NONE);
    expect(click(6, true)[6]).toBe(LINE);
    let b = fresh();
    const marks: number[] = [];
    for (let i = 0; i < 3; i++) {
      b = sent(
        [
          [LEFT_BUTTON, near(6)],
          [LEFT_RELEASE, near(6)],
        ],
        b,
      );
      marks.push(squareSlot.of(b)[6]);
    }
    expect(marks).toEqual([NONE, LINE, 0]);
  });

  it("marks no square with an arrow, and none a line runs to as shaded", () => {
    expect(click(12)?.[12]).toBe(0);
    const lined = applyEdit(skirting, fresh(), { set: [sp.edgeOf(0, 1), LINE] });
    const clicked = sent(
      [
        [LEFT_BUTTON, near(0)],
        [LEFT_RELEASE, near(0)],
      ],
      lined,
    );
    expect(squareSlot.of(clicked)[0]).toBe(LINE);
  });

  it("draws a line by a drag, and marks no square by it", () => {
    const b = sent([
      [LEFT_BUTTON, near(0)],
      [LEFT_DRAG, near(1)],
      [LEFT_DRAG, near(2)],
      [LEFT_RELEASE, near(2)],
    ]);
    expect([sp.edgeOf(0, 1), sp.edgeOf(1, 2)].map((e) => b.values[e])).toEqual([1, 1]);
    expect(squareSlot.of(b).every((v) => v === 0)).toBe(true);
    // A shaded square stops it.
    const stopped = sent(
      [
        [LEFT_BUTTON, near(0)],
        [LEFT_DRAG, near(2)],
        [LEFT_RELEASE, near(2)],
      ],
      applyEdit(skirting, fresh(), { square: [2, NONE] }),
    );
    expect([sp.edgeOf(0, 1), sp.edgeOf(1, 2)].map((e) => stopped.values[e])).toEqual([
      1, 0,
    ]);
  });

  /** The board after a right drag through `cs`. */
  const rightDrag = (cs: readonly number[], start?: FillBoard): FillBoard =>
    sent(
      [
        [RIGHT_BUTTON, near(cs[0])],
        // The midend asks again while squares passed are still to be tried.
        ...cs.slice(1).flatMap((c) => Array(4).fill([RIGHT_DRAG, near(c)])),
        [RIGHT_RELEASE, near(cs[cs.length - 1])],
      ],
      start,
    );
  const marked = (square: readonly number[]) =>
    applyEdit(skirting, fresh(), { square });
  const row = (b: FillBoard) => [...squareSlot.of(b)].slice(5, 10);

  it("does by a right drag what a right click does to the first square, to each like it", () => {
    // A quick drag passes over squares between, and a shaded one is not like it.
    const from = marked([7, NONE]);
    const b = rightDrag([5, 9], from);
    expect(row(b)).toEqual([LINE, LINE, NONE, LINE, LINE]);
    expect(b.values).toEqual(from.values);
    const back = rightDrag([5, 9], marked([5, NONE, 6, LINE, 7, NONE]));
    expect(row(back)).toEqual([0, LINE, 0, 0, 0]);
  });

  it("goes on by a right drag from a line's square or an arrow, which it leaves", () => {
    const lined = applyEdit(skirting, fresh(), { set: [sp.edgeOf(5, 6), LINE] });
    expect(row(rightDrag([5, 8], lined))).toEqual([0, 0, LINE, LINE, 0]);
    const past = squareSlot.of(rightDrag([12, 14]));
    expect([...past].slice(10, 15)).toEqual([0, 0, 0, LINE, LINE]);
  });

  it("crosses an edge by a right click close to it, though the pointer slips over", () => {
    const b = sent([
      [RIGHT_BUTTON, near(6, 0.42)],
      [RIGHT_DRAG, near(6, 0.53)],
      [RIGHT_RELEASE, near(6, 0.53)],
    ]);
    expect(b.values[sp.edgeOf(6, 7)]).toBe(NONE);
    expect(squareSlot.of(b).every((v) => v === 0)).toBe(true);
  });

  it("marks from the keyboard with Space, either way round", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const key = (b: number) => game.interpretMove(board, ui, ds, near(0), b);
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT2)).toEqual({ square: [0, NONE] });
    expect(key(CURSOR_SELECT2 | MOD_SHFT)).toEqual({ square: [0, LINE] });
    // With a line begun, Space abandons it.
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(key(CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(traceUi.of(ui).stroke).toBeNull();
  });

  it("is hinted by gestures that make each step", () => {
    let board = game.newState(P, dealt("hinted"));
    let marks = 0;
    while (game.status(board) !== "solved") {
      const got = game.hint.plan(board);
      if (!got.ok) throw new Error(got.error);
      const [step] = got.steps;
      const ui = game.newUi(board);
      const actions = game.hint.play.gesture?.(board, ui, ds, step.move, step) ?? [];
      const events = actions.flatMap((a): [number, { x: number; y: number }][] => {
        if (a.kind === "click") {
          marks++;
          return a.button === "primary"
            ? [
                [LEFT_BUTTON, a.at],
                [LEFT_RELEASE, a.at],
              ]
            : [
                [RIGHT_BUTTON, a.at],
                [RIGHT_RELEASE, a.at],
              ];
        }
        if (a.kind !== "drag") throw new Error(a.kind);
        return [
          [LEFT_BUTTON, a.from],
          [LEFT_DRAG, a.to],
          [LEFT_RELEASE, a.to],
        ];
      });
      const want = game.executeMove(board, step.move);
      const made = sent(events, board);
      expect([made.values, squareSlot.of(made)]).toEqual([
        want.values,
        squareSlot.of(want),
      ]);
      board = made;
    }
    expect(marks).toBeGreaterThan(0);
  });
});

describe("squares the loop leaves out", () => {
  const solved = (b: FillBoard): FillBoard => {
    const got = game.solve(b, b);
    if (got === undefined || !got.ok) throw new Error("skirting: no solve");
    return game.executeMove(b, got.move);
  };

  it("are shaded by a solve, and need no shading to be solved", () => {
    const b = game.newState(P, dealt("solve"));
    const end = solved(b);
    expect(game.status(end)).toBe("solved");
    const arrows = listOf(b.dealt, "arrow");
    const lined = (c: number) => sp.cellEdges[c].some((e) => end.values[e] === LINE);
    expect([...squareSlot.of(end)]).toEqual(
      sp.cells.map((c) => (lined(c) || arrows.byAt[c] >= 0 ? 0 : NONE)),
    );
    const bare: Edit = { square: sp.cells.flatMap((c) => [c, 0]) };
    expect(game.status(applyEdit(skirting, end, bare))).toBe("solved");
  });

  it("are drawn shaded, in red where two touch, and on the loop clear", () => {
    /** How many shapes of `color` a board with the squares `square` marked
     * draws. */
    const drawn = (square: readonly number[], color: readonly number[]): number => {
      const { recording, palette } = renderScenario({
        game,
        // A board the ladder finishes, squares 6 to 8 with no arrow.
        id: "5x5:R0cD1oU0bL0a",
        moves: [{ square }],
      });
      return recording.ops.filter((o) =>
        ["color", "fill"].some(
          (k) => String(palette[Reflect.get(o, k) as number]) === String(color),
        ),
      ).length;
    };
    const [none, apart, touching] = [[], [6, NONE, 8, NONE], [6, NONE, 7, NONE]];
    expect([none, apart, touching].map((m) => drawn(m, SHADED))).toEqual([0, 2, 0]);
    expect([none, apart, touching].map((m) => drawn(m, ERROR))).toEqual([0, 0, 2]);
    expect([none, [6, LINE]].map((m) => drawn(m, CLEAR))).toEqual([0, 1]);
  });
});
