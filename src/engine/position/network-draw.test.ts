/**
 * A board of wires, drawn, on the `wiring` fixture, whose first row and column
 * never slide: its light, its barriers, a line on its way round the edge, and
 * the hint's ring, which rides with its piece.
 */

import { describe, expect, it } from "vitest";
import * as wiring from "../../generated/engine/testing/fixtures/wiring/wiring.compiled.ts";
import { COL_FLASH } from "../color/roles.ts";
import { mark, unshaped } from "../contract/hint-words.ts";
import { randomNew } from "../random/index.ts";
import { type Flash, NO_FLASH, WIN_BODY } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { BoxRaster } from "../testing/repaint-differential.ts";
import { positionGame } from "./game.ts";
import { SLIDE_TIME } from "./line-draw.ts";
import type { LineSlide } from "./line-slide.ts";
import { COL_BARRIER, COL_END, COL_LIT, COL_WIRE, wiredKind } from "./network-draw.ts";

const game = positionGame("wiring", wiring);
const TS = 48;
const state = (params: string, desc: string) =>
  game.newState(game.decodeParams(params), desc);
type State = ReturnType<typeof state>;

/** A board drawn frame after frame on one draw state. */
function board(first: State) {
  const ds = game.newDrawState(first, TS);
  return (
    s: State,
    over: {
      prev?: State;
      dir?: number;
      part?: number;
      flash?: Flash;
      hint?: { move: LineSlide; ring: number };
    } = {},
  ): DrawOp[] => {
    const { prev = null, dir = 1, part = 0, flash = NO_FLASH, hint } = over;
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const words = unshaped(
      mark.as("ring", wiredKind(wiring.play.draw), [hint?.ring ?? 0], "This piece"),
      "callout",
    );
    game.redraw(dr, ds, {
      prev,
      state: s,
      dir,
      ui: game.newUi(s),
      animTime: part * SLIDE_TIME,
      flash,
      ...(hint === undefined
        ? {}
        : {
            hint: { move: hint.move, rung: "home", explanation: words.text, words },
          }),
    });
    return dr.ops;
  };
}

/** The squares whose faces a color is painted on, each once, by column and
 * row: not the lines between them, where a wall may cover it. */
const squares = (ops: readonly DrawOp[], color: number): string[] => [
  ...new Set(
    opsOfKind(ops, "rect")
      .filter((r) => r.color === color && r.w > 1 && r.h > 1)
      .map(({ x, y, w, h }) =>
        [x + w / 2, y + h / 2].map((v) => Math.floor(v / TS) - 1).join(),
      ),
  ),
];
const rings = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "ring").map(({ x, y }) => [x - TS - 3, y - TS - 3]);

// Wires by their bits: 1 right, 2 up, 4 left, 8 down.
const chain = state("3x2", "154" + "154");

describe("a board of wires at rest", () => {
  it("lights the squares joined to the source, and no others", () => {
    const ops = board(chain)(chain);
    expect(squares(ops, COL_LIT).sort()).toEqual(["0,0", "1,0", "2,0"]);
    // The source's box is ink, the lit end's is lit, and the rest are not.
    expect(squares(ops, COL_END).sort()).toEqual(["0,1", "2,1"]);
  });

  it("says how many are lit", () => {
    expect(game.statusbarText?.(chain, game.newUi(chain))).toBe("Moves: 0   Lit: 3/6");
  });

  it("has no light past a barrier", () => {
    const walled = state("3x2", "1v54" + "154");
    expect(squares(board(walled)(walled), COL_LIT)).toEqual(["0,0"]);
  });

  it("joins the light across the line where both have an arm, and is inked where one has", () => {
    const line = (s: State) =>
      opsOfKind(board(s)(s), "rect")
        .filter(({ x, w }) => x === 2 * TS && w === 1)
        .filter(({ y, color }) => y < 2 * TS && color !== COL_BARRIER)
        .map(({ color }) => color);
    // Painted by both squares beside the line, alike.
    expect(line(chain)).toEqual([COL_LIT, COL_LIT]);
    expect(line(state("3x2", "114" + "154"))).toEqual([COL_WIRE, COL_WIRE]);
    expect(line(state("3x2", "254" + "154"))).toEqual([COL_WIRE, COL_WIRE]);
  });

  it("has its walls on both of their squares, and round its edge but where it wraps", () => {
    const walls = (s: State) =>
      new Set(
        opsOfKind(board(s)(s), "rect")
          .filter(({ color }) => color === COL_BARRIER)
          .map(({ x, y, w }) => `${x},${y},${w}`),
      );
    const round = state("3x2r", "1v54" + "154");
    expect([...walls(round)]).toEqual([`${2 * TS - 1},${TS - 1},3`]);
    expect(walls(state("3x2", "1v54" + "154")).size).toBe(1 + 2 * 3 + 2 * 2);
  });

  it("is painted again only where it changes", () => {
    const draw = board(chain);
    draw(chain);
    expect(draw(chain)).toEqual([]);
    const ringed = draw(chain, { hint: { move: { slide: 1, by: 1 }, ring: 4 } });
    expect(rings(ringed)).toEqual([[TS, TS]]);
    expect(rings(draw(chain))).toEqual([]);
    expect(draw(chain)).toEqual([]);
  });
});

describe("a line of wires that slides", () => {
  // The third column joins the first row to the second, whose line slides,
  // and that to the third.
  const start = state("3x3", "15c" + "14a" + "156");
  const move = { slide: 1, by: 1 };
  const end = game.executeMove(start, move);

  it("lets no power across on its way, and lights what it joins when it is there", () => {
    const draw = board(end);
    const past = ["0,2", "1,2", "2,2"];
    const lit = (ops: readonly DrawOp[]) =>
      squares(ops, COL_LIT).filter((at) => past.includes(at));
    expect(lit(draw(end))).toEqual([]);
    const during = draw(start, { prev: end, dir: -1, part: 0.5 });
    expect(lit(during)).toEqual([]);
    expect(opsOfKind(during, "clip")).toEqual([
      expect.objectContaining({ x: TS, y: 2 * TS, w: 3 * TS + 1, h: TS + 1 }),
    ]);
    expect(lit(draw(start)).sort()).toEqual(past);
    expect(draw(start)).toEqual([]);
  });

  it("is inked on its side only by its own arms", () => {
    // Only the piece with an arm up, which is over the line's end and so at
    // both. The square over the third has an arm down to it.
    const ops = board(end)(end, { prev: start, part: 0.5 });
    const moving = ops.slice(ops.findIndex((op) => op.op === "clip"));
    const top = opsOfKind(moving, "rect")
      .filter(({ y, h, color }) => y === 2 * TS && h === 1 && color === COL_WIRE)
      .map(({ x, w }) => x + (w - 1) / 2);
    expect(top.sort((a, b) => a - b)).toEqual([TS, 4 * TS]);
  });

  it("leaves what a new board has, by each slide, its undo and a new ring", () => {
    const p = game.decodeParams("4x4b0.5");
    let compared = 0;
    for (const seed of ["a", "b", "c"]) {
      const from = game.newState(p, game.newDesc(p, randomNew(seed)).desc);
      const { w, h } = game.computeSize(p, TS);
      const draw = board(from);
      const warm = new BoxRaster(w, h);
      const settles = (s: State, hint?: { move: LineSlide; ring: number }) => {
        warm.apply(draw(s, hint === undefined ? {} : { hint }));
        const cold = new BoxRaster(w, h);
        cold.apply(board(s)(s, hint === undefined ? {} : { hint }));
        expect(warm.px.every((v, at) => v === cold.px[at])).toBe(true);
        compared++;
      };
      settles(from);
      let s = from;
      for (const slide of [1, 2, 3, 5, 6, 7])
        for (const by of [1, -1]) {
          const next = game.executeMove(s, { slide, by });
          const hint = { move: { slide, by }, ring: 5 };
          for (const part of [0.2, 0.7])
            warm.apply(draw(next, { prev: s, part, hint }));
          settles(next);
          warm.apply(draw(s, { prev: next, dir: -1, part: 0.4 }));
          settles(s);
          settles(next, hint);
          s = next;
        }
    }
    expect(compared).toBe(3 * (1 + 12 * 3));
  });

  it("takes the ring with the piece it names, where the step is this slide", () => {
    const hint = { move, ring: 3 };
    const draw = board(start);
    expect(rings(draw(start, { hint }))).toEqual([[0, TS]]);
    expect(rings(draw(end, { prev: start, part: 0.5, hint }))).toEqual([[TS / 2, TS]]);
    const other = { move: { slide: 1, by: -1 }, ring: 3 };
    const shown = rings(board(start)(end, { prev: start, part: 0.5, hint: other }));
    // The piece that went to the cell it names: the one round the edge is
    // at both ends.
    expect(shown.sort()).toEqual([
      [-TS / 2, TS],
      [2.5 * TS, TS],
    ]);
  });
});

describe("the win flash on a board of wires", () => {
  it("is asked of each square by its distance along the wires", () => {
    const asked: number[] = [];
    const flash: Flash = {
      time: 0,
      winning: true,
      win: (at) => {
        asked.push(at);
        return at === 2 ? WIN_BODY : 0;
      },
    };
    const ops = board(chain)(chain, { flash });
    expect(asked).toEqual([0, 1, 2]);
    expect(squares(ops, COL_FLASH)).toEqual(["2,0"]);
  });
});

describe("a hint on a board of wires", () => {
  it("rings the piece its slide moves, and fills the arrow that slides it", () => {
    const p = game.decodeParams("4x3");
    const s = game.newState(p, game.newDesc(p, randomNew("hint")).desc);
    const plan = game.hint.plan(s);
    if (!plan.ok) throw new Error(plan.error);
    const [step] = plan.steps;
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(s, TS), {
      prev: null,
      state: s,
      dir: 1,
      ui: game.newUi(s),
      animTime: 0,
      flash: NO_FLASH,
      hint: step,
    });
    const [[x, y], ...more] = rings(dr.ops);
    expect(more).toEqual([]);
    const { slide } = step.move as LineSlide;
    expect([y / TS, p.h + x / TS]).toContain(slide);
    expect(opsOfKind(dr.ops, "polygon").filter((o) => o.hintControl)).toHaveLength(1);
  });
});
