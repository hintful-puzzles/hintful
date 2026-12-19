/**
 * A planning game's paths, each drawn as one line through its cells in order,
 * with its head at the end: the cursor, the win flash and the hint's marks. A
 * path that leaves is followed along its own line and straight on from its
 * head, until all of it is past the canvas. Undo brings it back the same way.
 *
 * Each path the player has marked as waiting has a knot on its head's cell,
 * and every mark is the collection's path arrow (`path-arrow.ts`) from that
 * knot onto the path it waits for, since a mark the player cannot see at a
 * glance is no help in planning.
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
import { liveDrag } from "../input/pointer.ts";
import { drawRectCorners } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawMarkSides, type MarkBand } from "../render/hint-mark.ts";
import {
  connection,
  drawConnection,
  type Outline,
  pathHeadWidth,
  type Segment,
  spot,
} from "../render/path-arrow.ts";
import { TileCache } from "../render/tile-cache.ts";
import {
  type Flash,
  sweepStep,
  WIN_NONE,
  type WinTone,
  winSlot,
} from "../render/win-wave.ts";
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

/** How long a move takes to show: the paths of a line, which passed through
 * `via`, leave one after another, all in at most three paths' time. */
export const leaveTime = (via: readonly Layers[]): number =>
  LEAVE_TIME * Math.min(via.length + 1, 3);

/** The positions a frame `animTime` into a move from `prev` to `state` is
 * between, and how far it is from the first: one step of a line at a time,
 * run backwards for an undo, whose line is the later state's. */
function stepOf<P extends Layers>(
  prev: { readonly position: P; readonly via: readonly P[] } | null,
  state: { readonly position: P; readonly via: readonly P[] },
  dir: number,
  animTime: number,
): { readonly was: P; readonly now: P; readonly progress: number } {
  // A frame at rest is no move, whatever line made the state.
  if (prev === null) return { was: state.position, now: state.position, progress: 1 };
  const line = dir < 0 ? [...prev.via].reverse() : state.via;
  const positions = [prev.position, ...line, state.position];
  const each = leaveTime(line) / (positions.length - 1);
  const k = Math.max(0, Math.min(Math.floor(animTime / each), positions.length - 2));
  return {
    was: positions[k],
    now: positions[k + 1],
    progress: Math.max(0, Math.min(1, (animTime - k * each) / each)),
  };
}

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

/** A mark's arrow, where it runs in pixels. */
interface WaitLine {
  readonly key: string;
  readonly segment: Segment;
  readonly color: number;
}

/** The knot on the head of a path that waits, round the middle `at` of the
 * head's cell, in pixels. */
const knotOutline = (ts: number, at: Point) => ({
  disc: { at, r: Math.max(2, Math.round(ts / 6)) },
});

/** The line of `key` in `color` between `from` and `to`, where there is room
 * for one. Its key holds where it runs, so a tile it moves on is painted
 * again. */
function waitLine(
  key: string,
  ts: number,
  from: Outline,
  to: Outline,
  color: number,
): WaitLine | null {
  const segment = connection(ts, from, to);
  if (segment === null) return null;
  const { tail, tip } = segment;
  const where = [tail.x, tail.y, tip.x, tip.y].map(Math.round).join(",");
  return { key: `${key}:${color}:${where}`, segment, color };
}

/** The line of each mark in `shown`, a list for each color, between paths that
 * `cells` holds, cell `c`'s middle at `pixel(c)`, and a path through points
 * outlined by `outline`. A mark in two lists is in the later one's color. A
 * line goes from the waiting head's knot to the nearest point of the path
 * waited on, and never by the way out, which would show whether the mark is
 * so. */
function waitLines(
  cells: ReadonlyMap<number, readonly number[]>,
  shown: readonly (readonly [color: number, marks: readonly Wait[]])[],
  ts: number,
  pixel: (c: number) => Point,
  outline: (points: readonly Point[]) => Outline,
): readonly WaitLine[] {
  const lines = new Map<string, WaitLine>();
  for (const [color, marks] of shown)
    for (const m of marks) {
      const waiting = cells.get(m.wait);
      const on = cells.get(m.on);
      if (waiting === undefined || on === undefined) continue;
      const knot = knotOutline(ts, pixel(waiting[waiting.length - 1]));
      const thread = outline(on.map(pixel));
      const name = WAIT.key(m);
      const line = waitLine(name, ts, knot, thread, color);
      if (line === null) lines.delete(name);
      else lines.set(name, line);
    }
  return [...lines.values()];
}

/** The way out of the path the player holds a press on, and has not dragged
 * from: a line from where its knot is or would be straight on to the edge of
 * the board, `pixel` placing a point given in cells. */
function rayOf(
  { pressed: press = null }: PositionUi,
  resting: ReadonlyMap<number, readonly number[]>,
  way: ArrayLike<number>,
  { w, h }: Size,
  ts: number,
  pixel: (p: Point) => Point,
): readonly WaitLine[] {
  const pressed = liveDrag(press);
  if (pressed === null || pressed.dragged) return [];
  const { path } = pressed.of;
  const cells = resting.get(path);
  if (cells === undefined) return [];
  const head = cells[cells.length - 1];
  const step = WAY_STEPS[way[head]];
  const from = { x: head % w, y: Math.floor(head / w) };
  let to = from;
  while (
    to.x + step.x >= 0 &&
    to.x + step.x < w &&
    to.y + step.y >= 0 &&
    to.y + step.y < h
  )
    to = { x: to.x + step.x, y: to.y + step.y };
  const edge = spot(pixel({ x: to.x + step.x / 2, y: to.y + step.y / 2 }));
  const line = waitLine(
    `ray:${path}`,
    ts,
    knotOutline(ts, pixel(from)),
    edge,
    COL_HELD,
  );
  return line === null ? [] : [line];
}

/** Whether the segment comes within `reach` pixels of `box`. */
function crosses({ tail, tip }: Segment, box: Rect, reach: number): boolean {
  let first = 0;
  let last = 1;
  for (const [start, end, low, size] of [
    [tail.x, tip.x, box.x, box.w],
    [tail.y, tip.y, box.y, box.h],
  ]) {
    const near = low - reach - start;
    const far = low + size + reach - start;
    const run = end - start;
    if (run === 0) {
      if (near > 0 || far < 0) return false;
      continue;
    }
    first = Math.max(first, Math.min(near / run, far / run));
    last = Math.min(last, Math.max(near / run, far / run));
  }
  return first <= last;
}

/** The marks drawn as lines, each list in its color: the player's, the
 * mistakes, the hint's, and the one a drag is aiming. */
function marksShown(
  waits: readonly Wait[],
  mistakes: readonly Wait[],
  marked: Parameters<typeof stepMarks>[0],
  ui: PositionUi,
): readonly (readonly [color: number, marks: readonly Wait[]])[] {
  return [
    [COL_WAIT, waits],
    [COL_ERROR, mistakes],
    [COL_HINT_OUTLINE, stepMarks(marked).of("outline", WAIT)],
    [COL_HELD, aimedMark(ui)],
  ];
}

/** The mark a drag let go where it is would make, or take off. */
function aimedMark({ pressed: press = null }: PositionUi): readonly Wait[] {
  const pressed = liveDrag(press);
  if (pressed === null || pressed.of.aim === null) return [];
  return [{ wait: pressed.of.path, on: pressed.of.aim }];
}

/** The path held for a mark: the one dragged from, or picked. */
function heldPath({ picked = null, pressed: press = null }: PositionUi): number | null {
  const pressed = liveDrag(press);
  return pressed?.dragged ? pressed.of.path : picked;
}

/** Paint the part of the border at `box`, beside the cell or corner at `at`. */
function paintMargin(dr: GameDrawing, box: Rect, at: Point, { w, h }: Size): void {
  dr.drawRect(box, COL_BACKGROUND);
  // Each cell draws the grid on its top and left, so the last ones' other
  // sides are here.
  if (at.x === w && at.y >= 0 && at.y < h) dr.drawRect({ ...box, w: 1 }, COL_GRID);
  if (at.y === h && at.x >= 0 && at.x < w) dr.drawRect({ ...box, h: 1 }, COL_GRID);
}

/** What every tile of one frame of a board of paths is painted from. */
interface PathScene {
  readonly w: number;
  readonly h: number;
  readonly ts: number;
  readonly ui: PositionUi;
  readonly flash: Flash;
  readonly numbers: Layers[string];
  readonly ways: Layers[string];
  readonly heads: Layers[string];
  readonly moving: ReadonlyMap<number, Route>;
  /** The tiles a moving path is over. */
  readonly crossed: ReadonlySet<number>;
  /** The way into each cell of a path that is at rest, 0 into its tail. */
  readonly wayIn: Int32Array;
  readonly held: number | null;
  readonly lines: readonly WaitLine[];
  /** How near a line comes to a cell to cross it, in pixels. */
  readonly reach: number;
  readonly art: ReturnType<typeof artOf>;
  readonly lostAt: number;
  readonly caught: number | null;
  readonly waiting: ReadonlySet<number>;
  readonly marks: ReturnType<typeof pieceMarks>;
  readonly tones: ReturnType<typeof pieceTones>;
  readonly half: number;
  readonly boxAt: (x: number, y: number) => Rect;
  readonly bandAt: (x: number, y: number) => MarkBand;
  readonly pixel: (p: Point) => Point;
}

/** A cell of the board as one frame shows it, and the cache key it is
 * painted again for. */
interface CellLook {
  readonly c: number;
  /** The path at rest on the cell, 0 for none. */
  readonly path: number;
  readonly way: number;
  readonly isHead: boolean;
  readonly cursor: boolean;
  readonly stripes: boolean;
  readonly tone: WinTone;
  readonly key: number;
}

const tileOf = (w: number, x: number, y: number): number => (y + 1) * (w + 2) + x + 1;

/** The tiles the paths in `moving` are over, on a board `w` cells across:
 * their cells, and those ahead of their heads to past the edge. */
function crossedTiles(moving: ReadonlyMap<number, Route>, w: number): Set<number> {
  const crossed = new Set<number>();
  for (const { cells, way, ahead } of moving.values()) {
    for (const { x, y } of cells) crossed.add(tileOf(w, x, y));
    const head = cells[cells.length - 1];
    for (let k = 1; k <= ahead + 1; k++)
      crossed.add(tileOf(w, head.x + k * way.x, head.y + k * way.y));
  }
  return crossed;
}

/** The way into each of `size` cells of a path in `resting`, from the way
 * out of the cell before it, 0 into its tail. */
function waysIn(
  resting: ReadonlyMap<number, readonly number[]>,
  ways: ArrayLike<number>,
  size: number,
): Int32Array {
  const wayIn = new Int32Array(size);
  for (const cells of resting.values())
    for (let i = 1; i < cells.length; i++) wayIn[cells[i]] = ways[cells[i - 1]];
  return wayIn;
}

function pathScene<P extends Layers, B, M>(
  { paths: layers, stitched = false, lost }: PathsDraw,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
): PathScene {
  const { prev, state, ui, flash, hint, mistakes = [] } = frame;
  // A dead end's outline shows where no hint does.
  const marked = hint ?? frame.deadEnd;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = border(ts);
  // Mid-line, the board drawn is the one this step of it ends at.
  const step = stepOf(prev, state, frame.dir, frame.animTime);
  const { was, now: position, progress } = step;
  const numbers = position[layers.paths];

  const moving = movingPaths(layers, was, position, { w, h }, progress);
  const resting = new Map(
    [...pathCells(layers, position, w)].filter(([path]) => !moving.has(path)),
  );

  const held = heldPath(ui);
  const half = Math.floor(ts / 2);
  const pixel = ({ x, y }: Point): Point => ({
    x: Math.round(b + x * ts) + half,
    y: Math.round(b + y * ts) + half,
  });
  const art = artOf(stitched);
  const lines = [
    ...rayOf(ui, resting, position[layers.way], { w, h }, ts, pixel),
    ...waitLines(
      resting,
      marksShown(state.waits, mistakes, marked, ui),
      ts,
      (c) => pixel({ x: c % w, y: Math.floor(c / w) }),
      (points) => art.outline(ts, points),
    ),
  ];
  const lostAt = lost === undefined ? -1 : position[lost].indexOf(1);
  const boxAt = (x: number, y: number): Rect => ({
    x: x < 0 ? 0 : b + x * ts,
    y: y < 0 ? 0 : b + y * ts,
    w: x < 0 || x >= w ? b : ts,
    h: y < 0 || y >= h ? b : ts,
  });
  return {
    w,
    h,
    ts,
    ui,
    flash,
    numbers,
    ways: position[layers.way],
    heads: position[layers.head],
    moving,
    crossed: crossedTiles(moving, w),
    wayIn: waysIn(resting, position[layers.way], w * h),
    held,
    lines,
    // Half the arrow's head, and a pixel for its soft edge.
    reach: pathHeadWidth(ts) / 2 + 1,
    art,
    lostAt,
    caught: lostAt < 0 ? null : numbers[lostAt],
    waiting: new Set(state.waits.map((m) => m.wait)),
    marks: pieceMarks(marked, numbers, w),
    tones: pieceTones(numbers, w, flash),
    half,
    boxAt,
    bandAt: (x, y) => ({ box: boxAt(x, y), outer: 0, inner: Math.max(2, ts >> 4) }),
    pixel,
  };
}

function cellLook(s: PathScene, x: number, y: number): CellLook {
  const c = y * s.w + x;
  const path = s.moving.has(s.numbers[c]) ? 0 : s.numbers[c];
  const way = path === 0 ? 0 : s.ways[c];
  const isHead = path !== 0 && s.heads[c] === 1;
  const cursor =
    s.ui.cursor?.visible === true && s.ui.cursor.x === x && s.ui.cursor.y === y;
  const stripes = s.marks.striped.has(c);
  // A path lights as its line, and the cells it is on stay as they are.
  const tone =
    path === 0 ? s.flash.win(sweepStep(x, y)) : (s.tones.get(path) ?? WIN_NONE);
  const key =
    way |
    (s.wayIn[c] << 3) |
    (isHead ? 1 << 6 : 0) |
    (cursor ? 1 << 7 : 0) |
    (stripes ? 1 << 8 : 0) |
    (tone << 9) |
    (s.marks.marks.packed(x, y) << 11) |
    (isHead && s.waiting.has(path) ? 1 << 19 : 0) |
    (path !== 0 && path === s.held ? 1 << 20 : 0) |
    (path !== 0 && path === s.caught ? 1 << 21 : 0) |
    ((path === 0 ? 0 : s.art.color(path)) << 22);
  return { c, path, way, isHead, cursor, stripes, tone, key };
}

/** Paint the path at rest on a cell: its line from the cell it comes from to
 * the one it goes to, and on its head, a knot where it waits. */
function paintPathAt(
  dr: GameDrawing,
  s: PathScene,
  { c, path, way, isHead }: CellLook,
  at: Point,
  lit: number | null,
): void {
  const from = WAY_STEPS[s.wayIn[c]];
  const to = WAY_STEPS[isHead ? 0 : way];
  // To the middles of the cells beside it, and clipped, so the line goes over
  // the cell's sides with no end there.
  const line = [
    { x: at.x - from.x, y: at.y - from.y },
    at,
    { x: at.x + to.x, y: at.y + to.y },
  ];
  const head = isHead ? WAY_STEPS[way] : null;
  const said = path === s.caught ? COL_ERROR : path === s.held ? COL_HELD : null;
  s.art.rest(dr, s.ts, line.map(s.pixel), head, lit ?? said ?? s.art.color(path), lit);
  if (c === s.lostAt) paintCross(dr, s.ts, s.pixel(at));
  if (isHead && s.waiting.has(path)) {
    const { disc } = knotOutline(s.ts, s.pixel(at));
    dr.drawCircle(disc.at, disc.r, COL_WAIT, COL_SURFACE);
  }
}

/** Paint the cell at `at` in `box`, and the lines that cross it. */
function paintCell(
  dr: GameDrawing,
  s: PathScene,
  look: CellLook,
  at: Point,
  box: Rect,
  across: readonly WaitLine[],
): void {
  const { ts, half } = s;
  const lit = look.tone ? winSlot(look.tone) : null;
  dr.clip(box);
  dr.drawRect(box, COL_GRID);
  dr.drawRect(
    { x: box.x + 1, y: box.y + 1, w: ts - 1, h: ts - 1 },
    look.path === 0 && lit !== null ? lit : COL_SURFACE,
  );
  // Under the path, which stays whole.
  if (look.stripes) dr.drawHatch(box, hatchPeriod(ts));
  if (look.path !== 0) paintPathAt(dr, s, look, at, lit);
  // Over every path it crosses, which would cut it up.
  for (const { segment, color } of across) drawConnection(dr, ts, segment, color);
  const band = s.bandAt(at.x, at.y);
  drawMarkSides(dr, band, s.marks.marks.evidenceSides(at.x, at.y), COL_HINT_OUTLINE);
  if (look.cursor)
    drawRectCorners(
      dr,
      box.x + half,
      box.y + half,
      Math.max(2, half - band.inner - 1),
      COL_CURSOR,
      1 + Math.floor(ts / 24),
    );
  dr.unclip();
}

/** Paint the board of paths `draw` describes. */
export function redrawPaths<P extends Layers, B, M>(
  draw: PathsDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
): void {
  const s = pathScene(draw, ds, frame);
  const { w, h } = s;
  const shownLines = ds.lines ?? [];
  const painted: Rect[] = [];
  let ringRepainted = false;
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const tile = tileOf(w, x, y);
      const over = s.crossed.has(tile);
      const box = s.boxAt(x, y);
      if (x < 0 || y < 0 || x >= w || y >= h) {
        if (!ds.tiles.changed(tile, over ? MOVING : 0) && !over) continue;
        paintMargin(dr, box, { x, y }, { w, h });
        painted.push(box);
        continue;
      }
      const look = cellLook(s, x, y);
      const across = s.lines.filter((line) => crosses(line.segment, box, s.reach));
      const lineKey = across.map((line) => line.key).join();
      const linesMoved = shownLines[tile] !== lineKey;
      shownLines[tile] = lineKey;
      if (!ds.tiles.changed(tile, over ? MOVING : look.key) && !over && !linesMoved)
        continue;
      paintCell(dr, s, look, { x, y }, box, across);
      painted.push(box);
      if (s.marks.marks.targetSides(x, y)) ringRepainted = true;
    }

  // Over every tile they cross, which are all painted on each of their frames.
  for (const [path, route] of s.moving)
    s.art.moving(dr, s.ts, stretch(route).map(s.pixel), route.way, s.art.color(path));
  if (ringRepainted) s.marks.rings(dr, s.bandAt);
  for (const box of painted) dr.drawUpdate(box);
}
