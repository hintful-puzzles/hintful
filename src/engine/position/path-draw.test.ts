/**
 * A planning game's paths, drawn, on the `departing` fixture: at rest, on
 * their way out over the edge, settled, and brought back by an undo.
 */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_FLASH,
  COL_HINT_OUTLINE,
} from "../color/roles.ts";
import {
  CELL,
  mark,
  phrase,
  type Sentence,
  unshaped,
  whole,
} from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { type Flash, NO_FLASH, WIN_BODY } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { positionParts } from "./game.ts";
import { COL_PATH, LEAVE_TIME } from "./path-draw.ts";
import { pathCells } from "./paths.ts";
import { border } from "./render.ts";

const game = positionParts("departing", departing);
const started = (desc: string, params: string) =>
  game.newState(game.decodeParams(params), desc);
type State = ReturnType<typeof started>;
const send = (a: number): departing.Move => ({ move: "send", a });

/** `1 1 2`, `. . 2`: train 1 points right at train 2, which points down off
 * the board. */
const two = started("rRd2D,00", "3x2");
/** Train 1 goes right, down, and then points left along an empty cell; train
 * 2 goes up the last column, and is clear too. */
const bent = started("rd3L1U3u,000", "4x3");

describe("a path's cells", () => {
  it("are in order from its tail, whichever way it turns", () => {
    const { paths } = departing.play.draw;
    expect([...pathCells(paths, bent.position, 4)]).toEqual([
      [1, [0, 1, 5]],
      [2, [11, 7]],
    ]);
  });
});

describe("a board of paths in the text format", () => {
  it("is the letters of its desc, and dots", () => {
    expect(game.textFormat(bent).replaceAll(" ", "").trim()).toBe("rd..\n.L.U\n...u");
  });
});

// The preferred size, and what a large board gets across a phone.
describe.each([48, 10])("a board of paths at %i pixels a cell", (ts) => {
  interface Shown {
    readonly prev?: State;
    /** How much of the animation has played. */
    readonly part?: number;
    readonly flash?: Flash;
    readonly words?: Sentence;
    readonly cursor?: Point;
  }
  const b = border(ts);
  const half = Math.floor(ts / 2);
  const reach = Math.floor(ts * 0.46);
  /** How far past the middle of its cell a head starts. */
  const neck = Math.ceil(Math.max(2, Math.round(ts / 5)) / 2) + 1;
  /** The pixel `(x, y)`, in cells, is drawn at. */
  const at = (x: number, y: number): [number, number] => [
    b + x * ts + half,
    b + y * ts + half,
  ];
  const fresh = (s: State) => game.newDrawState(s, ts);

  function frame(
    ds: ReturnType<typeof fresh>,
    state: State,
    { prev, part = 0, flash = NO_FLASH, words, cursor }: Shown = {},
  ): DrawOp[] {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev: prev ?? null,
      state,
      dir: 1,
      ui: cursor === undefined ? {} : { cursor: { ...cursor, visible: true } },
      animTime: part * LEAVE_TIME,
      flash,
      ...(words === undefined
        ? {}
        : { hint: { move: send(5), rung: "test", explanation: words.text, words } }),
    });
    return dr.ops;
  }
  /** The ends of each stroke of a path in `ops`. */
  const strokes = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "line")
      .filter((o) => o.color === COL_PATH)
      .map((o) => [
        [o.x1, o.y1],
        [o.x2, o.y2],
      ]);
  /** The tip of each head in `ops`. */
  const tips = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "polygon")
      .filter((o) => o.fill === COL_PATH)
      .map((o) => o.points[0]);
  /** The cells, as `x,y`, where a rect of `color` starts, the border's among
   * them. */
  const cellsOf = (ops: readonly DrawOp[], color: number): string[] => {
    const cell = (px: number): number => Math.floor((px - b) / ts);
    const found = opsOfKind(ops, "rect")
      .filter((o) => o.color === color)
      .map((o) => `${cell(o.x)},${cell(o.y)}`);
    return [...new Set(found)].sort();
  };

  it("draws a head on each path, pointing its way, and draws once", () => {
    const ds = fresh(two);
    const [x1, y1] = at(1, 0);
    const [x2, y2] = at(2, 1);
    expect(tips(frame(ds, two))).toEqual([
      [x1 + reach, y1],
      [x2, y2 + reach],
    ]);
    expect(frame(ds, two)).toEqual([]);
  });

  it("draws a path straight through a cell as one stroke, and a turn as two", () => {
    const long = started("rrR3,00", "3x2");
    const middle = [at(0, 0), at(2, 0)];
    expect(strokes(frame(fresh(long), long))).toContainEqual(middle);
    // The turn is in the second cell.
    const turned = strokes(frame(fresh(bent), bent));
    expect(turned).toContainEqual([at(0, 0), at(1, 0)]);
    expect(turned).toContainEqual([at(1, 0), at(1, 1)]);
  });

  it("draws a head whole where the path turns in its cell", () => {
    // Down, and then left in its last cell.
    const s = started("1d2L1,00", "3x2");
    const ops = frame(fresh(s), s);
    const [x] = at(1, 1);
    const [body] = opsOfKind(ops, "line").filter((o) => o.color === COL_PATH);
    const [head] = opsOfKind(ops, "polygon");
    for (const [px] of head.points) expect(px).toBeLessThan(x - body.thickness / 2);
  });

  it("follows a path that leaves out over the edge, whole, and then is bare", () => {
    const ds = fresh(two);
    frame(ds, two);
    const end = game.executeMove(two, send(5));
    // Two cells long, and 2.5 to go: one cell on, its head is in the border.
    const during = frame(ds, end, { prev: two, part: 0.4 });
    const [x, y] = at(2, 2);
    expect(strokes(during)).toEqual([[at(2, 1), [x, y + neck]]]);
    expect(tips(during)).toEqual([[x, y + reach]]);
    // The border it goes over is painted under it, and train 1 is let be.
    expect(cellsOf(during, COL_BACKGROUND)).toEqual(["2,2"]);

    // At the end, all of it is past the canvas.
    const { h } = game.computeSize({ w: 3, h: 2 }, ts);
    const last = frame(ds, end, { prev: two, part: 1 });
    for (const o of opsOfKind(last, "line").filter((l) => l.color === COL_PATH))
      expect(Math.min(o.y1, o.y2) - o.thickness / 2).toBeGreaterThanOrEqual(h);

    const settled = frame(ds, end);
    expect(settled.some((o) => paintsWith(o, COL_PATH))).toBe(false);
    expect(cellsOf(settled, COL_BACKGROUND)).toEqual(["2,2"]);
    expect(frame(ds, end)).toEqual([]);
  });

  it("takes a bent path round its own turns, behind its head", () => {
    const ds = fresh(bent);
    frame(ds, bent);
    const end = game.executeMove(bent, send(5));
    // Three cells long, and 4.5 to go: 1.5 on, its tail is between the turn
    // and the head's cell, and its head is over the edge.
    const during = frame(ds, end, { prev: bent, part: 1 / 3 });
    const [x, y] = at(-0.5, 1);
    expect(strokes(during)).toEqual([
      [at(1, 0.5), at(1, 1)],
      [at(1, 1), [x - neck, y]],
    ]);
    expect(cellsOf(during, COL_BACKGROUND)).toEqual(["-1,1"]);
  });

  it("brings a path back the same way on an undo, and leaves it at rest", () => {
    const ds = fresh(two);
    const end = game.executeMove(two, send(5));
    frame(ds, end);
    const during = frame(ds, two, { prev: end, part: 0.6 });
    const [outX, outY] = at(2, 2);
    expect(strokes(during)).toEqual([[at(2, 1), [outX, outY + neck]]]);

    const settled = frame(ds, two);
    const [x, y] = at(2, 1);
    expect(tips(settled)).toEqual([[x, y + reach]]);
    expect(cellsOf(settled, COL_BACKGROUND)).toEqual(["2,2"]);
    expect(frame(ds, two)).toEqual([]);
  });

  it("takes every path of a solution out at once", () => {
    const ds = fresh(two);
    frame(ds, two);
    const end = game.executeMove(two, { line: [send(5), send(1)] });
    expect(tips(frame(ds, end, { prev: two, part: 0.4 }))).toHaveLength(2);
    expect(frame(ds, end).some((o) => paintsWith(o, COL_PATH))).toBe(false);
    expect(frame(ds, end)).toEqual([]);
  });

  it("paints nothing as a move that takes no path off plays", () => {
    const ds = fresh(two);
    frame(ds, two);
    const lost = game.executeMove(two, { move: "collide", a: 1 });
    expect(frame(ds, lost, { prev: two, part: 0.5 })).toEqual([]);
  });

  it("lights a path as its line, and bare cells as cells", () => {
    const flash: Flash = { ...NO_FLASH, winning: true, win: () => WIN_BODY };
    const ds = fresh(two);
    frame(ds, two);
    const lit = frame(ds, two, { flash });
    expect(cellsOf(lit, COL_FLASH)).toEqual(["0,1", "1,1"]);
    expect(strokes(lit)).toEqual([]);
    expect(opsOfKind(lit, "polygon").map((o) => o.fill)).toEqual([
      COL_FLASH,
      COL_FLASH,
    ]);
  });

  it("marks a whole path, and any cells with stripes, and takes them off", () => {
    const path = whole(CELL);
    const cells = (...cs: number[]): Point[] =>
      cs.map((c) => ({ x: c % 3, y: Math.floor(c / 3) }));
    const words = unshaped(
      phrase`${mark.as("ring", path, cells(0, 1), "the ringed train")}, ${mark.as("outline", path, cells(2, 5), "the outlined train")} and ${mark.as("stripes", path, cells(3, 4), "the striped line")}.`,
      "callout",
    );
    const ds = fresh(two);
    frame(ds, two);
    const marked = frame(ds, two, { words });
    expect(opsOfKind(marked, "ring")).toHaveLength(1);
    // Two cells in a column have six sides, none between them.
    expect(marked.filter((o) => paintsWith(o, COL_HINT_OUTLINE))).toHaveLength(6);
    expect(opsOfKind(marked, "hatch")).toHaveLength(2);

    const after = frame(ds, two);
    expect(opsOfKind(after, "ring")).toEqual([]);
    expect(opsOfKind(after, "hatch")).toEqual([]);
    expect(after.some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(false);
    expect(tips(after)).toHaveLength(2);
  });

  it("draws the cursor, and takes it off", () => {
    const ds = fresh(two);
    frame(ds, two);
    const shown = frame(ds, two, { cursor: { x: 1, y: 0 } });
    expect(shown.some((o) => paintsWith(o, COL_CURSOR))).toBe(true);
    const after = frame(ds, two);
    expect(after.some((o) => paintsWith(o, COL_CURSOR))).toBe(false);
    const [x, y] = at(1, 0);
    expect(tips(after)).toEqual([[x + reach, y]]);
  });
});
