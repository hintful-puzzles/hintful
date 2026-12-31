/**
 * A planning game's pieces, drawn: on the `hauling` fixture where its own
 * input holds one, and on a board made here for what the fixture has none of,
 * a gate and a goal. The palette is `puzzle/main/dark-palette.test.ts`'s, in both
 * schemes.
 */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import * as railing from "../../generated/engine/testing/fixtures/railing/railing.compiled.ts";
import { COL_FLASH, COL_FLASH_LEAD, COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  CELL,
  mark,
  phrase,
  type Sentence,
  unshaped,
  whole,
} from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_RIGHT,
  CURSOR_SELECT,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
} from "../input/pointer.ts";
import { type Flash, NO_FLASH, sweepStep, WIN_NONE } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { winFlashRun } from "../testing/win-flash.ts";
import type { PositionState } from "./board.ts";
import type { DrawnGame } from "./drawings/drawing.ts";
import { drawingBy } from "./drawings/registry.ts";
import { positionParts } from "./game.ts";
import { HOLD } from "./hold.ts";
import type { PositionUi } from "./input.ts";
import {
  COL_BLOCK,
  COL_GRABBED,
  COL_MAIN,
  COL_MAIN_GRABBED,
  COL_PIECES_CURSOR,
  COL_TARGET,
  COL_WALL,
} from "./pieces.ts";
import { border, type PositionDrawState } from "./render.ts";

type Layers = Record<string, Int32Array>;
type State = PositionState<Layers, unknown>;

/** The preferred size, and what a board of 31 cells gets across a phone 320
 * pixels wide. */
const SIZES = [48, 10];

const draw = {
  pieces: {
    layer: "block",
    main: 1,
    wall: "ground",
    gate: "field",
    goal: "goal",
  },
} as const;
/** The pieces drawn in a game that has nothing else a drawing reads. */
const lookOf = (own: Pick<DrawnGame, "axisOf"> = { axisOf: null }) =>
  drawingBy(draw, {
    inset: border,
    sliding: null,
    blocks: null,
    picking: null,
    puts: null,
    network: null,
    waveSource: null,
    noun: null,
    lost: () => false,
    rulesOn: () => {
      throw new Error("pieces ask no rules");
    },
    spaceOf: () => {
      throw new Error("pieces ask no space");
    },
    viewsOf: null,
    turnedOf: () => null,
    tiled: null,
    ...own,
  });
const look = lookOf();

const W = 5;
/** The main piece is two cells, piece 2 an L round a corner and piece 3 one
 * cell. The gate is the last column's two cells under its top one, and the
 * main piece's first cell is to reach the fourth cell of the second row, so
 * the gate's first cell is in the goal. */
// biome-ignore format: a row a line
const position: State["position"] = {
    block: Int32Array.of(
      2, 0, 3, 0, 0,
      2, 2, 0, 0, 0,
      1, 1, 0, 0, 0,
    ),
    ground: Int32Array.of(
      0, 0, 0, 1, 1,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ),
    field: Int32Array.of(
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 1,
      0, 0, 0, 0, 1,
    ),
    goal: Int32Array.of(
      0, 0, 0, 0, 0,
      0, 0, 0, 1, 0,
      0, 0, 0, 0, 0,
    ),
};

const made: State = {
  board: { w: W, h: 3, dealt: {}, variations: [], shuffled: null },
  position,
  count: 0,
  carried: null,
  slid: null,
  block: null,
  waits: [],
  via: [],
  start: position,
};

interface Shown {
  ui?: PositionUi;
  flash?: Flash;
  words?: Sentence | null;
}

/** What a frame of `state` paints on `ds`. */
function frame(
  ds: PositionDrawState,
  state: State,
  { ui = {}, flash = NO_FLASH, words = null }: Shown = {},
): DrawOp[] {
  const dr = new RecordingDrawing(look.colors(DEFAULT_BACKGROUND));
  look.redraw(dr, ds, {
    prev: null,
    state,
    dir: 1,
    ui,
    animTime: 0,
    flash,
    ...(words === null
      ? {}
      : {
          hint: {
            move: { hold: 0, to: 1 },
            rung: "test",
            explanation: words.text,
            words,
          },
        }),
  });
  return dr.ops;
}

/** The cells, as `x,y`, where an op of `color` starts. */
function cellsOf(ops: readonly DrawOp[], color: number, ts: number): string[] {
  const at = (px: number): number => Math.floor((px - border(ts)) / ts);
  const cells = ops.flatMap((o) =>
    o.op === "rect" && o.color === color ? [`${at(o.x)},${at(o.y)}`] : [],
  );
  return [...new Set(cells)].sort();
}

const point = (c: number): Point => ({ x: c % W, y: Math.floor(c / W) });
const BLOCK = whole(CELL);

describe.each(SIZES)("a board of pieces at %i pixels a cell", (ts) => {
  const fresh = () => look.newDrawState(made.board, ts);

  it("draws each piece and the wall in its own material, and once", () => {
    const ds = fresh();
    const ops = frame(ds, made);
    expect(cellsOf(ops, COL_MAIN, ts)).toEqual(["0,2", "1,2"]);
    expect(cellsOf(ops, COL_BLOCK, ts)).toEqual(["0,0", "0,1", "1,1", "2,0"]);
    expect(frame(ds, made)).toEqual([]);
  });

  it("draws two pieces that touch as two blocks, and one piece as one", () => {
    /** The board with a piece on the third cell of the last row, and `next`
     * on the cell beside it. */
    const beside = (next: number): State => ({
      ...made,
      position: {
        ...made.position,
        block: made.position["block"].map((v, c) =>
          c === 12 ? 4 : c === 13 ? next : v,
        ),
      },
    });
    /** The cells painted when a piece `next` comes to stand there. */
    const painted = (next: number): string[] => {
      const ds = fresh();
      frame(ds, beside(0));
      return cellsOf(frame(ds, beside(next)), COL_BLOCK, ts);
    };
    // Another piece leaves the first one's edges as they were.
    expect(painted(5)).toEqual(["3,2"]);
    expect(painted(4)).toEqual(["2,2", "3,2"]);
  });

  it("tints where the main piece would stand, under the gate's dashes", () => {
    const ops = frame(fresh(), made);
    expect(cellsOf(ops, COL_TARGET, ts)).toEqual(["3,1", "4,1"]);
    // The wall's two cells, and the gate's two.
    expect(cellsOf(ops, COL_WALL, ts)).toEqual(["3,0", "4,0", "4,1", "4,2"]);
  });

  it("dashes the gate round its edge, and not between its cells", () => {
    const dashes = opsOfKind(frame(fresh(), made), "rect").filter(
      (o) => o.color === COL_WALL && o.w < ts && o.h < ts,
    );
    // Four a side, on the six sides round its two cells.
    expect(dashes).toHaveLength(4 * 6);
  });

  it("draws a held piece lit up where it would land, and puts it back", () => {
    const ds = fresh();
    frame(ds, made);
    const there = made.position["block"].map((v, c) =>
      c === 11 || c === 12 ? 1 : v === 1 ? 0 : v,
    );
    const ui = HOLD.start(
      {},
      {
        held: {
          from: 10,
          at: 11,
          grip: { x: 0, y: 0 },
          reach: new Map([
            [10, made.position],
            [11, { ...made.position, block: there }],
          ]),
        },
      },
    );
    const ops = frame(ds, made, { ui });
    expect(cellsOf(ops, COL_MAIN_GRABBED, ts)).toEqual(["1,2", "2,2"]);
    expect(cellsOf(ops, COL_MAIN, ts)).toEqual([]);
    // The tint does not move with the piece, so its cells are not painted.
    expect(cellsOf(ops, COL_TARGET, ts)).toEqual([]);
    expect(frame(ds, made, { ui })).toEqual([]);

    const back = frame(ds, made, { ui: HOLD.start({}, { held: null }) });
    expect(cellsOf(back, COL_MAIN, ts)).toEqual(["0,2", "1,2"]);
    expect(cellsOf(back, COL_MAIN_GRABBED, ts)).toEqual([]);
  });

  it("marks a whole piece: one ring if straight, one outline round it", () => {
    const words = unshaped(
      phrase`${mark.as("ring", BLOCK, [10, 11].map(point), "the ringed block")} and ${mark.as("outline", BLOCK, [0, 5, 6].map(point), "the outlined block")}, ${mark.as("stripes", BLOCK, [11, 12].map(point), "the striped space")}.`,
      "callout",
    );
    const ds = fresh();
    frame(ds, made);
    const ops = frame(ds, made, { words });
    const [ring, ...more] = opsOfKind(ops, "ring");
    expect(more).toEqual([]);
    // Along the main piece's two cells, and no further.
    expect(ring.w).toBeGreaterThan(ts);
    expect(ring.x).toBeGreaterThanOrEqual(border(ts));
    expect(ring.x + ring.w).toBeLessThanOrEqual(border(ts) + 2 * ts);
    // An L of three cells has eight sides a cell long, none inside it.
    expect(ops.filter((o) => paintsWith(o, COL_HINT_OUTLINE))).toHaveLength(8);
    expect(opsOfKind(ops, "hatch")).toHaveLength(2);

    // Taken away, every marked cell is painted without its mark.
    const after = frame(ds, made);
    expect(opsOfKind(after, "ring")).toEqual([]);
    expect(after.some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(false);
    expect(cellsOf(after, COL_MAIN, ts)).toEqual(["0,2", "1,2"]);
    expect(cellsOf(after, COL_BLOCK, ts)).toEqual(["0,0", "0,1", "1,1"]);
  });

  it("rings each cell of a bent piece, which one ring would enclose more than", () => {
    const words = unshaped(
      phrase`${mark.as("ring", BLOCK, [0, 5, 6].map(point), "the ringed block")}.`,
      "callout",
    );
    expect(opsOfKind(frame(fresh(), made, { words }), "ring")).toHaveLength(3);
  });
});

describe("a board of pieces", () => {
  it("asks the win flash about each piece at its middle, and never the wall", () => {
    const asked: number[] = [];
    const flash: Flash = {
      ...NO_FLASH,
      winning: true,
      win: (position) => {
        asked.push(position);
        return WIN_NONE;
      },
    };
    frame(look.newDrawState(made.board, 48), made, { flash });
    const floor = [1, 7, 8, 9, 12, 13, 14].map(point);
    const middles = [
      { x: 1 / 3, y: 2 / 3 },
      { x: 2, y: 0 },
      { x: 0.5, y: 2 },
    ];
    expect(asked).toEqual([...middles, ...floor].map(({ x, y }) => sweepStep(x, y)));
  });

  it("lights each piece whole as the win flash travels", () => {
    const { block } = position;
    /** A cell's piece, or the bare cell itself, by its first cell. */
    const elementOf = (cell: string): number => {
      const [x, y] = cell.split(",").map(Number);
      const c = y * W + x;
      return block[c] === 0 ? c : block.indexOf(block[c]);
    };
    const litCells = (ops: readonly DrawOp[]): string[] =>
      [COL_FLASH, COL_FLASH_LEAD].flatMap((color) => cellsOf(ops, color, 48));
    const run = winFlashRun(
      (flash) => frame(look.newDrawState(made.board, 48), made, { flash }),
      (ops) => {
        const cells = litCells(ops);
        const lit = [...new Set(cells.map(elementOf))];
        for (const first of lit)
          if (block[first] !== 0)
            expect(cells.filter((c) => elementOf(c) === first)).toHaveLength(
              block.filter((piece) => piece === block[first]).length,
            );
        return lit;
      },
    );
    const middles = new Map([
      [0, { x: 1 / 3, y: 2 / 3 }],
      [2, { x: 2, y: 0 }],
      [10, { x: 0.5, y: 2 }],
    ]);
    const stepOf = (first: number): number => {
      const { x, y } = middles.get(first) ?? point(first);
      return sweepStep(x, y);
    };
    // Two steps here are further apart than the highlight is long, so a frame
    // between them lights nothing.
    const reached = [...new Set(run.frames.flat())];
    expect(reached).toHaveLength(10);
    const steps = reached.map(stepOf);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(run.end).toEqual([]);
  });

  it("is drawn with rules where two things meet in the text format", () => {
    expect(look.text(made, false)).toBe(
      [
        "+-+-+-+---+",
        "|%| |%|###|",
        "|%+-+-+---+",
        "|%%%|     |",
        "+---+     |",
        "|***|     |",
        "+---+-----+",
        "",
      ].join("\n"),
    );
  });
});

describe("a piece held on the fixture", () => {
  const game = positionParts("hauling", hauling);
  const TS = game.preferredTileSize;
  const middle = (x: number, y: number) => ({
    x: border(TS) + x * TS + TS / 2,
    y: border(TS) + y * TS + TS / 2,
  });
  /** `11..`, `##..`, `##.2`. */
  const s = game.newState(game.decodeParams("4x3"), "md1e2w2e2w2ea");

  /** A settled board, what a player does on it, and what each frame paints. */
  function played() {
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    const paint = (): DrawOp[] => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, ds, {
        prev: null,
        state: s,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    paint();
    return {
      paint,
      press: (button: number, p = { x: 0, y: 0 }) =>
        game.interpretMove(s, ui, ds, p, button),
    };
  }
  const cursorIn = (ops: readonly DrawOp[]): string[] => {
    const at = (px: number) => Math.floor((px - border(TS)) / TS);
    const lines = opsOfKind(ops, "line").filter((o) => o.color === COL_PIECES_CURSOR);
    return [...new Set(lines.map((o) => `${at(o.x1)},${at(o.y1)}`))];
  };

  it("is drawn the same by a drag and by the keyboard, but for the cursor", () => {
    const drag = played();
    drag.press(LEFT_BUTTON, middle(0, 0));
    drag.press(LEFT_DRAG, middle(2, 0));
    const dragged = drag.paint();
    expect(cellsOf(dragged, COL_MAIN_GRABBED, TS)).toEqual(["2,0", "3,0"]);
    expect(cursorIn(dragged)).toEqual([]);

    const keys = played();
    for (const k of [CURSOR_SELECT, CURSOR_RIGHT, CURSOR_RIGHT]) keys.press(k);
    const walked = keys.paint();
    expect(cellsOf(walked, COL_MAIN_GRABBED, TS)).toEqual(["2,0", "3,0"]);
    // The cursor is on the cell the piece was picked up by.
    expect(cursorIn(walked)).toEqual(["2,0"]);
    expect(walked.filter((o) => !paintsWith(o, COL_PIECES_CURSOR))).toEqual(dragged);

    keys.press(ESCAPE);
    const canceled = keys.paint();
    expect(cellsOf(canceled, COL_MAIN, TS)).toEqual(["0,0", "1,0"]);
    expect(cursorIn(canceled)).toEqual(["0,0"]);
  });

  it("is lit up in its own material where it is not the main one", () => {
    const { press, paint } = played();
    press(LEFT_BUTTON, middle(3, 2));
    expect(cellsOf(paint(), COL_GRABBED, TS)).toEqual(["3,2"]);
  });
});

describe("a piece its rules keep to one axis", () => {
  const game = positionParts("railing", railing);
  /** On rails wagon 1 goes along its row, and any other up and down: wagon 2 is
   * an L down the first column, and wagon 3 one cell. */
  const DESC = "ae3d4d1ae5md1e2,5";
  const at = (params: string, desc = DESC) =>
    game.newState(game.decodeParams(params), desc);
  type Railed = ReturnType<typeof at>;

  const painted = (s: Railed, ds = game.newDrawState(s, 48), held?: PositionUi) => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const ui = { ...game.newUi(s), ...held };
    game.redraw(dr, ds, {
      prev: null,
      state: s,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    return dr.ops;
  };
  /** Each arrow head drawn, as its cell and the way it points. */
  const heads = (ops: readonly DrawOp[], ts = 48): string[] =>
    opsOfKind(ops, "polygon")
      .map(({ points: [tip, a, b] }) => {
        const cell = tip.map((v) => Math.floor((v - border(ts)) / ts));
        const way =
          a[0] === b[0]
            ? tip[0] < a[0]
              ? "left"
              : "right"
            : tip[1] < a[1]
              ? "up"
              : "down";
        return `${cell} ${way}`;
      })
      .sort();

  it("has an arrow along its longest run of cells that way", () => {
    expect(heads(painted(at("4x4r")))).toEqual(
      ["0,0 up", "0,1 down", "2,1 down", "2,1 up", "0,3 left", "1,3 right"].sort(),
    );
  });

  it("has it though others leave it no room, and at the smallest size", () => {
    // A wagon of one cell on each cell but wagon 1's.
    const s = at("4x4r", "a12md1a2,5");
    const ops = painted(s, game.newDrawState(s, 10));
    expect(heads(ops, 10)).toHaveLength(2 * 15);
  });

  it("has none where it goes any way", () => {
    expect(heads(painted(at("4x4")))).toEqual([]);
  });

  it("is asked about on a board that holds it and nothing else", () => {
    const asked: {
      alone: Readonly<Record<string, ArrayLike<number>>>;
      hold: number;
    }[] = [];
    const asking = lookOf({
      axisOf: (_s, alone, hold) => {
        asked.push({ alone, hold });
        return null;
      },
    });
    const dr = new RecordingDrawing(asking.colors(DEFAULT_BACKGROUND));
    asking.redraw(dr, asking.newDrawState(made.board, 48), {
      prev: null,
      state: made,
      dir: 1,
      ui: {},
      animTime: 0,
      flash: NO_FLASH,
    });
    expect(asked.map(({ hold }) => hold)).toEqual([0, 2, 10]);
    const { block } = made.position;
    for (const { alone, hold } of asked) {
      expect(Array.from(alone["ground"]).some((v) => v !== 0)).toBe(false);
      expect(Array.from(alone["field"]).some((v) => v !== 0)).toBe(false);
      expect(alone["block"]).toEqual(block.map((v) => (v === block[hold] ? v : 0)));
    }
  });

  it("leaves no arrow on a cell another piece comes to, of the same sides", () => {
    // Wagon 2 is two cells in a row, and then those and one under the second,
    // whose longest run down leaves the first cell.
    const ds = game.newDrawState(at("4x4r"), 48);
    expect(heads(painted(at("4x4r", "ad1e10md1e2,5"), ds))).toContain("0,0 up");
    const after = painted(at("4x4r", "ad1e3d4e6md1e2,5"), ds);
    expect(heads(after)).toEqual(["1,0 up", "1,1 down"]);
    expect(cellsOf(after, COL_BLOCK, 48)).toContain("0,0");
  });

  it("takes its arrow with it while it is held", () => {
    const s = at("4x4r");
    const ds = game.newDrawState(s, 48);
    painted(s, ds);
    const wagon = s.position["wagon"].map((v, c) =>
      c === 13 || c === 14 ? 1 : v === 1 ? 0 : v,
    );
    const held = {
      from: 12,
      at: 13,
      grip: { x: 0, y: 0 },
      reach: new Map([[13, { ...s.position, wagon }]]),
    };
    expect(heads(painted(s, ds, HOLD.start({}, { held })))).toEqual([
      "1,3 left",
      "2,3 right",
    ]);
  });
});
