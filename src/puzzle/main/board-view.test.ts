import { describe, expect, it } from "vitest";
import {
  AT_REST,
  clampZoom,
  drawnPart,
  gestured,
  lineToViewEdge,
  MAX_ZOOM,
  MIN_ZOOM,
  middleOf,
  outrunsDrawn,
  panToShow,
  pressPoint,
  previewed,
  remaining,
  resizedAbout,
  toBoard,
  togetherOrFirst,
  viewAt,
} from "./board-view.ts";

const SPACE = { w: 300, h: 400 };
const BOARD = { w: 900, h: 900 };
const FITTED = { w: 300, h: 300 };

describe("viewAt", () => {
  it("shows a board that fits whole, whatever origin is asked for", () => {
    expect(viewAt(FITTED, SPACE, { x: 50, y: -20 })).toEqual({
      board: FITTED,
      canvas: FITTED,
      origin: { x: 0, y: 0 },
    });
  });

  it("uses space the fitted board left empty", () => {
    expect(viewAt(BOARD, SPACE, { x: 0, y: 0 }).canvas).toEqual(SPACE);
  });

  it("stops at every edge of the board, on whole pixels", () => {
    expect(viewAt(BOARD, SPACE, { x: -5, y: -5 }).origin).toEqual({ x: 0, y: 0 });
    expect(viewAt(BOARD, SPACE, { x: 5000, y: 5000 }).origin).toEqual({
      x: 600,
      y: 500,
    });
    expect(viewAt(BOARD, SPACE, { x: 10.6, y: 10.4 }).origin).toEqual({ x: 11, y: 10 });
  });
});

describe("clampZoom", () => {
  it("has the fitted board as its floor", () => {
    expect(clampZoom(0.2)).toBe(MIN_ZOOM);
    expect(clampZoom(2.5)).toBe(2.5);
    expect(clampZoom(100)).toBe(MAX_ZOOM);
  });
});

describe("pressPoint", () => {
  it("adds the origin, floored to whole pixels", () => {
    const view = viewAt(BOARD, SPACE, { x: 120, y: 80 });
    expect(pressPoint(view, { x: 10.9, y: 20.2 })).toEqual({ x: 130, y: 100 });
  });

  it("never reaches a part of the board that is out of sight", () => {
    const view = viewAt(BOARD, SPACE, { x: 120, y: 80 });
    expect(pressPoint(view, { x: -6, y: -6 })).toEqual({ x: 120, y: 80 });
    expect(pressPoint(view, { x: 306, y: 406 })).toEqual({ x: 419, y: 479 });
  });

  it("leaves a press off the board's own edge off the board", () => {
    const fitted = viewAt(FITTED, SPACE, { x: 0, y: 0 });
    expect(pressPoint(fitted, { x: -6, y: 305 })).toEqual({ x: -6, y: 305 });
    const corner = viewAt(BOARD, SPACE, { x: 600, y: 500 });
    expect(pressPoint(corner, { x: 306, y: -6 })).toEqual({ x: 906, y: 500 });
  });
});

describe("lineToViewEdge", () => {
  // Shows x 100..399 and y 200..599 of the board.
  const view = viewAt(BOARD, SPACE, { x: 100, y: 200 });

  it("runs to the side the pointer goes toward", () => {
    expect(lineToViewEdge(view, { x: 150, y: 300 }, { x: 10, y: 0 })).toEqual({
      x: 399,
      y: 300,
    });
    expect(lineToViewEdge(view, { x: 150, y: 300 }, { x: -1, y: 0 })).toEqual({
      x: 100,
      y: 300,
    });
    expect(lineToViewEdge(view, { x: 150, y: 300 }, { x: 0, y: 2 })).toEqual({
      x: 150,
      y: 599,
    });
  });

  it("stops at the nearer edge of a slanting line", () => {
    // 50 px to the left edge, 100 px to the top: the left comes first.
    expect(lineToViewEdge(view, { x: 150, y: 300 }, { x: -1, y: -1 })).toEqual({
      x: 100,
      y: 250,
    });
  });

  it("is the press itself with no way, or at the edge it heads past", () => {
    expect(lineToViewEdge(view, { x: 150, y: 300 }, { x: 0, y: 0 })).toEqual({
      x: 150,
      y: 300,
    });
    expect(lineToViewEdge(view, { x: 100, y: 300 }, { x: -3, y: 1 })).toEqual({
      x: 100,
      y: 300,
    });
  });
});

describe("resizedAbout", () => {
  it("keeps what is under the pointer there, in and back out", () => {
    const start = viewAt(BOARD, SPACE, { x: 300, y: 250 });
    const at = { x: 100, y: 200 };
    const before = toBoard(start, at);
    // A size no round zoom gives, as a whole-number tile does.
    const board = { w: 1337, h: 1337 };
    const zoomed = resizedAbout(start, board, SPACE, at);
    const after = toBoard(zoomed, at);
    expect(Math.abs(after.x - (before.x * 1337) / 900)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(after.y - (before.y * 1337) / 900)).toBeLessThanOrEqual(0.5);
    const back = resizedAbout(zoomed, BOARD, SPACE, at);
    expect(Math.abs(back.origin.x - start.origin.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.origin.y - start.origin.y)).toBeLessThanOrEqual(1);
  });

  it("moves with a pinch whose middle moves", () => {
    const start = viewAt(BOARD, SPACE, { x: 300, y: 250 });
    const moved = resizedAbout(
      start,
      BOARD,
      SPACE,
      { x: 100, y: 200 },
      { x: 130, y: 190 },
    );
    expect(moved.origin).toEqual({ x: 270, y: 260 });
  });

  it("comes back to the whole board at the fitted size", () => {
    const start = viewAt(BOARD, SPACE, { x: 600, y: 500 });
    expect(resizedAbout(start, FITTED, SPACE, { x: 10, y: 10 })).toEqual(
      viewAt(FITTED, SPACE, { x: 0, y: 0 }),
    );
  });
});

describe("drawnPart", () => {
  it("holds a quarter of the view past it on each side", () => {
    expect(drawnPart(viewAt(BOARD, SPACE, { x: 300, y: 250 }))).toEqual({
      x: 225,
      y: 150,
      w: 450,
      h: 600,
    });
  });

  it("stops at the board's edges, and is the whole of a fitted board", () => {
    expect(drawnPart(viewAt(BOARD, SPACE, { x: 0, y: 500 }))).toEqual({
      x: 0,
      y: 400,
      w: 375,
      h: 500,
    });
    expect(drawnPart(viewAt(FITTED, SPACE, { x: 0, y: 0 }))).toEqual({
      x: 0,
      y: 0,
      ...FITTED,
    });
  });
});

describe("outrunsDrawn", () => {
  const view = viewAt(BOARD, SPACE, { x: 300, y: 250 });
  const moved = (x: number, y: number) => ({ scale: 1, x, y });

  it("leaves the first half of the margin to the gesture, on every side", () => {
    expect(outrunsDrawn(view, AT_REST)).toBe(false);
    for (const [x, y] of [
      [37, 0],
      [-37, 0],
      [0, 50],
      [0, -50],
    ])
      expect(outrunsDrawn(view, moved(x, y))).toBe(false);
    for (const [x, y] of [
      [38, 0],
      [-38, 0],
      [0, 51],
      [0, -51],
    ])
      expect(outrunsDrawn(view, moved(x, y))).toBe(true);
  });

  it("never asks for more past the board's edge", () => {
    const corner = viewAt(BOARD, SPACE, { x: 0, y: 0 });
    expect(outrunsDrawn(corner, moved(300, 300))).toBe(false);
  });

  it("asks for a redraw once the zoom is a quarter off", () => {
    const scaled = (scale: number) =>
      gestured(view, AT_REST, scale, { x: SPACE.w / 2, y: SPACE.h / 2 });
    expect(outrunsDrawn(view, scaled(1.2))).toBe(false);
    expect(outrunsDrawn(view, scaled(1.3))).toBe(true);
    expect(outrunsDrawn(view, scaled(1 / 1.3))).toBe(true);
  });
});

describe("gestured", () => {
  const view = viewAt(BOARD, SPACE, { x: 300, y: 250 });
  const at = { x: 100, y: 200 };

  it("moves the canvas with the fingers", () => {
    expect(gestured(view, AT_REST, 1, at, { x: 40, y: -30 })).toEqual({
      scale: 1,
      x: 40,
      y: -30,
    });
  });

  it("keeps the point under the pointer there, over several frames", () => {
    let preview = AT_REST;
    for (let i = 0; i < 5; i++) preview = gestured(view, preview, 1.1, at);
    const shown = previewed(preview, at);
    expect(preview.scale).toBeCloseTo(1.1 ** 5);
    expect(shown.x).toBeCloseTo(at.x);
    expect(shown.y).toBeCloseTo(at.y);
  });

  it("never shows bare space past the board's edge", () => {
    const far = gestured(view, AT_REST, 1, at, { x: 5000, y: -5000 });
    expect(far).toEqual({ scale: 1, x: 300, y: -250 });
  });

  it("centers a board it makes smaller than the canvas", () => {
    const small = gestured(view, AT_REST, 0.3, at);
    // The 900 px board shows 270 px wide and high, in 300 by 400.
    expect(small.x - small.scale * view.origin.x).toBeCloseTo(15);
    expect(small.y - small.scale * view.origin.y).toBeCloseTo(65);
  });

  it("settles into the view it showed", () => {
    const preview = gestured(view, AT_REST, 1.5, at, { x: 20, y: 10 });
    const board = { w: 1350, h: 1350 };
    const settled = resizedAbout(view, board, SPACE, at, previewed(preview, at));
    expect(settled.origin.x).toBeCloseTo(1.5 * view.origin.x - preview.x, 0);
    expect(settled.origin.y).toBeCloseTo(1.5 * view.origin.y - preview.y, 0);
  });
});

describe("remaining", () => {
  it("shows the new drawing where the gesture had the old one", () => {
    const settled = { scale: 1.5, x: -40, y: 25 };
    const now = { scale: 2.4, x: -130, y: 10 };
    // The new canvas is 60 by 20 larger, about the same middle.
    const shift = { x: 30, y: 10 };
    const left = remaining(now, settled, shift);
    for (const at of [
      { x: 0, y: 0 },
      { x: 120, y: 310 },
    ]) {
      const drawn = previewed(settled, at);
      const onNew = { x: drawn.x + shift.x, y: drawn.y + shift.y };
      const shown = previewed(left, onNew);
      const wanted = previewed(now, at);
      expect(shown.x).toBeCloseTo(wanted.x + shift.x);
      expect(shown.y).toBeCloseTo(wanted.y + shift.y);
    }
  });

  it("is nothing for a gesture that did not go on", () => {
    const settled = { scale: 1.5, x: -40, y: 25 };
    expect(remaining(settled, settled, { x: 30, y: 10 })).toEqual(AT_REST);
  });
});

describe("middleOf", () => {
  it("leaves a box that fits and cuts any other down about its middle", () => {
    const fits = { x: 10, y: 20, w: 290, h: 390 };
    expect(middleOf(fits, SPACE)).toEqual(fits);
    expect(middleOf({ x: 100, y: 100, w: 650, h: 100 }, SPACE)).toEqual({
      x: 350,
      y: 100,
      w: 150,
      h: 100,
    });
  });
});

describe("togetherOrFirst", () => {
  const first = { x: 500, y: 100, w: 40, h: 40 };

  it("shows every box where they fit together", () => {
    const near = { x: 300, y: 300, w: 20, h: 20 };
    expect(togetherOrFirst([first, near], SPACE)).toEqual({
      x: 300,
      y: 100,
      w: 240,
      h: 220,
    });
  });

  it("shows the first where they do not, or nothing for none", () => {
    const far = { x: 100, y: 120, w: 20, h: 20 };
    expect(togetherOrFirst([first, far], SPACE)).toBe(first);
    expect(togetherOrFirst([], SPACE)).toBeNull();
  });
});

describe("panToShow", () => {
  const view = viewAt(BOARD, SPACE, { x: 300, y: 250 });

  it("moves nothing for a box in view, even against the edge", () => {
    expect(panToShow(view, { x: 300, y: 250, w: 30, h: 30 }, 10)).toBe(view);
    expect(panToShow(view, { x: 570, y: 620, w: 30, h: 30 }, 10)).toBe(view);
  });

  it("pans only as far as the box and its margin, on each side", () => {
    const show = (x: number, y: number) =>
      panToShow(view, { x, y, w: 30, h: 30 }, 10).origin;
    expect(show(280, 300)).toEqual({ x: 270, y: 250 });
    expect(show(590, 300)).toEqual({ x: 330, y: 250 });
    expect(show(400, 230)).toEqual({ x: 300, y: 220 });
    expect(show(400, 640)).toEqual({ x: 300, y: 280 });
  });

  it("stops at the board's edge where the margin would pass it", () => {
    expect(panToShow(view, { x: 0, y: 870, w: 30, h: 30 }, 10).origin).toEqual({
      x: 0,
      y: 500,
    });
  });

  it("shows a box larger than the view from its top left", () => {
    const origin = panToShow(view, { x: 100, y: 120, w: 500, h: 500 }, 10).origin;
    expect(origin).toEqual({ x: 100, y: 120 });
  });

  it("gives the margin up rather than the box", () => {
    const box = { x: 0, y: 300, w: 296, h: 30 };
    const { origin, canvas } = panToShow(view, box, 10);
    expect(origin.x).toBeLessThanOrEqual(box.x);
    expect(origin.x + canvas.w).toBeGreaterThanOrEqual(box.x + box.w);
  });
});
