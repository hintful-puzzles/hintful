/**
 * Render scenarios for Slide (tier 2.5 — a real `Midend` driven to a target
 * frame, captured with the shared recording `GameDrawing`).
 *
 * Slide has no interpolated animation, so *all* of its movement feedback is in
 * the frame: the dragged block following the pointer lit up, the target area
 * tinted, the Solve route's next block highlighted with a shadow where it should
 * land, and the win flash. Each of those gets a targeted assertion plus a
 * snapshot — the assertions are the real guarantee, the snapshot catches drift.
 *
 * The drag and Solve frames are captured on a **warm** draw state (a frame has
 * already been painted), because that is the case where an overlay left out of
 * the cache diff key silently fails to repaint (docs/rendering.md § "Overlay sidecars"). Slide packs
 * every overlay into the one per-tile word, so this is structurally safe — but
 * a cold frame would not prove it.
 */
import { describe, expect, it } from "vitest";
import { COL_BACKGROUND, COL_FLASH, COL_FLASH_LEAD } from "../../engine/color/roles.ts";
import type { Color } from "../../engine/contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../../engine/input/pointer.ts";
import { Midend } from "../../engine/midend/midend.ts";
import {
  COL_BLOCK,
  COL_FLOOR,
  COL_GRABBED,
  COL_MAIN,
  COL_MAIN_GRABBED,
  COL_PIECES_CURSOR,
  COL_TARGET,
  COL_WALL,
} from "../../engine/position/pieces.ts";
import { materialAt } from "../../engine/render/blocks.ts";
import {
  type Flash,
  NO_FLASH,
  sweepStep,
  WIN_FLASH_S,
} from "../../engine/render/win-wave.ts";
import type { DrawOp } from "../../engine/testing/recording-drawing.ts";
import { RecordingDrawing } from "../../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../engine/testing/render-scenario.ts";
import { expectWinFlashTravels, winFlashRun } from "../../engine/testing/win-flash.ts";
import { slideGame } from "./index.ts";
import { PREFERRED_TILE_SIZE as TS } from "./render.ts";
import {
  ANCHOR,
  EMPTY,
  encodeDesc,
  MAINANCHOR,
  type SlideMove,
  type SlideParams,
  type SlideState,
  type SlideUi,
  WALL,
} from "./state.ts";

// --- a fixed board, so every frame below is deterministic ---------------

const W = 6;
const H = 5;
const WH = W * H;
const idx = (x: number, y: number): number => y * W + x;

/** The walls and the main 2×2 that both boards below are built on. */
function walledBoard(): Uint8Array {
  const board = new Uint8Array(WH).fill(EMPTY);
  for (let x = 0; x < W; x++) {
    board[x] = WALL;
    board[(H - 1) * W + x] = WALL;
  }
  for (let y = 0; y < H; y++) {
    board[y * W] = WALL;
    board[y * W + (W - 1)] = WALL;
  }
  board[idx(1, 1)] = MAINANCHOR;
  board[idx(2, 1)] = 1;
  board[idx(1, 2)] = W - 1;
  board[idx(2, 2)] = 1;
  return board;
}

/**
 * ```
 * # # # # # #
 * # M m A . #     M/m = the main 2x2's squares, A = a 1x1 block
 * # m m . . #     the target is (2,1): main one square right
 * # . . . . #
 * # # # # # #
 * ```
 * Two moves: nudge `A` out of (3,1), then slide the main block right. The board
 * is spelled out here rather than generated so the frames are stable and the
 * assertions can name particular tiles (see `slide.test.ts` for the same shape
 * used by the logic tests).
 */
const ID = (() => {
  const board = walledBoard();
  board[idx(3, 1)] = ANCHOR;
  return `6x5u:${encodeDesc(WH, board, new Uint8Array(WH), 2, 1, 2)}`;
})();

/**
 * The same board, without `A`, with a two-square **exit gate** at (3,1)-(3,2) —
 * the squares only the key block may cross. It sits partly on the exit area,
 * which is the normal arrangement and the case the gate marking has to survive:
 * the two markings overlap, so one of them cannot be a fill.
 */
const GATE_CELLS = [
  [3, 1],
  [3, 2],
] as const;
const GATE_ID = (() => {
  const ff = new Uint8Array(WH);
  for (const [x, y] of GATE_CELLS) ff[idx(x, y)] = 1;
  return `6x5u:${encodeDesc(WH, walledBoard(), ff, 2, 1, 2)}`;
})();

const NUDGE: SlideMove = { kind: "move", from: idx(3, 1), to: idx(4, 1) };
const WIN: SlideMove = { kind: "move", from: idx(1, 1), to: idx(2, 1) };

type SlideMidend = Midend<SlideParams, SlideState, SlideMove, SlideUi, unknown>;

const PALETTE: Color[] = slideGame.colors(DEFAULT_BACKGROUND);

function newBoard(): SlideMidend {
  const me: SlideMidend = new Midend(slideGame);
  expect(me.newGameFromId(ID)).toBeNull();
  return me;
}

function capture(me: SlideMidend): readonly DrawOp[] {
  const rec = new RecordingDrawing(PALETTE);
  me.redraw(rec);
  return rec.ops;
}

/**
 * How light a palette entry is, as the ordinary sRGB-weighted sum. Deliberately
 * not OKLCH: `utils/color.ts` is in the app layer, and `module-layering.ts`
 * holds games (tests included) to importing nothing outside the engine and their
 * own directory. The assertions below need an *ordering* and a floor on the gaps,
 * which this ranks the same way a perceptual measure would.
 */
const lightness = (c: Color): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The middle of cell `(gx, gy)` in pixels, at the preferred tile size. */
const at = (gx: number, gy: number): [number, number] => [
  gx * TS + Math.floor(TS / 2),
  gy * TS + Math.floor(TS / 2),
];

type RectOp = Extract<DrawOp, { op: "rect" }>;

/** Every filled rect that falls inside cell `(gx, gy)`. */
function rectsInTile(ops: readonly DrawOp[], gx: number, gy: number): RectOp[] {
  const x0 = gx * TS;
  const y0 = gy * TS;
  return ops.filter(
    (o): o is RectOp =>
      o.op === "rect" && o.x >= x0 && o.x < x0 + TS && o.y >= y0 && o.y < y0 + TS,
  );
}

/**
 * The color of a tile's *largest* rect — for a tile holding part of a block
 * that is the block's central fill, which is exactly the section `draw_tile`
 * recolors to signal "held" or "next in the Solve route". Ignores the
 * full-tile background rect so the piece's own fill is what we read.
 */
function pieceFillColor(ops: readonly DrawOp[], gx: number, gy: number): number | null {
  const inner = rectsInTile(ops, gx, gy).filter((o) => o.w < TS || o.h < TS);
  let best: RectOp | null = null;
  for (const o of inner) if (!best || o.w * o.h > best.w * best.h) best = o;
  return best?.color ?? null;
}

// --- the opening frame -------------------------------------------------

describe("slide opening frame", () => {
  it("paints the board, the target tint and the main block", () => {
    const ops = capture(newBoard());

    // The midend's ground, in the floor color.
    expect(ops[0]).toMatchObject({
      op: "rect",
      x: 0,
      y: 0,
      w: W * TS,
      h: H * TS,
      color: COL_BACKGROUND,
    });

    // The target area — where the main block has to end up — is tinted, and it
    // is the main block's *shape*, so all four of its squares are tinted.
    for (const [gx, gy] of [
      [2, 1],
      [3, 1],
      [2, 2],
      [3, 2],
    ] as const) {
      expect(
        rectsInTile(ops, gx, gy).some((o) => o.color === COL_TARGET),
        `target tint at (${gx},${gy})`,
      ).toBe(true);
    }
    // ...and a square outside it is not tinted.
    expect(rectsInTile(ops, 1, 3).some((o) => o.color === COL_TARGET)).toBe(false);

    // The main block is blue; the ordinary block beside it is its own gray.
    expect(pieceFillColor(ops, 1, 1)).toBe(COL_MAIN);
    expect(pieceFillColor(ops, 2, 2)).toBe(COL_MAIN);
    expect(pieceFillColor(ops, 3, 1)).toBe(COL_BLOCK);

    // Walls are beveled, and their mitered corners are drawn as polygons.
    const wall = materialAt(COL_WALL);
    expect(
      rectsInTile(ops, 0, 0).some(
        (o) => o.color === wall.highlight || o.color === wall.lowlight,
      ),
    ).toBe(true);
    expect(ops.some((o) => o.op === "polygon")).toBe(true);
  });

  it("gives the floor, the wall and an ordinary block three different fills", () => {
    // The assertion upstream's palette fails: `game_colours` derived all three
    // from a single `game_mkhighlight` trio, so a board could only be read off
    // its bevels.
    const ops = capture(newBoard());
    const ground = ops[0]; // the opening background fill, in the floor's color
    expect(ground).toMatchObject({ op: "rect", color: COL_BACKGROUND });
    expect(PALETTE[COL_BACKGROUND]).toEqual(PALETTE[COL_FLOOR]);

    // The *last* full-tile rect, not the first: `draw_tile` lays the floor down
    // under every square before the wall goes on top of it.
    const fullTile = rectsInTile(ops, 0, 0).filter((o) => o.w === TS && o.h === TS);
    const wall = fullTile.at(-1);
    expect(fullTile[0]?.color).toBe(COL_FLOOR);
    expect(wall?.color).toBe(COL_WALL);
    const block = pieceFillColor(ops, 3, 1);

    const distinct = new Set([COL_FLOOR, wall?.color, block, COL_MAIN]);
    expect(distinct.size).toBe(4);
  });

  it("keeps the four fills apart by lightness, not merely by index", () => {
    // An index check alone would pass on four names for one color, which is
    // what upstream's palette amounts to. Assert the *ladder*: each material is
    // a visible step from the next, and the exit stays the palest thing on the
    // board. Thresholds are deliberately loose — this pins the ordering and a
    // minimum separation, not the constants.
    const l = (i: number) => lightness(PALETTE[i]);

    expect(l(COL_TARGET)).toBeGreaterThan(l(COL_FLOOR));
    expect(l(COL_FLOOR)).toBeGreaterThan(l(COL_BLOCK));
    expect(l(COL_BLOCK)).toBeGreaterThan(l(COL_WALL));

    for (const [a, b] of [
      [COL_TARGET, COL_FLOOR],
      [COL_FLOOR, COL_BLOCK],
      [COL_BLOCK, COL_WALL],
    ] as const) {
      expect(l(a) - l(b), `${a} vs ${b}`).toBeGreaterThan(0.05);
    }
  });

  it("matches its snapshot", () => {
    expect(capture(newBoard())).toMatchSnapshot();
  });
});

// --- a drag in progress ------------------------------------------------

describe("slide drag frame", () => {
  /** Grab the main block and drag it onto the target, without releasing. */
  function midDrag(): SlideMidend {
    const me = newBoard();
    me.playMoves([NUDGE]); // clear (3,1) so the main block can move
    capture(me); // warm the draw state, so the drag overlay must beat the cache
    me.processInput(...at(1, 1), LEFT_BUTTON);
    me.processInput(...at(2, 1), LEFT_DRAG);
    return me;
  }

  it("draws the held block lit up, at the square it would land on", () => {
    const before = capture(newBoard());
    expect(pieceFillColor(before, 1, 1)).toBe(COL_MAIN);

    const ops = capture(midDrag());
    // The block is drawn where it will come to rest, in its held color...
    expect(pieceFillColor(ops, 2, 1)).toBe(COL_MAIN_GRABBED);
    expect(pieceFillColor(ops, 3, 2)).toBe(COL_MAIN_GRABBED);
    // ...and the square it came from is now empty floor.
    expect(pieceFillColor(ops, 1, 1)).toBeNull();
  });

  it("lights up an ordinary block in its own held color", () => {
    const me = newBoard();
    capture(me);
    me.processInput(...at(3, 1), LEFT_BUTTON);
    me.processInput(...at(4, 3), LEFT_DRAG);
    expect(pieceFillColor(capture(me), 4, 3)).toBe(COL_GRABBED);
  });

  it("puts the block back to its committed color on release", () => {
    const me = midDrag();
    me.processInput(...at(2, 1), LEFT_RELEASE);
    const ops = capture(me);
    expect(pieceFillColor(ops, 2, 1)).toBe(COL_MAIN);
    expect(pieceFillColor(ops, 1, 1)).toBeNull();
  });

  it("matches its snapshot", () => {
    expect(capture(midDrag())).toMatchSnapshot();
  });
});

// --- the keyboard cursor -----------------------------------------------

describe("slide keyboard frame", () => {
  /** Every line drawn in the cursor's color inside cell `(gx, gy)`. The mark
   * is `drawRectCorners`, i.e. eight short strokes — two per corner. */
  function cursorLines(ops: readonly DrawOp[], gx: number, gy: number) {
    const x0 = gx * TS;
    const y0 = gy * TS;
    return ops.filter(
      (o) =>
        o.op === "line" &&
        o.color === COL_PIECES_CURSOR &&
        o.x1 >= x0 &&
        o.x1 < x0 + TS &&
        o.y1 >= y0 &&
        o.y1 < y0 + TS,
    );
  }

  /** Cursor onto the 1×1 block at (3,1), on a **warm** draw state — the case
   * where an overlay missing from the per-tile diff key silently fails to
   * repaint. It starts at (0,0), so it takes three rights and one down. */
  function cursorOnBlock(): SlideMidend {
    const me = newBoard();
    capture(me);
    for (let i = 0; i < 3; i++) me.processInput(0, 0, CURSOR_RIGHT);
    me.processInput(0, 0, CURSOR_DOWN);
    return me;
  }

  it("draws nothing until the first cursor key", () => {
    const ops = capture(newBoard());
    expect(
      ops.filter((o) => o.op === "line" && o.color === COL_PIECES_CURSOR),
    ).toHaveLength(0);
  });

  it("marks the cursor's cell, and only that cell", () => {
    const ops = capture(cursorOnBlock());
    expect(cursorLines(ops, 3, 1)).toHaveLength(8);
    // A vacuity guard: count every cursor stroke in the frame, so "no cursor
    // drawn anywhere" cannot pass as "drawn in one place".
    expect(
      ops.filter((o) => o.op === "line" && o.color === COL_PIECES_CURSOR),
    ).toHaveLength(8);
  });

  it("rides the block it has picked up, and lights it as a drag would", () => {
    const me = cursorOnBlock();
    me.processInput(0, 0, CURSOR_SELECT);
    me.processInput(0, 0, CURSOR_RIGHT);
    const ops = capture(me);

    // The held block is drawn where it would land, in the same held color the
    // pointer drag uses — there is one grab, not two.
    expect(pieceFillColor(ops, 4, 1)).toBe(COL_GRABBED);
    expect(pieceFillColor(ops, 3, 1)).toBeNull();
    // ...with the cursor on it, having traveled with it.
    expect(cursorLines(ops, 4, 1)).toHaveLength(8);
    expect(cursorLines(ops, 3, 1)).toHaveLength(0);
  });

  it("takes the cursor off the board when a pointer press takes over", () => {
    const me = cursorOnBlock();
    expect(cursorLines(capture(me), 3, 1)).toHaveLength(8);
    me.processInput(...at(4, 3), LEFT_BUTTON);
    me.processInput(...at(4, 3), LEFT_RELEASE);
    expect(
      capture(me).filter((o) => o.op === "line" && o.color === COL_PIECES_CURSOR),
    ).toHaveLength(0);
  });

  it("matches its snapshot", () => {
    const me = cursorOnBlock();
    me.processInput(0, 0, CURSOR_SELECT);
    me.processInput(0, 0, CURSOR_RIGHT);
    expect(capture(me)).toMatchSnapshot();
  });
});

// --- the exit gate -----------------------------------------------------

describe("slide exit gate", () => {
  function gateBoard(): SlideMidend {
    const me: SlideMidend = new Midend(slideGame);
    expect(me.newGameFromId(GATE_ID)).toBeNull();
    return me;
  }

  it("outlines the gate region, and only where it faces out of it", () => {
    const ops = capture(gateBoard());
    const marks = (gx: number, gy: number) =>
      rectsInTile(ops, gx, gy).filter((o) => o.color === COL_WALL);

    // Both gate squares are marked...
    for (const [gx, gy] of GATE_CELLS) {
      expect(marks(gx, gy).length, `gate mark at (${gx},${gy})`).toBeGreaterThan(0);
    }
    // ...and a floor square next to the gate is not.
    expect(marks(4, 1)).toHaveLength(0);

    // The shared edge between the two gate squares carries no mark: this is an
    // outline around the *region*, not a box drawn per square. Only horizontal
    // marks can lie on a horizontal edge — a vertical side's dashes start at the
    // top of their square and would otherwise be mistaken for a top edge.
    const horizontal = (gx: number, gy: number) =>
      marks(gx, gy).filter((o) => o.w > o.h);
    expect(horizontal(3, 1).some((o) => o.y + o.h >= 2 * TS - 1)).toBe(false);
    expect(horizontal(3, 2).some((o) => o.y <= 2 * TS + 1)).toBe(false);

    // The edges that face out of the region do carry one: (3,1)'s top, against
    // the wall above it, and its left and right sides.
    expect(horizontal(3, 1).some((o) => o.y <= TS + 1)).toBe(true);
    expect(marks(3, 1).some((o) => o.h > o.w && o.x <= 3 * TS + 1)).toBe(true);
    expect(marks(3, 1).some((o) => o.h > o.w && o.x >= 4 * TS - TS / 4)).toBe(true);
  });

  it("marks the gate without covering the exit area underneath it", () => {
    // The gate usually lies on the exit, so the marking has to be a boundary
    // rather than a fill. Upstream's "cattle grid" ruled the whole square with
    // bars in both directions; the test is that the tint still gets drawn and
    // the marking is a small fraction of the square.
    const ops = capture(gateBoard());
    const gate = rectsInTile(ops, 3, 1);
    expect(gate.some((o) => o.color === COL_TARGET && o.w === TS && o.h === TS)).toBe(
      true,
    );

    const marked = gate
      .filter((o) => o.color === COL_WALL)
      .reduce((sum, o) => sum + o.w * o.h, 0);
    expect(marked).toBeLessThan(TS * TS * 0.25);
  });

  it("matches its snapshot", () => {
    expect(capture(gateBoard())).toMatchSnapshot();
  });
});

// --- the win flash -----------------------------------------------------

describe("slide win flash", () => {
  /** Finish the board, and return what is repainted `t` seconds into the
   * flash: the tiles the highlight is on, the frame before having had none. */
  function flashAt(t: number): readonly DrawOp[] {
    const me = newBoard();
    me.playMoves([NUDGE, WIN]);
    capture(me);
    me.timer(t);
    return capture(me);
  }
  /** The squares repainted `t` seconds in, as `x,y`. */
  const lit = (t: number): string[] =>
    flashAt(t)
      .filter((o): o is RectOp => o.op === "rect" && o.w === TS && o.h === TS)
      .map((o) => `${o.x / TS},${o.y / TS}`);
  const frames = Array.from({ length: 40 }, (_, i) =>
    lit((WIN_FLASH_S * (i + 1)) / 41),
  );
  const TONES: number[] = [COL_FLASH, COL_FLASH_LEAD];
  // The won board: the key block one square right, `A` nudged to (4,1).
  const main = ["2,1", "3,1", "2,2", "3,2"];

  it("starts on the floor at the bottom left, in a flash color", () => {
    expect(frames[0]).toEqual(["1,3"]);
    const floor = rectsInTile(flashAt(WIN_FLASH_S / 41), 1, 3).find((o) => o.w === TS);
    expect(TONES).toContain(floor?.color ?? -1);
  });

  it("travels the floor squares and the blocks in the sweep's order, never the wall", () => {
    const won = [NUDGE, WIN].reduce(
      slideGame.executeMove,
      slideGame.newState({ w: W, h: H, maxmoves: -1 }, ID.split(":")[1]),
    );
    const ui = slideGame.newUi(won);
    // The squares the flash repaints over a settled frame: the lit ones.
    const paint = (flash: Flash) => {
      const ds = slideGame.newDrawState(won, TS);
      slideGame.redraw(new RecordingDrawing(PALETTE), ds, {
        prev: null,
        state: won,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      const rec = new RecordingDrawing(PALETTE);
      slideGame.redraw(rec, ds, {
        prev: null,
        state: won,
        dir: 1,
        ui,
        animTime: 0,
        flash,
      });
      return rec.ops;
    };
    /** An element: a floor square or `A` as `x,y`, the key block as one. */
    const run = winFlashRun(paint, (ops) => [
      ...new Set(
        ops
          .filter((o): o is RectOp => o.op === "rect" && o.w === TS && o.h === TS)
          .map((o) => `${o.x / TS},${o.y / TS}`)
          .map((sq) => (main.includes(sq) ? "main" : sq)),
      ),
    ]);
    const elements = (W - 2) * (H - 2) - main.length + 1;
    expectWinFlashTravels(run, elements, (el) => {
      // The key block lights at its middle.
      if (el === "main") return sweepStep(2.5, 1.5);
      const [x, y] = el.split(",").map(Number);
      expect(x > 0 && x < W - 1 && y > 0 && y < H - 1).toBe(true);
      return sweepStep(x, y);
    });
    expect(lit(WIN_FLASH_S)).toEqual([]);
  });

  it("lights a block whole, its face in a flash color", () => {
    for (const f of frames)
      expect(main.filter((sq) => f.includes(sq)).length % 4).toBe(0);
    const t = (WIN_FLASH_S * (frames.findIndex((f) => f.includes(main[0])) + 1)) / 41;
    const ops = flashAt(t);
    expect(TONES).toContain(pieceFillColor(ops, 2, 1) ?? -1);
  });

  it("leads in the flash's lead color, with its body color behind", () => {
    const floors = Array.from({ length: 40 }, (_, i) =>
      flashAt((WIN_FLASH_S * (i + 1)) / 41)
        .filter((o): o is RectOp => o.op === "rect" && o.w === TS && o.h === TS)
        .map((o) => o.color),
    ).flat();
    expect(floors).toContain(COL_FLASH_LEAD);
    expect(floors).toContain(COL_FLASH);
  });

  it("returns to the ordinary palette once the flash has run out", () => {
    const me = newBoard();
    me.playMoves([NUDGE, WIN]);
    me.timer(60);
    const ops = capture(me);
    expect(rectsInTile(ops, 1, 3).find((o) => o.w === TS)?.color).toBe(COL_FLOOR);
  });

  it("matches its snapshot", () => {
    // The highlight on the key block.
    expect(flashAt(1.15)).toMatchSnapshot();
  });
});
