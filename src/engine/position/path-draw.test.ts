/**
 * A planning game's paths, drawn, on the `departing` fixture: at rest, on
 * their way out over the edge, settled, and brought back by an undo; and the
 * marks that one waits on another.
 */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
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
import { beginDrag, LEFT_BUTTON as PRESS } from "../input/pointer.ts";
import { type Flash, NO_FLASH, WIN_BODY } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { COL_HELD, COL_PATH, COL_THREAD, COL_WAIT } from "./path-art.ts";
import { LEAVE_TIME, redrawPaths } from "./path-draw.ts";
import { pathCells } from "./paths.ts";
import { border } from "./render.ts";
import { WAITS } from "./wait-input.ts";
import { WAIT, type Wait } from "./waits.ts";

const game = positionParts("departing", departing);
const started = (desc: string, params: string) =>
  game.newState(game.decodeParams(params), desc);
type State = ReturnType<typeof started>;
const send = (a: number): departing.Move => ({ move: "send", a });

/** `1 1 2`, `. . 2`: train 1 points right at train 2, which points down off
 * the board. */
const two = started("rRd2D", "3x2");
/** Train 1 goes right, down, and then points left along an empty cell; train
 * 2 goes up the last column, and is clear too. */
const bent = started("rd3L1U3u", "4x3");

/** A `Ui` with `held` of the marks being made in it. */
const waiting = (held: Partial<Parameters<typeof WAITS.put>[1]>): PositionUi =>
  WAITS.start({}, { picked: null, pressed: null, ...held });

/** A press held on path `path`, which the pointer has been off or not. */
function pressedOn(path: number, dragged: boolean) {
  const drag = beginDrag({ path, aim: null as number | null }, { x: 0, y: 0 }, PRESS);
  drag.dragged = dragged;
  return drag;
}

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
    expect(game.textFormat(bent)?.replaceAll(" ", "").trim()).toBe("rd..\n.L.U\n...u");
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
    readonly ui?: PositionUi;
    readonly mistakes?: readonly Wait[];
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
    { prev, part = 0, flash = NO_FLASH, words, cursor, ui = {}, mistakes }: Shown = {},
  ): DrawOp[] {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev: prev ?? null,
      state,
      dir: 1,
      ui: cursor === undefined ? ui : { ...ui, cursor: { ...cursor, visible: true } },
      animTime: part * LEAVE_TIME,
      flash,
      ...(mistakes === undefined ? {} : { mistakes }),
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
    const long = started("rrR3", "3x2");
    const middle = [at(0, 0), at(2, 0)];
    expect(strokes(frame(fresh(long), long))).toContainEqual(middle);
    // The turn is in the second cell.
    const turned = strokes(frame(fresh(bent), bent));
    expect(turned).toContainEqual([at(0, 0), at(1, 0)]);
    expect(turned).toContainEqual([at(1, 0), at(1, 1)]);
  });

  it("draws a head whole where the path turns in its cell", () => {
    // Down, and then left in its last cell.
    const s = started("1d2L1", "3x2");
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
    const { h } = game.computeSize({ w: 3, h: 2, diff: 0 }, ts);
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

  it("takes the paths of a line out one after another", () => {
    const ds = fresh(two);
    frame(ds, two);
    const end = game.executeMove(two, { line: [send(5), send(1)] });
    // Each takes one path's time: train 2 goes down first, then train 1 right.
    const tipsAt = (part: number) => {
      const fromStart = fresh(two);
      frame(fromStart, two);
      return tips(frame(fromStart, end, { prev: two, part })).map((p) => p.join());
    };
    const moved = (from: number, to: number) => {
      const before = tipsAt(from);
      const after = tipsAt(to).filter((t) => !before.includes(t));
      expect(after).toHaveLength(1);
      const [was] = before.filter((t) => !tipsAt(to).includes(t));
      return [was, after[0]].map((t) => t.split(",").map(Number));
    };
    const [down, downTo] = moved(0.3, 0.5);
    expect(downTo[0]).toBe(down[0]);
    expect(downTo[1]).toBeGreaterThan(down[1]);
    const [right, rightTo] = moved(1.3, 1.5);
    expect(rightTo[1]).toBe(right[1]);
    expect(rightTo[0]).toBeGreaterThan(right[0]);
    frame(ds, end, { prev: two, part: 1.5 });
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

  describe("stitched into cloth", () => {
    const { paths } = departing.play.draw;
    const stitch = (ds: ReturnType<typeof fresh>, state: State, prev?: State) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      redrawPaths({ paths, stitched: true, lost: "crash" }, dr, ds, {
        prev: prev ?? null,
        state,
        dir: 1,
        ui: {},
        animTime: prev === undefined ? 0 : LEAVE_TIME / 2,
        flash: NO_FLASH,
      });
      return dr.ops;
    };

    it("draws each thread in a color of its own, with stitches and a needle", () => {
      const ops = stitch(fresh(two), two);
      const colors = new Set(opsOfKind(ops, "line").map((o) => o.color));
      expect(colors).toEqual(new Set([COL_THREAD + 1, COL_THREAD + 2]));
      expect(opsOfKind(ops, "polygon").map((o) => o.fill)).toEqual([
        COL_PATH,
        COL_PATH,
      ]);
      // Each half of a stitch is thicker than the line under the cloth.
      const widths = new Set(opsOfKind(ops, "line").map((o) => o.thickness));
      expect(widths.size).toBe(2);
    });

    it("draws a thread on its way out whole, in its own color", () => {
      const ds = fresh(two);
      stitch(ds, two);
      const during = stitch(ds, game.executeMove(two, send(5)), two);
      const own = opsOfKind(during, "line").filter((o) => o.color === COL_THREAD + 2);
      expect(own).toHaveLength(1);
    });

    it("draws the path that lost the board as an error, crossed, until an undo", () => {
      const ds = fresh(two);
      stitch(ds, two);
      const lost = stitch(ds, game.executeMove(two, { move: "collide", a: 1 }));
      const [x, y] = at(1, 0);
      const diagonal = opsOfKind(lost, "line").filter(
        (o) => o.color === COL_ERROR && o.x1 !== o.x2 && o.y1 !== o.y2,
      );
      expect(diagonal.map((o) => [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2])).toEqual([
        [x, y],
        [x, y],
      ]);
      // Its tail's cell too, and not train 2's.
      expect(lost.some((o) => paintsWith(o, COL_THREAD + 1))).toBe(false);
      expect(
        opsOfKind(lost, "line").some(
          (o) => o.color === COL_ERROR && o.x1 < at(0, 0)[0] + half,
        ),
      ).toBe(true);
      expect(stitch(ds, two).some((o) => paintsWith(o, COL_ERROR))).toBe(false);
    });
  });

  describe("with marks that one path waits on another", () => {
    /** `1 1 . 2 2`, an empty row, and `. . . 3 3`: 1 waits on 2. */
    const three = started("rR1rR8rR", "5x3");
    const onTwo: Wait = { wait: 1, on: 2 };
    /** Not so: 3 is not on the way out of 1. */
    const onThree: Wait = { wait: 1, on: 3 };
    const marked = [onTwo, onThree].reduce(game.executeMove, three);

    /** Where the knots in `ops` are. */
    const knots = (ops: readonly DrawOp[]) =>
      opsOfKind(ops, "circle")
        .filter((o) => o.fill === COL_WAIT)
        .map((o) => [o.cx, o.cy]);
    /** The cells the arrows of `color` are drawn in, one op in each. */
    const arrows = (ops: readonly DrawOp[], color: number) =>
      opsOfKind(ops, "line").filter((o) => o.color === color);
    /** Each different line among `arrows`, as its ends. */
    const ends = (ops: readonly DrawOp[], color: number) => [
      ...new Set(arrows(ops, color).map((o) => [o.x1, o.y1, o.x2, o.y2].join())),
    ];

    it("draws one knot on each path that waits, and an arrow for each mark", () => {
      const ds = fresh(three);
      frame(ds, three);
      const shown = frame(ds, marked);
      expect(knots(shown)).toEqual([at(1, 0)]);
      expect(shown.some((o) => paintsWith(o, COL_ERROR))).toBe(false);
      expect(ends(shown, COL_WAIT)).toHaveLength(marked.waits.length);
      expect(frame(ds, marked)).toEqual([]);

      // With its last mark taken off, the head is drawn again without it.
      const after = frame(ds, three);
      expect(knots(after)).toEqual([]);
      expect(tips(after)).not.toHaveLength(0);
      expect(after.some((o) => paintsWith(o, COL_WAIT))).toBe(false);
    });

    it.each<[string, Shown]>([
      ["the waiting path at the cursor", { cursor: { x: 0, y: 0 } }],
      ["an empty cell at the cursor", { cursor: { x: 2, y: 0 } }],
      ["the waiting path picked", { ui: waiting({ picked: 1 }) }],
      ["a path waited on pressed", { ui: waiting({ pressed: pressedOn(3, false) }) }],
    ])("draws every mark's arrow with %s", (_, shown) => {
      const ds = fresh(marked);
      expect(ends(frame(ds, marked, shown), COL_WAIT)).toHaveLength(
        marked.waits.length,
      );
    });

    it("draws a line whole over each cell it crosses, and over no other", () => {
      const ds = fresh(marked);
      frame(ds, marked);
      const shown = frame(ds, marked, { mistakes: [onTwo] });
      // From the head of 1 to the nearest cell of 2.
      expect(arrows(shown, COL_ERROR)).toHaveLength(3);
      const [line] = arrows(shown, COL_ERROR);
      const [x1, y1] = at(1, 0);
      const [x2] = at(3, 0);
      expect([line.y1, line.y2]).toEqual([y1, y1]);
      expect(line.x1).toBeGreaterThan(x1);
      expect(line.x2).toBeLessThan(x2);
    });

    it("draws a line to the nearest cell of a path, which may be its last", () => {
      // From the head of 2, in the last column, back to the head of 1.
      const back: Wait = { wait: 2, on: 1 };
      const shown = frame(fresh(three), three, { mistakes: [back] });
      const [x1] = at(1, 0);
      expect(arrows(shown, COL_ERROR).length).toBeGreaterThan(0);
      for (const line of arrows(shown, COL_ERROR)) expect(line.x2).toBeGreaterThan(x1);
    });

    it("draws a mark's line alike whether or not it is so", () => {
      // Only the way the head of 1 points differs: pointing down, 1 does not
      // wait on 2.
      const bentTo = (way: string) =>
        game.executeMove(started(`r${way}1rR8rR`, "5x3"), onTwo);
      const lineOf = (s: State) =>
        ends(frame(fresh(s), s, { ui: waiting({ picked: 1 }) }), COL_WAIT);
      expect(lineOf(bentTo("D"))).toEqual(lineOf(bentTo("R")));
    });

    it("draws a mistake's line in the error's color, whatever path is near", () => {
      const ds = fresh(marked);
      frame(ds, marked, { ui: waiting({ picked: 1 }) });
      const shown = frame(ds, marked, {
        ui: waiting({ picked: 1 }),
        mistakes: [onThree],
      });
      expect(ends(shown, COL_ERROR)).toHaveLength(1);
      const after = frame(ds, marked, { ui: waiting({ picked: 1 }) });
      expect(after.some((o) => paintsWith(o, COL_ERROR))).toBe(false);
      expect(ends(after, COL_WAIT)).not.toHaveLength(0);
    });

    it("draws the line of a hint's mark, made or not, in the hint's color", () => {
      const words = unshaped(
        phrase`${mark.as("outline", WAIT, [onTwo], "the arrow")}.`,
        "callout",
      );
      const ds = fresh(three);
      frame(ds, three);
      const shown = frame(ds, three, { words });
      expect(ends(shown, COL_HINT_OUTLINE)).toHaveLength(1);
      expect(knots(shown)).toEqual([]);
      const after = frame(ds, three);
      expect(after.some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(false);
    });

    it.each<[string, PositionUi, boolean]>([
      ["picked", waiting({ picked: 1 }), true],
      ["dragged from", waiting({ pressed: pressedOn(1, true) }), true],
      ["only pressed", waiting({ pressed: pressedOn(1, false) }), false],
    ])("shows whether a path is held: %s", (_, ui, held) => {
      const ds = fresh(three);
      frame(ds, three);
      const lit = frame(ds, three, { ui });
      // The needle's, on the second cell: a press only draws the way out
      // beyond it.
      const needle = opsOfKind(lit, "polygon").filter(
        (o) => Math.max(...o.points.map(([x]) => x)) < border(ts) + 2 * ts,
      );
      expect(needle.some((o) => o.fill === COL_HELD)).toBe(held);
      expect(frame(ds, three).some((o) => paintsWith(o, COL_HELD))).toBe(false);
    });

    it("draws the way out of a path only pressed, from its needle to the edge", () => {
      const ds = fresh(three);
      frame(ds, three);
      const lit = frame(ds, three, { ui: waiting({ pressed: pressedOn(1, false) }) });
      const b = border(ts);
      const middle = (x: number) => b + x * ts + ts / 2;
      // Path 1's needle is on the second cell of the top row, and points right.
      const ray = arrows(lit, COL_HELD);
      expect(ray.length).toBeGreaterThan(0);
      for (const o of ray) {
        expect([o.y1, o.y2]).toEqual([middle(0), middle(0)]);
        expect(o.x1).toBeGreaterThan(middle(1));
        expect(o.x2).toBeGreaterThan(middle(3));
      }
      const tips = opsOfKind(lit, "polygon").filter((o) => o.fill === COL_HELD);
      for (const tip of tips)
        expect(Math.max(...tip.points.map(([x]) => x))).toBeGreaterThan(middle(4));
      // It goes with the press.
      expect(frame(ds, three).some((o) => paintsWith(o, COL_HELD))).toBe(false);
    });

    it("draws the mark a drag would make, in the held color, while it is over the other path", () => {
      const drag = pressedOn(1, true);
      const ds = fresh(three);
      frame(ds, three, { ui: waiting({ pressed: drag }) });
      drag.of.aim = 2;
      const aimed = frame(ds, three, { ui: waiting({ pressed: drag }) });
      // Past the held path's head, toward 2: only the mark's arrow is there.
      const reaches = (ops: readonly DrawOp[]) =>
        arrows(ops, COL_HELD).some((o) => Math.max(o.x1, o.x2) > at(2, 0)[0]);
      expect(reaches(aimed)).toBe(true);
      drag.of.aim = null;
      expect(reaches(frame(ds, three, { ui: waiting({ pressed: drag }) }))).toBe(false);
    });

    it("draws no knot and no line of a path that is coming back", () => {
      const s = game.executeMove(three, onThree);
      const gone = game.executeMove(s, { move: "send", a: 14 });
      const during = frame(fresh(gone), s, {
        prev: gone,
        part: 0.5,
        ui: waiting({ picked: 1 }),
      });
      expect(arrows(during, COL_WAIT)).toEqual([]);
    });
  });
});
