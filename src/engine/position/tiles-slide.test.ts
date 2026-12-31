/**
 * A board of tiles whose lines slide, drawn, on the `rolling` fixture, whose
 * second row no move rolls: the arrows that are there, a line on its way round
 * the edge, by a move, its undo and a drag, and the cursor.
 */

import { describe, expect, it } from "vitest";
import * as rolling from "../../generated/engine/testing/fixtures/rolling/rolling.compiled.ts";
import { COL_CURSOR } from "../color/roles.ts";
import { mark, phrase, SQUARE, unshaped } from "../contract/hint-words.ts";
import { beginDrag, moveDrag, LEFT_BUTTON as PRESS } from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import type { PositionMove } from "./board.ts";
import { positionParts } from "./game.ts";
import { SLIDE_TIME } from "./line-draw.ts";
import { SLIDE } from "./slide-input.ts";
import { pieceKind } from "./tiles.ts";

const game = positionParts("rolling", rolling);
const TS = 48;
const start = game.newState(game.decodeParams("3x3"), "4,1,3,2,8,6,5,7,9");
type State = typeof start;
type Ui = ReturnType<typeof game.newUi>;

/** The middle of a square, or of an arrow's place. */
const middle = (x: number, y: number) => ({
  x: TS + x * TS + TS / 2,
  y: TS + y * TS + TS / 2,
});

/** A board drawn frame after frame on one draw state. */
function board() {
  const ds = game.newDrawState(start, TS);
  return (
    state: State,
    over: {
      prev?: State;
      dir?: number;
      part?: number;
      ui?: Ui;
      hint?: PositionMove<rolling.Move>;
    } = {},
  ): DrawOp[] => {
    const { prev = null, dir = 1, part = 0, ui = game.newUi(state), hint } = over;
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const words = unshaped(
      mark.as("ring", pieceKind(rolling.play.draw), [4], "Drum 4"),
      "callout",
    );
    game.redraw(dr, ds, {
      prev,
      state,
      dir,
      ui,
      animTime: part * SLIDE_TIME,
      flash: NO_FLASH,
      ...(hint === undefined
        ? {}
        : { hint: { move: hint, rung: "test", explanation: words.text, words } }),
    });
    return dr.ops;
  };
}

const numbers = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "text").map(({ text, x, y }) => ({ text, x, y }));

/** An arrow has seven corners, and a tile's bevel fewer. Each is named by the
 * place it is in and the way its tip is from there. */
function arrows(ops: readonly DrawOp[]) {
  return opsOfKind(ops, "polygon")
    .filter(({ points }) => points.length === 7)
    .map(({ points: [[tipX, tipY], ...rest], fill, hintControl }) => {
      // Its two outer corners are level with the middle.
      const [[ax, ay]] = rest;
      const [bx, by] = rest[rest.length - 1];
      const mid = { x: (ax + bx) / 2, y: (ay + by) / 2 };
      return {
        at: [Math.floor(mid.x / TS) - 1, Math.floor(mid.y / TS) - 1].join(),
        way: [Math.sign(tipX - mid.x), Math.sign(tipY - mid.y)].join(),
        fill: hintControl ? "hinted" : fill,
      };
    });
}

describe("the arrows of a board whose lines slide", () => {
  it("are at the ends of each line that slides, pointing off the board", () => {
    const drawn = arrows(board()(start)).map(({ at, way }) => `${at} ${way}`);
    expect(drawn.sort()).toEqual(
      [
        ...[0, 1, 2].flatMap((x) => [`${x},-1 0,-1`, `${x},3 0,1`]),
        ...[0, 2].flatMap((y) => [`-1,${y} -1,0`, `3,${y} 1,0`]),
      ].sort(),
    );
  });

  it("are drawn again only where one changes, the hint's and the cursor's filled", () => {
    const draw = board();
    const [plain] = arrows(draw(start));
    expect(arrows(draw(start))).toEqual([]);
    const right = { slide: 0, by: 2 };
    const hinted = { at: "3,0", way: "1,0", fill: "hinted" };
    expect(arrows(draw(start, { hint: right }))).toEqual([hinted]);
    expect(arrows(draw(start, { hint: right }))).toEqual([]);
    // The cursor is over the hint's, and leaves it as it was.
    const ui = game.newUi(start);
    Object.assign(ui.cursor ?? {}, { x: 3, y: 0, visible: true });
    const under = { ...hinted, fill: COL_CURSOR };
    expect(arrows(draw(start, { hint: right, ui }))).toEqual([under]);
    expect(arrows(draw(start, { hint: right }))).toEqual([hinted]);
    expect(arrows(draw(start))).toEqual([{ ...hinted, fill: plain.fill }]);
  });

  it("are the other one for a slide back", () => {
    const draw = board();
    draw(start);
    const [only, ...more] = arrows(draw(start, { hint: { slide: 4, by: -1 } }));
    expect(more).toEqual([]);
    expect(only).toEqual({ at: "1,-1", way: "0,-1", fill: "hinted" });
  });
});

/** The clips of a whole line: a tile is clipped to its own square. */
const lineClips = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "clip").filter(({ w, h }) => w !== h);

describe("a line that slides", () => {
  const y = middle(0, 0).y;
  const end = game.executeMove(start, { slide: 0, by: 1 });

  it("takes its last tile off one end and on at the other", () => {
    const draw = board();
    draw(start);
    // The row was 4, 1, 3, and is 3, 4, 1.
    const during = draw(end, { prev: start, part: 0.5 });
    expect(numbers(during)).toEqual([
      { text: "3", x: middle(2.5, 0).x, y },
      { text: "3", x: middle(-0.5, 0).x, y },
      { text: "4", x: middle(0.5, 0).x, y },
      { text: "1", x: middle(1.5, 0).x, y },
    ]);
    // Nothing of a tile that is half off the board is drawn beside it.
    expect(lineClips(during)).toEqual([
      expect.objectContaining({ x: TS, y: TS, w: 3 * TS, h: TS }),
    ]);
    expect(numbers(draw(end))).toEqual([
      { text: "3", ...middle(0, 0) },
      { text: "4", ...middle(1, 0) },
      { text: "1", ...middle(2, 0) },
    ]);
    expect(draw(end)).toEqual([]);
  });

  it("goes back the way it came when it is undone", () => {
    const draw = board();
    draw(end);
    const back = numbers(draw(start, { prev: end, dir: -1, part: 0.25 }));
    expect(back).toEqual([
      { text: "4", x: middle(0.75, 0).x, y },
      { text: "1", x: middle(1.75, 0).x, y },
      { text: "3", x: middle(2.75, 0).x, y },
      { text: "3", x: middle(-0.25, 0).x, y },
    ]);
  });

  it("goes the way the move says, where two ways are one move", () => {
    const two = game.newState(game.decodeParams("2x2"), "2,1,3,4");
    const slid = (by: number) => {
      const after = game.executeMove(two, { slide: 2, by });
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, game.newDrawState(two, TS), {
        prev: two,
        state: after,
        dir: 1,
        ui: game.newUi(two),
        animTime: SLIDE_TIME / 4,
        flash: NO_FLASH,
      });
      return numbers(dr.ops).find(({ text, x }) => text === "2" && x === middle(0, 0).x)
        ?.y;
    };
    expect(slid(1)).toBe(middle(0, 0.25).y);
    expect(slid(-1)).toBe(middle(0, 1.75).y);
  });

  it("is not what is shown of a change that is not that slide", () => {
    const draw = board();
    // Two moves at once, the last of which slid the first column.
    const line = [
      { slide: 0, by: 1 },
      { slide: 3, by: 1 },
    ];
    const both = game.executeMove(start, { line });
    expect(both.slid).toEqual({ slide: 3, by: 1 });
    draw(start);
    const during = draw(both, { prev: start, part: 0.5 });
    expect(lineClips(during)).toEqual([]);
    // Straight from its old cell to its new one, as any other tile goes.
    expect(numbers(during)).toContainEqual({ text: "1", ...middle(1.5, 0) });
    draw(both);
    expect(draw(both)).toEqual([]);
  });
});

describe("a line that is dragged", () => {
  const dragging = (line: number, x: number, dx: number, dy = 0): Ui => {
    const from = middle(x, 0);
    const dragged = beginDrag(
      { square: { x, y: 0 }, line, released: false },
      from,
      PRESS,
    );
    moveDrag(dragged, from.x + dx, from.y + dy);
    return SLIDE.start(game.newUi(start), { lock: null, dragged });
  };
  const y = middle(0, 0).y;

  it("follows the pointer round the edge, and goes back when let go of", () => {
    const draw = board();
    draw(start);
    expect(numbers(draw(start, { ui: dragging(0, 0, -12) }))).toEqual([
      { text: "4", x: middle(2.75, 0).x, y },
      { text: "4", x: middle(-0.25, 0).x, y },
      { text: "1", x: middle(0.75, 0).x, y },
      { text: "3", x: middle(1.75, 0).x, y },
    ]);
    // More than a whole turn.
    const turned = numbers(draw(start, { ui: dragging(0, 0, 4 * TS) }));
    expect(turned).toEqual([
      { text: "4", ...middle(1, 0) },
      { text: "1", ...middle(2, 0) },
      { text: "3", ...middle(0, 0) },
    ]);
    expect(numbers(draw(start))).toEqual([
      { text: "4", ...middle(0, 0) },
      { text: "1", ...middle(1, 0) },
      { text: "3", ...middle(2, 0) },
    ]);
    expect(draw(start)).toEqual([]);
  });

  it("goes down where it is a column", () => {
    const draw = board();
    draw(start);
    const down = numbers(draw(start, { ui: dragging(3, 0, 5, 12) }));
    expect(down[0]).toEqual({ text: "4", ...middle(0, 0.25) });
  });

  it("stays where no move slides it", () => {
    const draw = board();
    draw(start);
    expect(draw(start, { ui: dragging(1, 0, 20) })).toEqual([]);
  });

  it("is all that moves, over a move that is still on its way", () => {
    const draw = board();
    draw(start);
    const end = game.executeMove(start, { slide: 0, by: 1 });
    draw(end, { prev: start, part: 0.25 });
    const ui = dragging(3, 0, 0, 12);
    const during = numbers(draw(end, { prev: start, part: 0.5, ui }));
    expect(during).toContainEqual({ text: "3", ...middle(0, 0.25) });
    // The row's other two are at rest where the move took them.
    expect(during).toContainEqual({ text: "4", ...middle(1, 0) });
    expect(during).toContainEqual({ text: "1", ...middle(2, 0) });
  });
});

describe("a square the hint rings", () => {
  const ringing = (tile: boolean) => {
    const words = unshaped(
      phrase`${
        tile ? mark.as("ring", pieceKind(rolling.play.draw), [4], "Drum 4") : "Go"
      } to ${mark.as("ring", SQUARE, [1], "the ringed square")}`,
      "callout",
    );
    const move = { slide: 0, by: 1 };
    return { move, rung: "test", explanation: words.text, words };
  };
  const rings = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "ring").map(({ x, y }) => [
      Math.floor(x / TS) - 1,
      Math.floor(y / TS) - 1,
    ]);
  const draw = (
    ds: ReturnType<typeof game.newDrawState>,
    state: State,
    over: { prev?: State; hint?: ReturnType<typeof ringing>; animTime?: number },
  ) => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const still = { prev: null, dir: 1, ui: game.newUi(state), animTime: 0 };
    game.redraw(dr, ds, { ...still, state, flash: NO_FLASH, ...over });
    return dr.ops;
  };

  it("stays while a line slides under it", () => {
    const ds = game.newDrawState(start, TS);
    const hint = ringing(true);
    expect(rings(draw(ds, start, { hint }))).toEqual([
      [0, 0],
      [1, 0],
    ]);
    const end = game.executeMove(start, hint.move);
    const ops = draw(ds, end, { prev: start, hint, animTime: SLIDE_TIME / 2 });
    expect(rings(ops).at(-1)).toEqual([1, 0]);
    expect(ops.findLastIndex(({ op }) => op === "ring")).toBeGreaterThan(
      ops.findLastIndex(({ op }) => op === "unclip"),
    );
  });

  it("is painted over when its step goes, whichever tile is there", () => {
    const ds = game.newDrawState(start, TS);
    draw(ds, start, { hint: ringing(true) });
    const after = draw(ds, start, {});
    expect(rings(after)).toEqual([]);
    // The ringed tile, and the one on the ringed square.
    expect(numbers(after)).toEqual([
      { text: "4", ...middle(0, 0) },
      { text: "1", ...middle(1, 0) },
    ]);
  });

  it("fills no arrow without the tile its click moves", () => {
    const filled = (tile: boolean) =>
      arrows(draw(game.newDrawState(start, TS), start, { hint: ringing(tile) })).filter(
        ({ fill }) => fill === "hinted",
      ).length;
    expect([filled(true), filled(false)]).toEqual([1, 0]);
  });
});

describe("the cursor on a square", () => {
  const ui = game.newUi(start);
  Object.assign(ui.cursor ?? {}, { x: 1, y: 1, visible: true });

  it("is its tile's face, drawn and taken away with that tile alone", () => {
    const draw = board();
    draw(start);
    const on = draw(start, { ui });
    expect(numbers(on)).toEqual([{ text: "8", ...middle(1, 1) }]);
    const off = draw(start);
    expect(numbers(off)).toEqual([{ text: "8", ...middle(1, 1) }]);
    const faces = [on, off].map((ops) => opsOfKind(ops, "rect").at(-1)?.color);
    expect(faces[0]).not.toBe(faces[1]);
  });
});
