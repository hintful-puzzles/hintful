// The half-grid edge geometry's contract, pinned directly so a change to it
// fails here, naming the rule it broke, rather than only as a moved snapshot
// in a game that aims at edges through it.
import { describe, expect, it } from "vitest";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  newCursor,
} from "../input/pointer.ts";
import {
  type BorderGridSize,
  type BorderGridUi,
  borderGridGeometry,
  outOfBounds,
} from "./border-grid.ts";

const TS = 32;
const grid = (w: number, h: number): BorderGridSize => ({ w, h });
const geometry = borderGridGeometry<BorderGridSize, { tileSize: number }>();
/** The edge a press at `(px, py)` aims at. */
const pointerEdge = (s: BorderGridSize, px: number, py: number, ts: number) =>
  geometry.pointerTarget(s, { tileSize: ts }, { x: px, y: py }, ui());
const ui = (x = 1, y = 1, show = false): BorderGridUi => ({
  cursor: newCursor(x, y, show),
});

/** Center of the edge between cell (x,y) and its neighbor in direction dir. */
const edgeMidpoint = (x: number, y: number, dir: number) => {
  const m = Math.floor(TS / 2);
  const cx = m + x * TS + TS / 2;
  const cy = m + y * TS + TS / 2;
  const dx = [0, +1, 0, -1][dir] * (TS / 2 - 2);
  const dy = [-1, 0, +1, 0][dir] * (TS / 2 - 2);
  return { x: Math.round(cx + dx), y: Math.round(cy + dy) };
};

describe("outOfBounds", () => {
  it("is out past any of the four sides, and in on every square", () => {
    for (const [x, y] of [
      [-1, 0],
      [3, 0],
      [0, -1],
      [0, 2],
    ])
      expect(outOfBounds(x, y, 3, 2), `${x},${y}`).toBe(true);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 3; x++) expect(outOfBounds(x, y, 3, 2)).toBe(false);
  });
});

describe("pointerEdge", () => {
  it("names the interior edge nearest the press", () => {
    const p = edgeMidpoint(1, 1, 1); // right edge of the center cell
    expect(pointerEdge(grid(3, 3), p.x, p.y, TS)).toEqual({ x: 1, y: 1, dir: 1 });
  });

  it("returns null outside the grid", () => {
    expect(pointerEdge(grid(3, 3), -50, -50, TS)).toBeNull();
  });

  it("breaks the tie toward the down edge at an exact tile center", () => {
    // Not a rejection. At the exact center both axes are equidistant, and
    // `square-edges.ts` gives a tie to the vertical side, below on a zero
    // offset. Pinned because a center click is a genuinely
    // reachable input (a precise click, or a synthetic tap at a tile's midpoint)
    // and the alternative — resolving to nothing — would put a dead zone in the
    // middle of every tile.
    const m = Math.floor(TS / 2);
    const center = { x: m + TS + TS / 2, y: m + TS + TS / 2 };
    expect(pointerEdge(grid(3, 3), center.x, center.y, TS)).toEqual({
      x: 1,
      y: 1,
      dir: 2,
    });
  });

  it("returns null on a rim edge, which has no second cell to pair with", () => {
    const p = edgeMidpoint(0, 0, 0); // top edge of the top-left cell
    expect(pointerEdge(grid(3, 3), p.x, p.y, TS)).toBeNull();
  });
});

describe("borderGridGeometry", () => {
  it("the cursor names an edge on a half-cell, and nothing on a corner or center", () => {
    const s = grid(3, 3);
    expect(geometry.cursorTarget(s, ui(2, 3))).toEqual({ x: 1, y: 1, dir: 3 });
    expect(geometry.cursorTarget(s, ui(3, 2))).toEqual({ x: 1, y: 1, dir: 0 });
    expect(geometry.cursorTarget(s, ui(3, 3))).toBeNull();
    expect(geometry.cursorTarget(s, ui(2, 2))).toBeNull();
  });

  it("parking puts the cursor on the edge a press named", () => {
    const u = ui();
    geometry.parkCursor(u, { x: 1, y: 1, dir: 1 });
    // Half-cell coordinates: the edge right of cell (1,1) is at x = 2*1+1+1 = 4.
    expect(u.cursor).toMatchObject({ x: 4, y: 3 });
    expect(geometry.cursorTarget(grid(3, 3), u)).toEqual({ x: 2, y: 1, dir: 3 });
  });

  // Both axes, and both ends of each: a walk along one axis alone leaves the
  // other axis's clamp — the same line — unasserted.
  it.each([
    ["up", CURSOR_UP, "y", 1],
    ["down", CURSOR_DOWN, "y", 5],
    ["left", CURSOR_LEFT, "x", 1],
    ["right", CURSOR_RIGHT, "x", 5],
  ] as const)(
    "keeps the cursor inside the grid walking %s",
    (_name, key, axis, limit) => {
      // Half-cell coordinates on a 3×3 board run 1..2*3-1 = 1..5.
      const s = grid(3, 3);
      const u = ui(3, 3, true);
      for (let i = 0; i < 10; i++) geometry.moveCursor(s, u, key);
      expect(u.cursor[axis]).toBe(limit);
      // The other axis did not drift while this one was clamped.
      expect(u.cursor[axis === "x" ? "y" : "x"]).toBe(3);
    },
  );
});
