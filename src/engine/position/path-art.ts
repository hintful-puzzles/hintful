/**
 * How a planning game's paths look, in the two arts a description may pick:
 * a plain line with an arrow's head, or a thread stitched into woven cloth
 * with a needle. Where each is drawn, and what is marked on it, is
 * `path-draw.ts`'s.
 */

import { REGION_LINES } from "../color/colors.ts";
import {
  cellSurface,
  givenSurface,
  HELD,
  INK,
  pencilColor,
  surfaceGrid,
} from "../color/palette.ts";
import { COL_ERROR, FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { Color, Point, Rect } from "../contract/types.ts";

export const COL_SURFACE = FIRST_GAME_SLOT;
export const COL_GRID = FIRST_GAME_SLOT + 1;
export const COL_PATH = FIRST_GAME_SLOT + 2;
/** The player's marks: the knots, and the lines of the paths they are at. */
export const COL_WAIT = FIRST_GAME_SLOT + 3;
/** A path picked, or dragged from, to be marked as waiting. */
export const COL_HELD = FIRST_GAME_SLOT + 4;
const COL_WEAVE = FIRST_GAME_SLOT + 5;
/** The first of the threads' colors, which tell apart threads side by side
 * and mean nothing else. */
export const COL_THREAD = FIRST_GAME_SLOT + 6;

export function pathsColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_SURFACE] = cellSurface(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_PATH] = INK;
  out[COL_WAIT] = pencilColor(background);
  out[COL_HELD] = HELD;
  out[COL_WEAVE] = givenSurface(background);
  for (const [k, color] of REGION_LINES.entries()) out[COL_THREAD + k] = color;
  return out;
}

/** How a path, and the cells under it, are drawn. A line is in pixels, from
 * the path's tail. */
interface PathArt {
  /** The color of a path with nothing to say. It goes by the path's number,
   * which the path keeps as others leave. */
  color(path: number): number;
  /** What is on the surface of the cell at `box`, under any path. */
  ground(dr: GameDrawing, box: Rect): void;
  /** A path at rest in the cell whose middle is the second point of `line`,
   * the others its neighbors' middles, or its own at an end. `head` is the
   * way its head points, if it is here. `lit` is the win flash's color. */
  rest(
    dr: GameDrawing,
    ts: number,
    line: readonly Point[],
    head: Point | null,
    color: number,
    lit: number | null,
  ): void;
  /** A path on its way, its head at the end of `line`. */
  moving(
    dr: GameDrawing,
    ts: number,
    line: readonly Point[],
    way: Point,
    color: number,
  ): void;
}

const LINES: PathArt = {
  color: () => COL_PATH,
  ground: () => {},
  rest: paintPath,
  moving: paintPath,
};

const STITCHES: PathArt = {
  color: (path) => COL_THREAD + (path % REGION_LINES.length),
  ground: paintWeave,
  rest: (dr, ts, line, head, color, lit) =>
    paintStitches(dr, ts, line, head, color, lit ?? COL_PATH),
  moving: paintThread,
};

export const artOf = (stitched: boolean): PathArt => (stitched ? STITCHES : LINES);

/** `line` without the points it goes straight through or stays at, so each
 * straight run is one stroke. */
function corners(line: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of line) {
    const last = out[out.length - 1];
    if (last !== undefined && last.x === p.x && last.y === p.y) continue;
    const before = out[out.length - 2];
    const straight =
      before !== undefined &&
      ((before.x === last.x && last.x === p.x) ||
        (before.y === last.y && last.y === p.y));
    if (straight) out.pop();
    out.push(p);
  }
  return out;
}

/** A path's line through `line`, in pixels from its tail's end, with its head
 * at the end of it pointing `head`, or no head where that end is not the
 * path's. All of it is less than a cell wide, so it stays on its route. */
function paintPath(
  dr: GameDrawing,
  ts: number,
  line: readonly Point[],
  head: Point | null,
  color: number,
): void {
  const thick = Math.max(2, Math.round(ts / 5));
  const end = line[line.length - 1];
  const past = (d: number, way: Point): Point => ({
    x: end.x + d * way.x,
    y: end.y + d * way.y,
  });
  // The head starts clear of a line that turns in its cell, which would cover
  // one side of it.
  const neck = Math.ceil(thick / 2) + 1;
  const turns = corners(head === null ? line : [...line, past(neck, head)]);
  for (let i = 1; i < turns.length; i++)
    dr.drawLine(turns[i - 1], turns[i], color, thick);
  if (head === null) return;
  const { x, y } = past(neck, head);
  const side = Math.round(ts * 0.28);
  dr.drawPolygon(
    [
      past(Math.floor(ts * 0.46), head),
      { x: x - head.y * side, y: y + head.x * side },
      { x: x + head.y * side, y: y - head.x * side },
    ],
    color,
    color,
  );
}

/** The cloth of the cell at `box`: threads over and under each other, or
 * plain where the cell is too small to show them. */
function paintWeave(dr: GameDrawing, box: Rect): void {
  const step = Math.floor(box.w / 6);
  if (step < 6) return;
  for (let row = 0; row < 6; row++)
    for (let col = row % 2; col < 6; col += 2)
      dr.drawRect(
        {
          x: box.x + 1 + col * step,
          y: box.y + 1 + row * step + (step >> 1),
          w: step,
          h: 1,
        },
        COL_WEAVE,
      );
}

/** The cross on the head of the path that lost the board. */
export function paintCross(dr: GameDrawing, ts: number, { x, y }: Point): void {
  const r = Math.round(ts * 0.3);
  const thick = Math.max(2, Math.round(ts / 10));
  dr.drawLine({ x: x - r, y: y - r }, { x: x + r, y: y + r }, COL_ERROR, thick);
  dr.drawLine({ x: x - r, y: y + r }, { x: x + r, y: y - r }, COL_ERROR, thick);
}

/** A needle from the end of a thread at `end`, its point the way `way`. Its
 * eye is at its wide end, which is what says which way it points. */
function paintNeedle(
  dr: GameDrawing,
  ts: number,
  end: Point,
  way: Point,
  color: number,
): void {
  const at = (along: number, side: number): Point => ({
    x: end.x + Math.round(ts * along) * way.x - Math.round(ts * side) * way.y,
    y: end.y + Math.round(ts * along) * way.y + Math.round(ts * side) * way.x,
  });
  dr.drawPolygon(
    [at(0.46, 0), at(0, 0.17), at(-0.16, 0.1), at(-0.16, -0.1), at(0, -0.17)],
    color,
    color,
  );
  if (ts >= 24) dr.drawCircle(at(-0.02, 0), Math.round(ts / 16), COL_SURFACE, color);
}

/** A thread drawn whole through `line`, in pixels, with its needle. */
function paintThread(
  dr: GameDrawing,
  ts: number,
  line: readonly Point[],
  way: Point,
  color: number,
): void {
  const turns = corners(line);
  const thick = Math.max(2, Math.round(ts / 8));
  for (let i = 1; i < turns.length; i++)
    dr.drawLine(turns[i - 1], turns[i], color, thick);
  paintNeedle(dr, ts, line[line.length - 1], way, COL_PATH);
}

/** A thread at rest in the cell whose middle is the second point of `line`:
 * a thin line where it is under the cloth, and a stitch over each side of the
 * cell it crosses, which ends short of the middles of both cells. */
function paintStitches(
  dr: GameDrawing,
  ts: number,
  line: readonly Point[],
  head: Point | null,
  color: number,
  needle: number,
): void {
  const middle = line[1];
  const under = Math.max(1, Math.round(ts / 16));
  const over = Math.max(2, Math.round(ts / 5));
  for (const beside of [line[0], line[2]]) {
    if (beside.x === middle.x && beside.y === middle.y) continue;
    dr.drawLine(middle, beside, color, under);
    const part = (share: number): Point => ({
      x: Math.round(middle.x + share * (beside.x - middle.x)),
      y: Math.round(middle.y + share * (beside.y - middle.y)),
    });
    dr.drawLine(part(0.24), part(0.76), color, over);
  }
  if (head !== null) paintNeedle(dr, ts, middle, head, needle);
}
