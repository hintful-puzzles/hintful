/**
 * A planning game's paths, each drawn as one line through its cells in order,
 * with its head at the end: the cursor, the win flash and the hint's marks. A
 * path that leaves is followed along its own line and straight on from its
 * head, until all of it is past the canvas. Undo brings it back the same way.
 *
 * Each path the player has marked as waiting has a knot on its head's cell. A
 * mark's line is drawn only for the paths the player is at, a hint and a
 * mistake, since every mark's would cover a large board.
 *
 * How a path itself looks, at rest or on its way, is its art's
 * (`path-art.ts`).
 */

import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { stepMarks } from "../contract/hint-words.ts";
import type { Point, Rect, Size } from "../contract/types.ts";
import { drawMoveArrow, drawRectCorners } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawMarkSides, type MarkBand } from "../render/hint-mark.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  artOf,
  COL_GRID,
  COL_HELD,
  COL_SURFACE,
  COL_WAIT,
  paintCross,
} from "./path-art.ts";
import { type PathLayers, pathCells, WAY_STEPS } from "./paths.ts";
import { pieceMarks, pieceTones } from "./pieces.ts";
import { border, type PositionDrawState } from "./render.ts";
import { WAIT, type Wait } from "./waits.ts";

/** What a board of paths draws. */
export interface PathsDraw {
  readonly paths: PathLayers;
  /** Whether each path is a thread stitched into cloth. */
  readonly stitched?: boolean;
  /** The layer that is 1 on the head of the path that lost the board. */
  readonly lost?: string;
}

/** How long a path takes to leave. */
export const LEAVE_TIME = 0.4;

/** The cache has a tile for each cell, and one for each part of the border
 * beside a cell or a corner, which a path that leaves goes over. */
export const newPathsDrawState = (
  { w, h }: Size,
  tileSize: number,
): PositionDrawState => ({
  tileSize,
  tiles: new TileCache((w + 2) * (h + 2)),
  lines: new Array<string>((w + 2) * (h + 2)).fill(""),
});

/** The cache key of a tile that a moving path may be over. No other key is
 * negative, so the first settled frame paints the tile again. */
const MOVING = -2;

/** A path as it moves: its cells from its tail, and the way its head points. */
interface Route {
  readonly cells: readonly Point[];
  readonly way: Point;
  /** How many cells are between its head and the edge. */
  readonly ahead: number;
  /** How far along the route its tail is, in cells. */
  readonly gone: number;
}

/** How far past the last cell's middle a tail goes to be out of sight: over
 * the half cell left, the border's half cell, and half a cell to spare. */
const PAST = 1.5;

/** The paths that only one of `was` and `now` holds, each `progress` of its
 * way out if it leaves, and as far from it if it comes back. */
function movingPaths(
  layers: PathLayers,
  was: Layers,
  now: Layers,
  { w, h }: Size,
  progress: number,
): ReadonlyMap<number, Route> {
  const moving = new Map<number, Route>();
  if (was === now) return moving;
  const before = pathCells(layers, was, w);
  const after = pathCells(layers, now, w);
  const add = (
    from: typeof before,
    other: typeof before,
    position: Layers,
    out: number,
  ): void => {
    for (const [path, line] of from) {
      if (other.has(path)) continue;
      const cells = line.map((c) => ({ x: c % w, y: Math.floor(c / w) }));
      const head = cells[cells.length - 1];
      const way = WAY_STEPS[position[layers.way][line[line.length - 1]]];
      const ahead =
        way.x !== 0
          ? way.x < 0
            ? head.x
            : w - 1 - head.x
          : way.y < 0
            ? head.y
            : h - 1 - head.y;
      moving.set(path, {
        cells,
        way,
        ahead,
        gone: out * (cells.length - 1 + ahead + PAST),
      });
    }
  };
  add(before, after, was, progress);
  add(after, before, now, 1 - progress);
  return moving;
}

/** The points of `route`, in cells, that its path is drawn through: its tail,
 * each cell's middle it still goes through, and its head. */
function stretch({ cells, way, gone }: Route): Point[] {
  const last = cells.length - 1;
  const at = (along: number): Point => {
    if (along >= last) {
      const past = along - last;
      return { x: cells[last].x + past * way.x, y: cells[last].y + past * way.y };
    }
    const from = cells[Math.floor(along)];
    const to = cells[Math.floor(along) + 1];
    const part = along % 1;
    return {
      x: from.x + part * (to.x - from.x),
      y: from.y + part * (to.y - from.y),
    };
  };
  return [at(gone), ...cells.slice(Math.floor(gone) + 1), at(gone + last)];
}

/** A mark's line, from the middle of one cell to that of another. */
interface WaitLine {
  readonly key: string;
  readonly from: Point;
  readonly to: Point;
  readonly color: number;
}

/** The line of each mark in `shown`, a list for each color, between paths that
 * `cells` holds. A mark in two lists is in the later one's color. A line goes
 * to the nearest cell of the path waited on, and never by the way out, which
 * would show whether the mark is so. */
function waitLines(
  cells: ReadonlyMap<number, readonly number[]>,
  shown: readonly (readonly [color: number, marks: readonly Wait[]])[],
  w: number,
): readonly WaitLine[] {
  const at = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const lines = new Map<string, WaitLine>();
  for (const [color, marks] of shown)
    for (const m of marks) {
      const waiting = cells.get(m.wait);
      const on = cells.get(m.on);
      if (waiting === undefined || on === undefined) continue;
      const from = at(waiting[waiting.length - 1]);
      const far = (p: Point): number => Math.hypot(p.x - from.x, p.y - from.y);
      const to = on.map(at).reduce((best, p) => (far(p) < far(best) ? p : best));
      const name = WAIT.key(m);
      lines.set(name, { key: `${name}:${color}`, from, to, color });
    }
  return [...lines.values()];
}

/** Whether the line comes within `reach` of the cell `(x, y)`, in cells. */
function crosses({ from, to }: WaitLine, x: number, y: number, reach: number): boolean {
  let first = 0;
  let last = 1;
  for (const [start, end, middle] of [
    [from.x, to.x, x],
    [from.y, to.y, y],
  ]) {
    const low = middle - 0.5 - reach - start;
    const high = middle + 0.5 + reach - start;
    const run = end - start;
    if (run === 0) {
      if (low > 0 || high < 0) return false;
      continue;
    }
    first = Math.max(first, Math.min(low / run, high / run));
    last = Math.min(last, Math.max(low / run, high / run));
  }
  return first <= last;
}

/** The path held for a mark, and the paths whose marks' lines are drawn: those
 * the player has picked, is pressing or is at with the cursor. */
function askedAbout(
  { cursor, picked = null, pressed = null }: PositionUi,
  numbers: ArrayLike<number>,
  w: number,
) {
  return {
    held: pressed?.dragged ? pressed.path : picked,
    near: new Set([
      picked,
      pressed?.path,
      cursor?.visible ? numbers[cursor.y * w + cursor.x] : null,
    ]),
  };
}

/** Paint the part of the border at `box`, beside the cell or corner at `at`. */
function paintMargin(dr: GameDrawing, box: Rect, at: Point, { w, h }: Size): void {
  dr.drawRect(box, COL_BACKGROUND);
  // Each cell draws the grid on its top and left, so the last ones' other
  // sides are here.
  if (at.x === w && at.y >= 0 && at.y < h) dr.drawRect({ ...box, w: 1 }, COL_GRID);
  if (at.y === h && at.x >= 0 && at.x < w) dr.drawRect({ ...box, h: 1 }, COL_GRID);
}

/** Paint the board of paths `draw` describes. */
export function redrawPaths<P extends Layers, B, M>(
  { paths: layers, stitched = false, lost }: PathsDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
): void {
  const { prev, state, ui, animTime, flash, hint, mistakes = [] } = frame;
  // A dead end's outline shows where no hint does.
  const marked = hint ?? frame.deadEnd;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = border(ts);
  const { position } = state;
  const numbers = position[layers.paths];

  const progress = Math.max(0, Math.min(1, animTime / LEAVE_TIME));
  const moving = movingPaths(
    layers,
    prev?.position ?? position,
    position,
    { w, h },
    progress,
  );
  const tileOf = (x: number, y: number): number => (y + 1) * (w + 2) + x + 1;
  const crossed = new Set<number>();
  for (const { cells, way, ahead } of moving.values()) {
    for (const { x, y } of cells) crossed.add(tileOf(x, y));
    const head = cells[cells.length - 1];
    for (let k = 1; k <= ahead + 1; k++)
      crossed.add(tileOf(head.x + k * way.x, head.y + k * way.y));
  }

  /** The way into each cell of a path that is at rest, 0 into its tail. */
  const wayIn = new Int32Array(w * h);
  const resting = new Map(
    [...pathCells(layers, position, w)].filter(([path]) => !moving.has(path)),
  );
  for (const cells of resting.values())
    for (let i = 1; i < cells.length; i++)
      wayIn[cells[i]] = position[layers.way][cells[i - 1]];

  const { held, near } = askedAbout(ui, numbers, w);
  const lines = waitLines(
    resting,
    [
      [COL_WAIT, state.waits.filter((m) => near.has(m.wait) || near.has(m.on))],
      [COL_ERROR, mistakes],
      [COL_HINT_OUTLINE, stepMarks(marked).of("outline", WAIT)],
    ],
    w,
  );
  const art = artOf(stitched);
  const lostAt = lost === undefined ? -1 : position[lost].indexOf(1);
  const caught = lostAt < 0 ? null : numbers[lostAt];
  const waiting = new Set(state.waits.map((m) => m.wait));
  // Half the arrow's head, and a pixel for its soft edge.
  const reach = (Math.max(2, ts / 8) + 1) / ts;
  const shownLines = ds.lines ?? [];

  const { marks, striped, rings } = pieceMarks(marked, numbers, w);
  const tones = pieceTones(numbers, w, flash);
  const boxAt = (x: number, y: number): Rect => ({
    x: x < 0 ? 0 : b + x * ts,
    y: y < 0 ? 0 : b + y * ts,
    w: x < 0 || x >= w ? b : ts,
    h: y < 0 || y >= h ? b : ts,
  });
  const bandAt = (x: number, y: number): MarkBand => ({
    box: boxAt(x, y),
    outer: 0,
    inner: Math.max(2, ts >> 4),
  });
  const half = Math.floor(ts / 2);
  const pixel = ({ x, y }: Point): Point => ({
    x: Math.round(b + x * ts) + half,
    y: Math.round(b + y * ts) + half,
  });

  const painted: Rect[] = [];
  let ringRepainted = false;
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const tile = tileOf(x, y);
      const over = crossed.has(tile);
      const box = boxAt(x, y);
      if (x < 0 || y < 0 || x >= w || y >= h) {
        if (!ds.tiles.changed(tile, over ? MOVING : 0) && !over) continue;
        paintMargin(dr, box, { x, y }, { w, h });
        painted.push(box);
        continue;
      }

      const c = y * w + x;
      const path = moving.has(numbers[c]) ? 0 : numbers[c];
      const way = path === 0 ? 0 : position[layers.way][c];
      const isHead = path !== 0 && position[layers.head][c] === 1;
      const cursor =
        ui.cursor?.visible === true && ui.cursor.x === x && ui.cursor.y === y;
      const stripes = striped.has(c);
      // A path lights as its line, and the cells it is on stay as they are.
      const tone =
        path === 0 ? flash.win(sweepStep(x, y)) : (tones.get(path) ?? WIN_NONE);
      const key =
        way |
        (wayIn[c] << 3) |
        (isHead ? 1 << 6 : 0) |
        (cursor ? 1 << 7 : 0) |
        (stripes ? 1 << 8 : 0) |
        (tone << 9) |
        (marks.packed(x, y) << 11) |
        (isHead && waiting.has(path) ? 1 << 19 : 0) |
        (path !== 0 && path === held ? 1 << 20 : 0) |
        (path !== 0 && path === caught ? 1 << 21 : 0) |
        ((path === 0 ? 0 : art.color(path)) << 22);
      const across = lines.filter((line) => crosses(line, x, y, reach));
      const lineKey = across.map((line) => line.key).join();
      const linesMoved = shownLines[tile] !== lineKey;
      shownLines[tile] = lineKey;
      if (!ds.tiles.changed(tile, over ? MOVING : key) && !over && !linesMoved)
        continue;

      const lit = tone ? winSlot(tone) : null;
      dr.clip(box);
      dr.drawRect(box, COL_GRID);
      dr.drawRect(
        { x: box.x + 1, y: box.y + 1, w: ts - 1, h: ts - 1 },
        path === 0 && lit !== null ? lit : COL_SURFACE,
      );
      if (path !== 0 || lit === null) art.ground(dr, box);
      // Under the path, which stays whole.
      if (stripes) dr.drawHatch(box, hatchPeriod(ts));
      if (path !== 0) {
        const from = WAY_STEPS[wayIn[c]];
        const to = WAY_STEPS[isHead ? 0 : way];
        // To the middles of the cells beside it, and clipped, so the line
        // goes over the cell's sides with no end there.
        const line = [
          { x: x - from.x, y: y - from.y },
          { x, y },
          { x: x + to.x, y: y + to.y },
        ];
        const head = isHead ? WAY_STEPS[way] : null;
        const said = path === caught ? COL_ERROR : path === held ? COL_HELD : null;
        art.rest(dr, ts, line.map(pixel), head, lit ?? said ?? art.color(path), lit);
        if (c === lostAt) paintCross(dr, ts, pixel({ x, y }));
        if (isHead && waiting.has(path))
          dr.drawCircle(
            pixel({ x, y }),
            Math.max(2, Math.round(ts / 6)),
            COL_WAIT,
            COL_SURFACE,
          );
      }
      // Over every path it crosses, which would cut it up.
      for (const { from, to, color } of across)
        drawMoveArrow(dr, ts, pixel(from), pixel(to), color);
      const band = bandAt(x, y);
      drawMarkSides(dr, band, marks.evidenceSides(x, y), COL_HINT_OUTLINE);
      if (cursor)
        drawRectCorners(
          dr,
          box.x + half,
          box.y + half,
          Math.max(2, half - band.inner - 1),
          COL_CURSOR,
          1 + Math.floor(ts / 24),
        );
      dr.unclip();
      painted.push(box);
      if (marks.targetSides(x, y)) ringRepainted = true;
    }

  // Over every tile they cross, which are all painted on each of their frames.
  for (const [path, route] of moving)
    art.moving(dr, ts, stretch(route).map(pixel), route.way, art.color(path));
  if (ringRepainted) rings(dr, bandAt);
  for (const box of painted) dr.drawUpdate(box);
}
