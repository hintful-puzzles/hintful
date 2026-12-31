/**
 * Where a board on a tiling lies on its canvas, which its drawing and its
 * input both read, and the sizes drawn on its grid.
 */

import { clamp } from "../../board/clamp.ts";
import { type Grid, gridFindIncenter } from "../../board/grid/index.ts";
import { segDist2 } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { pencilIndicatorReach } from "../../render/pencil-indicator.ts";
import type { FillBoard } from "../board.ts";

export const dotRadius = (ts: number): number => clamp((ts * 2.5) / 32, 1, 3);
export const lineThickness = (ts: number): number => clamp((ts * 3) / 32, 1, 3);
export const faintThickness = (ts: number): number => clamp(ts / 24, 0.5, 1.5);

/** The gutter round the board, wide enough for what is drawn on a dot or an
 * edge of the rim, in whole pixels so every coordinate is one. */
export function tilingBorder(ts: number): number {
  const cursorDisc = clamp(2 * dotRadius(ts) + 2, 4, 9);
  const cornerNote = 0.45 * ts + 6;
  return Math.ceil(
    Math.max(dotRadius(ts), cursorDisc, cornerNote, pencilIndicatorReach(ts)),
  );
}

/** Where the grid's point `(x, y)` lies on the canvas. */
export function tilingPoint(g: Grid, ts: number, x: number, y: number): Point {
  const border = tilingBorder(ts);
  return {
    x: Math.round(((x - g.lowestX) * ts) / g.tileSize) + border,
    y: Math.round(((y - g.lowestY) * ts) / g.tileSize) + border,
  };
}

/** The grid point under pixel `p`, the other way from {@link tilingPoint}. */
export function tilingGridPoint(g: Grid, ts: number, p: Point): Point {
  const border = tilingBorder(ts);
  // Truncated as upstream's integer division: grid coordinates are negative
  // on several tilings, and in the margin, where rounding down would differ.
  return {
    x: Math.trunc(((p.x - border) * g.tileSize) / ts) + g.lowestX,
    y: Math.trunc(((p.y - border) * g.tileSize) / ts) + g.lowestY,
  };
}

/** The middle of a face, where what is on it is drawn, and how far its nearest
 * edge is, in the grid's own units. */
export interface FaceMiddle extends Point {
  readonly r: number;
}

const middles = new WeakMap<Grid, FaceMiddle[]>();

export function faceMiddles(g: Grid): readonly FaceMiddle[] {
  const kept = middles.get(g);
  if (kept !== undefined) return kept;
  const made = g.faces.map((f): FaceMiddle => {
    gridFindIncenter(f);
    const at = { x: f.ix, y: f.iy };
    const r = Math.min(
      ...f.edges.flatMap((e) =>
        e === null ? [] : [Math.sqrt(segDist2(at, e.dot1, e.dot2))],
      ),
    );
    return { ...at, r };
  });
  middles.set(g, made);
  return made;
}

/** How much of the way from a face's middle to its nearest edge a press on the
 * face reaches; past it the press is the edge's. */
const FACE_REACH = 0.55;

/** The face whose middle the grid point `p` is near, or `null`. */
export function faceNear(g: Grid, p: Point): number | null {
  const f = faceMiddles(g).findIndex(
    ({ x, y, r }) => Math.hypot(p.x - x, p.y - y) <= FACE_REACH * r,
  );
  return f < 0 ? null : f;
}

/** The tiling `b` lies on. */
export const tilingOf = (b: FillBoard): Grid => need(b.tiling, "a board's tiling");
