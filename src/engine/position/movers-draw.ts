/**
 * A planning game's drawing where its description draws `movers`: pieces on
 * squares with walls between some (`movers.ts`), each of its own color with
 * that color's symbol, and the goal, a square frame of the marked one's color round
 * its symbol. The mover picked is ringed as held, and one that is dragged shows the
 * run it is aimed along. A cell's key holds everything it shows, so the board
 * is the ordinary per-tile diff (docs/rendering.md § "The tile cache and the
 * diff key").
 */

import { FREE } from "../color/colors.ts";
import { DRAG_ADD, GRID_DARK, INK, surfaceGrid } from "../color/palette.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { liveDrag } from "../input/pointer.ts";
import {
  drawCellRing,
  drawMarkSides,
  type MarkBand,
  MarkOutlines,
} from "../render/hint-mark.ts";
import { pieceOutline } from "../render/piece.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { drawSymbol } from "../render/symbols.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { AIM } from "./aim-input.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import { crossingTime, drawRun, lineOf, overlapKey, overlapOn } from "./crossing.ts";
import type { PositionUi } from "./input.ts";
import { beside, type Floor, floorOf, slideTo, standingOf, WAYS } from "./movers.ts";
import { border, type PositionDrawState } from "./render.ts";
import {
  COL_BALL,
  COL_INSIDE,
  COL_SYMBOL,
  drawBall,
  tubesColors,
} from "./tubes-balls.ts";

/** What a board of movers draws, each a layer. */
export interface MoversDraw {
  readonly movers: {
    /** Each mover's value on its square, from 1, the marked one. */
    readonly layer: string;
    /** The walls right of and below each square (`movers.ts`). */
    readonly walls: string;
    /** 1 on the square the marked mover is to come to rest on. */
    readonly goal: string;
  };
}

const COL_GRID = COL_SYMBOL + FREE.length;
const COL_WALLS = COL_GRID + 1;
const COL_AIM = COL_GRID + 2;
/** The goal's lines, and its symbol. */
const COL_RIM = COL_GRID + 3;

export function moversColors(background: Color): Color[] {
  const out = tubesColors(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_WALLS] = GRID_DARK;
  out[COL_AIM] = DRAG_ADD;
  out[COL_RIM] = INK;
  return out;
}

export const newMoversDrawState = (
  { w, h }: { readonly w: number; readonly h: number },
  tileSize: number,
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h, { words: 4 }) });

/** The one mover that stands elsewhere in `now` than in `was`, or `null` where
 * none does or several do, as after Solve's line. */
function movedOne(draw: MoversDraw, was: Layers, now: Layers) {
  const { layer } = draw.movers;
  const before = standingOf(was[layer]);
  const after = standingOf(now[layer]);
  const moved = after.flatMap((to, i) => (to === before[i] ? [] : [i]));
  if (moved.length !== 1) return null;
  const [i] = moved;
  return { value: i + 1, from: before[i], to: after[i] };
}

/** How long a move takes to show: the mover's way across its squares. */
export function moversMoveTime(
  draw: MoversDraw,
  { w }: PositionBoard<unknown>,
  was: Layers,
  now: Layers,
): number {
  const moved = movedOne(draw, was, now);
  return moved === null ? 0 : crossingTime(lineOf(w, moved.from, moved.to).length - 1);
}

/** A bit for each way a wall is beside `c`, and from bit 4 one for each corner
 * of it, clockwise from the top right, that a wall ends at or turns round. The
 * board's edge is its frame's. */
function wallBits(floor: Floor, c: number): number {
  const { w, h } = floor;
  const on = ({ x, y }: Point) => x >= 0 && y >= 0 && x < w && y < h;
  const at = { x: c % w, y: Math.floor(c / w) };
  const step = (p: Point, way: number): Point => ({
    x: p.x + WAYS[way].x,
    y: p.y + WAYS[way].y,
  });
  const walled = (p: Point, way: number): boolean =>
    on(p) && on(step(p, way)) && beside(floor, p.y * w + p.x, way) < 0;
  return WAYS.reduce((bits, _, way) => {
    const next = (way + 1) % WAYS.length;
    // The four walls that meet at the corner between this side and the next.
    const corner =
      walled(at, way) ||
      walled(at, next) ||
      walled(step(at, way), next) ||
      walled(step(at, next), way);
    return bits | (walled(at, way) ? 1 << way : 0) | (corner ? 16 << way : 0);
  }, 0);
}

/** What one square shows. */
interface Square {
  readonly walls: number;
  readonly goal: boolean;
  /** The mover at rest here, 0 for none, and whether it is the one picked. */
  readonly mover: number;
  readonly picked: boolean;
  readonly tone: WinTone;
}

const wallWidth = (ts: number): number => Math.max(2, Math.round(ts / 16));

/** The half of each wall beside the square that lies on it, and the corners. */
function drawWalls(dr: GameDrawing, { x, y }: Point, ts: number, walls: number): void {
  const t = wallWidth(ts);
  const far = ts - t;
  const sides: readonly Rect[] = [
    { x, y, w: ts, h: t },
    { x: x + far, y, w: t, h: ts },
    { x, y: y + far, w: ts, h: t },
    { x, y, w: t, h: ts },
  ];
  const corners: readonly Rect[] = [
    { x: x + far, y, w: t, h: t },
    { x: x + far, y: y + far, w: t, h: t },
    { x, y: y + far, w: t, h: t },
    { x, y, w: t, h: t },
  ];
  sides.forEach((r, way) => {
    if (walls & (1 << way)) dr.drawRect(r, COL_WALLS);
  });
  corners.forEach((r, way) => {
    if (walls & (16 << way)) dr.drawRect(r, COL_WALLS);
  });
}

/** The goal: a square frame, whose corners show round the mover that stands on
 * it, and the marked mover's symbol. */
function drawGoal(dr: GameDrawing, middle: Point, ts: number, ground: number): void {
  const [cx, cy] = [Math.floor(middle.x), Math.floor(middle.y)];
  const square = (r: number, color: number): void =>
    dr.drawRect({ x: cx - r, y: cy - r, w: 2 * r + 1, h: 2 * r + 1 }, color);
  const out = Math.floor((ts * 3) / 7);
  const wide = Math.max(3, Math.round(ts / 8));
  square(out, COL_RIM);
  square(out - 1, COL_BALL);
  square(out - wide, COL_RIM);
  square(out - wide - 1, ground);
  // In ink, since it is on the board and not on a piece.
  drawSymbol(dr, 0, middle, ts * 0.13, COL_RIM);
}

/** The board's frame, a wall all round it, outside its squares. */
function drawFrame(dr: GameDrawing, w: number, h: number, ts: number): void {
  const b = border(ts);
  const t = 2 * wallWidth(ts);
  const [across, down] = [w * ts + 2 * t, h * ts + 2 * t];
  for (const y of [b - t, b + h * ts])
    dr.drawRect({ x: b - t, y, w: across, h: t }, COL_WALLS);
  for (const x of [b - t, b + w * ts])
    dr.drawRect({ x, y: b - t, w: t, h: down }, COL_WALLS);
}

/** A run aimed, and the squares it crosses. */
interface Aimed {
  readonly from: number;
  readonly onto: number;
  readonly crossed: ReadonlySet<number>;
}

/** What the board shows beside its settled squares: the mover on its way and
 * where it is, in squares; or the run the picked one is aimed along. */
interface Moving {
  readonly passing: { readonly value: number; readonly at: Point } | null;
  readonly run: Aimed | null;
}

function movingOf<P extends Layers, B, M>(
  draw: MoversDraw,
  floor: Floor,
  { state, prev, ui, animTime }: Frame<PositionState<P, B>, PositionUi, M>,
): Moving {
  const { w } = state.board;
  if (prev === null) {
    const aiming = liveDrag(AIM.peek(ui).aim);
    if (aiming === null || aiming.of.octant < 0) return { passing: null, run: null };
    const at = standingOf(state.position[draw.movers.layer]);
    const from = at[(AIM.peek(ui).mover ?? 1) - 1];
    const onto = slideTo(floor, at, from, aiming.of.octant / 2);
    const crossed = new Set(lineOf(w, from, onto));
    return { passing: null, run: { from, onto, crossed } };
  }
  const moved = movedOne(draw, prev.position, state.position);
  const total = moversMoveTime(draw, state.board, prev.position, state.position);
  if (moved === null || animTime >= total) return { passing: null, run: null };
  const { from, to, value } = moved;
  const along = animTime / total;
  const between = (a: number, z: number): number => a + (z - a) * along;
  const at = {
    x: between(from % w, to % w),
    y: between(Math.floor(from / w), Math.floor(to / w)),
  };
  return { passing: { value, at }, run: null };
}

/** A square's part of its tile's key. */
const keyOf = ({ walls, goal, picked, tone, mover }: Square): number =>
  walls | (goal ? 1 << 8 : 0) | (picked ? 1 << 9 : 0) | (tone << 10) | (mover << 12);

/** The box a mover is drawn in on the square whose top left is `at`. */
const moverBox = ({ x, y }: Point, ts: number): Rect => ({
  x: x + 1,
  y: y + 1,
  w: ts - 1,
  h: ts - 1,
});

/** What square `c` shows of the run aimed, on a board `w` wide. */
function drawAimed(
  dr: GameDrawing,
  ts: number,
  w: number,
  { from, onto }: Aimed,
  c: number,
): void {
  const b = border(ts);
  const corner = (d: number): Point => ({
    x: b + (d % w) * ts,
    y: b + Math.floor(d / w) * ts,
  });
  const to = corner(onto);
  const run = {
    from: pieceOutline(moverBox(corner(from), ts), "disc"),
    to: { x: to.x + ts / 2, y: to.y + ts / 2 },
    ends: c === onto,
  };
  drawRun(dr, ts, run, COL_AIM);
}

/** The hint's marks on a square, inside its walls, which they would hide. */
function drawMarks(
  dr: GameDrawing,
  at: Point,
  ts: number,
  { ringed, outlined }: { readonly ringed: boolean; readonly outlined: number },
): void {
  const t = wallWidth(ts);
  const box = { x: at.x + t, y: at.y + t, w: ts - 2 * t, h: ts - 2 * t };
  const band: MarkBand = { box, outer: 0, inner: Math.max(2, ts >> 4) };
  drawMarkSides(dr, band, outlined, COL_HINT_OUTLINE);
  if (ringed) drawCellRing(dr, band, NOTHING_TO_CLEAR);
}

/** The squares of the board, each with what it shows at rest. */
function squaresOf<P extends Layers, B, M>(
  draw: MoversDraw,
  floor: Floor,
  passing: Moving["passing"],
  { state, ui, flash }: Frame<PositionState<P, B>, PositionUi, M>,
  hinted: boolean,
): Square[] {
  const { w, h } = state.board;
  const { layer, goal } = draw.movers;
  return Array.from({ length: w * h }, (_, c) => {
    const standing = state.position[layer][c];
    const mover = standing === passing?.value ? 0 : standing;
    return {
      walls: wallBits(floor, c),
      goal: state.position[goal][c] === 1,
      mover,
      // A hint's ring says which mover to send, and one ring is plainer than two.
      picked: mover > 0 && mover === AIM.peek(ui).mover && !hinted,
      tone: flash.win(sweepStep(c % w, Math.floor(c / w))),
    };
  });
}

/** Paint the board `draw` describes. */
export function redrawMovers<P extends Layers, B, M>(
  draw: MoversDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui } = frame;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = border(ts);
  if (ds.tiles.firstFrame()) drawFrame(dr, w, h, ts);
  const floor = floorOf(state.position[draw.movers.walls], w, h);
  const { passing, run } = movingOf(draw, floor, frame);
  const words = stepMarks(frame.hint ?? frame.deadEnd);
  const marks = new MarkOutlines(words.of("ring", CELL), words.of("outline", CELL), {
    words,
  });
  const hinted = words.of("ring", CELL).length > 0;
  const squares = squaresOf(draw, floor, passing, frame, hinted);
  for (const [c, square] of squares.entries()) {
    const [x, y] = [c % w, Math.floor(c / w)];
    const over = overlapOn(passing?.at ?? null, x, y, ts);
    const aimed = run?.crossed.has(c) ? run : null;
    const runKey = aimed === null ? 0 : aimed.from * w * h + aimed.onto + 1;
    const marked = marks.packed(x, y);
    if (!ds.tiles.changed(c, keyOf(square), marked, overlapKey(over, ts), runKey))
      continue;
    const at = { x: b + x * ts, y: b + y * ts };
    dr.clip({ ...at, w: ts, h: ts });
    drawSquare(dr, at, ts, square);
    if (over !== null && passing !== null) {
      const { value } = passing;
      const box = moverBox({ x: at.x + over.x, y: at.y + over.y }, ts);
      drawBall(dr, box, value, value === AIM.peek(ui).mover);
    }
    if (aimed !== null) drawAimed(dr, ts, w, aimed, c);
    const ringed = marks.targetSides(x, y) !== 0;
    drawMarks(dr, at, ts, { ringed, outlined: marks.evidenceSides(x, y) });
    dr.unclip();
    dr.drawUpdate({ ...at, w: ts, h: ts });
  }
}

/** A square's floor, goal, walls and the mover at rest on it. */
function drawSquare(dr: GameDrawing, at: Point, ts: number, s: Square): void {
  const { x, y } = at;
  const ground = s.tone ? winSlot(s.tone) : COL_INSIDE;
  dr.drawRect({ x, y, w: ts, h: ts }, COL_GRID);
  dr.drawRect({ x: x + 1, y: y + 1, w: ts - 1, h: ts - 1 }, ground);
  if (s.goal) drawGoal(dr, { x: x + ts / 2, y: y + ts / 2 }, ts, ground);
  drawWalls(dr, at, ts, s.walls);
  if (s.mover > 0) drawBall(dr, moverBox(at, ts), s.mover, s.picked);
}

/** A board of movers as text: each mover's value, `+` the goal, and the walls
 * between the squares. */
export function moversText(
  { movers: { layer, walls, goal } }: MoversDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const floor = floorOf(position[walls], w, h);
  const rule = `+${"--+".repeat(w)}`;
  const rows = Array.from({ length: h }, (_, y) => {
    let row = "|";
    let under = "+";
    for (let x = 0; x < w; x++) {
      const c = y * w + x;
      const v = position[layer][c];
      const mark = v > 0 ? String(v) : ".";
      row += `${mark}${position[goal][c] === 1 ? "+" : " "}`;
      row += beside(floor, c, 1) < 0 ? "|" : " ";
      under += `${beside(floor, c, 2) < 0 ? "--" : "  "}+`;
    }
    return [row, under];
  });
  return [rule, ...rows.flat()].join("\n");
}
