/**
 * A planning game's drawing where its description draws `points`: the lines
 * of a relation between points at the position's coordinates, on a framed
 * square, crossed lines red, with the hint's rings round points and the place
 * one is to go.
 *
 * Any point's move can change which lines cross, so every frame is painted
 * whole, and one that would paint what is on the canvas paints nothing.
 *
 * The win flash runs over the points in the order a diagonal sweep meets them
 * where they are drawn: a lit point is the highlight's color to its edge, and
 * a line is drawn in it while the first of its ends is lit.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { TWO } from "../color/colors.ts";
import { HELD, INK } from "../color/palette.ts";
import {
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing, HintStep } from "../contract/game.ts";
import { stepMarks } from "../contract/hint-words.ts";
import type { Color, DrawTextOptions, Point, Rect } from "../contract/types.ts";
import {
  type Coordinates,
  CROSSING,
  crossingPairs,
  extentOf,
  FRAME_INSET,
  GRAB_RADIUS,
  linesOf,
  POINT,
  POINT_RADIUS,
  pixelOf,
  pointsOf,
  type Rational,
  SPOT,
} from "../points/points.ts";
import { drawRectOutline, glyphFont } from "../render/draw.ts";
import { textBox } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepRanks, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import { type PositionState, relationOf } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { POINTS } from "./points-input.ts";
import type { Layers } from "./position-runtime.ts";
import type { PositionDrawState } from "./render.ts";

/** A preference a planning game declares, by the key the app keeps it under
 * and its name. */
export interface PositionPref {
  readonly kw: string;
  readonly name: string;
}

/** What a board of points draws. */
export interface PointsDraw {
  readonly points: {
    readonly at: Coordinates;
    /** The dealt relation whose pairs are the lines. */
    readonly lines: string;
    /** How many units of the square's area there are to a point. */
    readonly density: number;
    /** The player's preference to see crossed lines in red, and whether it is
     * on until they say. */
    readonly crossed?: PositionPref & { readonly default: boolean };
    /** The player's choice between a point drawn as a disc and as its
     * number, by the two names. */
    readonly numbers?: PositionPref & { readonly choices: readonly [string, string] };
  };
}

/** How long a move takes to show, and Solve's. */
export const POINTS_MOVE_TIME = 0.13;
export const POINTS_SOLVE_TIME = 0.5;

export interface PointsDrawState extends PositionDrawState {
  /** Each point's pixel as last drawn. */
  readonly x: number[];
  readonly y: number[];
  /** The win flash's tone on each point as last drawn. */
  readonly lit: WinTone[];
  /** What the last frame showed beside them, or `null` before the first. */
  last: {
    readonly held: number;
    readonly cursor: number;
    readonly hint: unknown;
    readonly position: Layers;
  } | null;
}

const COL_PLAY_AREA = FIRST_GAME_SLOT;
export const POINTS_COL_LINE = FIRST_GAME_SLOT + 1;
export const POINTS_COL_OUTLINE = FIRST_GAME_SLOT + 2;
const COL_POINT = FIRST_GAME_SLOT + 3;
const COL_HELD = FIRST_GAME_SLOT + 4;
const COL_NEIGHBOR = FIRST_GAME_SLOT + 5;

/** The dead space round the framed square is the board's background. */
export const pointsScheme = { board: COL_PLAY_AREA };

export function pointsColors(defaultBackground: Color): Color[] {
  const { background, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(lowlight);
  out[COL_PLAY_AREA] = background;
  out[POINTS_COL_LINE] = INK;
  out[POINTS_COL_OUTLINE] = INK;
  out[COL_POINT] = TWO[1]; // a ball the player moves
  out[COL_HELD] = HELD;
  // The points joined to the held one, against the rest: the pair.
  out[COL_NEIGHBOR] = TWO[0];
  return out;
}

export const newPointsDrawState = (
  { w }: { readonly w: number },
  tileSize: number,
): PointsDrawState => ({
  tileSize,
  // A board of points has no tiles to cache.
  tiles: new TileCache(0),
  x: new Array<number>(w).fill(-1),
  y: new Array<number>(w).fill(-1),
  lit: new Array<WinTone>(w).fill(WIN_NONE),
  last: null,
});

/** The radius of the ring round a crossing a step clears, just wider than a
 * point, so that a ring is never taken for one. */
const CROSSING_RING = POINT_RADIUS + 3;
/** Half the side of the hint's ring round a point or a place. */
const RING_HALF = CROSSING_RING + 2;
/** The same round the point a step moves and round where it goes: wider, so
 * that the end of the move's line each holds points at the other. */
const MOVE_RING_HALF = CROSSING_RING + 7;
const RING_THICKNESS = 2;
/** The disc in the place's ring, smaller than a point. */
const SPOT_RADIUS = POINT_RADIUS - 2;

/** Where a point's number is drawn, which the point and a ring round it both
 * read. */
const numberText = (at: Point): { origin: Point; options: DrawTextOptions } => ({
  origin: at,
  options: glyphFont(Math.trunc((GRAB_RADIUS * 3) / 2)),
});

/** The point a fraction `t` of the way from `a` to `b`, in pixels at `ts` a
 * unit. */
const between = (a: Rational, b: Rational, t: number, ts: number): Point => ({
  x: Math.trunc((a.x / a.d + t * (b.x / b.d - a.x / a.d)) * ts),
  y: Math.trunc((a.y / a.d + t * (b.y / b.d - a.y / a.d)) * ts),
});

/** The move a step of a board of points makes: the point, and where to. */
export interface PointsStep {
  readonly point: number;
  readonly to: Rational;
}

/** A hint step's move read as {@link PointsStep}, or `null` where it puts no
 * point. */
export type PointsStepOf = (step: HintStep<unknown>) => PointsStep | null;

/** The lines that cross another, by their place among the lines, kept for
 * the life of a position. */
const crossed = new WeakMap<Layers, ReadonlySet<number>>();

/** The lines of `position` that cross another, computed once a position. */
function crossedLines(
  position: Layers,
  at: Parameters<typeof pointsOf>[1],
  lines: ReturnType<typeof linesOf>,
): ReadonlySet<number> {
  let red = crossed.get(position);
  if (red === undefined) {
    red = new Set(crossingPairs(pointsOf(position, at), lines).flat());
    crossed.set(position, red);
  }
  return red;
}

/** The lines between the points at `middles`: each lit where the win sweep
 * has reached it, by the points' `rank` in it, and else red where it is one of
 * the `red` shown. */
function drawLines(
  dr: GameDrawing,
  ds: PointsDrawState,
  lines: ReturnType<typeof linesOf>,
  middles: readonly Point[],
  rank: ArrayLike<number> | null,
  red: ReadonlySet<number> | null,
): void {
  for (const [i, { a, b }] of lines.entries()) {
    // The end the highlight reaches first is the one the line lights with.
    const first = rank !== null && rank[b] < rank[a] ? b : a;
    const lit = litSlot(ds.lit[first]);
    const color = lit ?? (red?.has(i) ? COL_ERROR : POINTS_COL_LINE);
    // A lit line is wider: one pixel of a flash color is lost on the board.
    dr.drawLine(middles[a], middles[b], color, lit === null ? 1 : 3);
  }
}

/** Every point, the held one and the cursor's on top. */
function drawPoints(
  dr: GameDrawing,
  middles: readonly Point[],
  lit: PointsDrawState["lit"],
  {
    held,
    cursor,
    joined,
    numbered,
  }: {
    readonly held: number;
    readonly cursor: number;
    readonly joined: ReturnType<typeof relationOf>;
    readonly numbered: boolean;
  },
): void {
  const colorOf = (i: number): number =>
    held === i
      ? COL_HELD
      : cursor === i
        ? COL_CURSOR
        : held >= 0 && joined[held].includes(i)
          ? COL_NEIGHBOR
          : COL_POINT;
  for (const layer of [COL_POINT, COL_NEIGHBOR, COL_CURSOR, COL_HELD])
    for (let i = 0; i < middles.length; i++)
      if (colorOf(i) === layer)
        drawPoint(dr, middles[i], i, layer, litSlot(lit[i]), numbered);
}

export function redrawPoints<P extends Layers, B, M>(
  { points: draw }: PointsDraw,
  stepOf: PointsStepOf,
  dr: GameDrawing,
  ds: PointsDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { prev, state: s, ui, animTime, dir, flash, hint } = frame;
  const inHand = POINTS.peek(ui);
  const n = s.board.w;
  const ts = ds.tileSize;
  const joined = relationOf(s.board.dealt, draw.lines);
  const lines = linesOf(joined);
  const pts = pointsOf(s.position, draw.at);
  const { held = -1, cursor = -1 } = inHand;

  // A Solve is a line of moves, which the later of the two states passed
  // through.
  const later = dir < 0 ? prev : s;
  const length =
    later !== null && later.via.length > 0 ? POINTS_SOLVE_TIME : POINTS_MOVE_TIME;
  const was = prev === null || ui.settled === true ? null : prev;
  const from = was === null ? null : pointsOf(was.position, draw.at);

  const moved = placePoints(ds, n, (i) => {
    const to = held === i && inHand.at !== undefined ? inHand.at : pts[i];
    return from === null
      ? pixelOf(to, ts)
      : between(from[i], to, animTime / length, ts);
  });
  const middles = ds.x.map((x, i) => ({ x, y: ds.y[i] }));
  // The points sit on no grid, so a point's place is its rank in the sweep.
  const rank = flash.winning ? sweepRanks(middles) : null;
  const litChanged = lightPoints(ds, n, (i) =>
    rank === null ? WIN_NONE : flash.win(rank[i]),
  );

  // During an animation the crossings are those it started from.
  const shown = (prev ?? s).position;
  const last = ds.last;
  if (
    last !== null &&
    !moved &&
    !litChanged &&
    last.held === held &&
    last.cursor === cursor &&
    last.hint === (hint ?? null) &&
    last.position === shown
  )
    return;
  ds.last = { held, cursor, hint: hint ?? null, position: shown };

  const size = extentOf(n, draw.density) * ts;
  drawBoard(dr, size);

  const red = crossedLines(shown, draw.at, lines);
  const showCrossed = draw.crossed !== undefined && inHand.crossed === true;
  drawLines(dr, ds, lines, middles, rank, showCrossed ? red : null);

  const numbered = inHand.numbers === true;
  drawPoints(dr, middles, ds.lit, { held, cursor, joined, numbered });

  drawMarks(
    dr,
    ts,
    size,
    { middles, numbered },
    hint ?? frame.deadEnd,
    hint === undefined ? null : stepOf(hint),
  );
  dr.drawUpdate({ x: 0, y: 0, w: size, h: size });
}

/** Put each point at its pixel; whether any moved. */
function placePoints(
  ds: PointsDrawState,
  n: number,
  pixel: (i: number) => Point,
): boolean {
  let moved = false;
  for (let i = 0; i < n; i++) {
    const at = pixel(i);
    if (ds.x[i] !== at.x || ds.y[i] !== at.y) moved = true;
    ds.x[i] = at.x;
    ds.y[i] = at.y;
  }
  return moved;
}

/** Light each point in its tone of the win flash; whether any changed. */
function lightPoints(
  ds: PointsDrawState,
  n: number,
  tone: (i: number) => WinTone,
): boolean {
  let changed = false;
  for (let i = 0; i < n; i++) {
    const lit = tone(i);
    if (ds.lit[i] !== lit) changed = true;
    ds.lit[i] = lit;
  }
  return changed;
}

/** The flash color a tone lights with, or `null` where it is unlit. */
const litSlot = (tone: WinTone): number | null => (tone ? winSlot(tone) : null);

/** Point \`i\` in color \`c\`: a body ringed in ink, or its number on a ground. */
function drawPoint(
  dr: GameDrawing,
  middle: Point,
  i: number,
  c: number,
  lit: number | null,
  numbered: boolean,
): void {
  if (numbered) {
    const ground = lit ?? COL_PLAY_AREA;
    dr.drawCircle(middle, GRAB_RADIUS, ground, ground);
    const { origin, options } = numberText(middle);
    dr.drawText(origin, options, c, String(i));
    return;
  }
  // A lit point rests in the pair's yellow, which is the body's color,
  // so with its ink ring kept the body would pass over it unseen.
  dr.drawCircle(middle, POINT_RADIUS, lit ?? c, lit ?? POINTS_COL_OUTLINE);
}

/** The square, and the frame of the area a point may be in: what is beyond it
 * is dead space. */
function drawBoard(dr: GameDrawing, size: number): void {
  dr.drawRect({ x: 0, y: 0, w: size, h: size }, COL_PLAY_AREA);
  const side = size - 2 * FRAME_INSET;
  const frame = { x: FRAME_INSET, y: FRAME_INSET, w: side, h: side };
  drawRectOutline(dr, frame, POINTS_COL_OUTLINE);
}

/** A ring round each crossing a step clears and each point a callout names,
 * a ring round each point the step names, and the line from the one it moves
 * to where that goes. */
function drawMarks(
  dr: GameDrawing,
  ts: number,
  size: number,
  {
    middles,
    numbered,
  }: { readonly middles: readonly Point[]; readonly numbered: boolean },
  step: Parameters<typeof stepMarks>[0],
  made: PointsStep | null,
): void {
  const marks = stepMarks(step);
  const outlined = [
    ...marks.of("outline", POINT).map((v) => middles[v]),
    ...marks
      .of("outline", CROSSING)
      .map((c) => ({ x: Math.trunc(c.x * ts), y: Math.trunc(c.y * ts) })),
  ];
  for (const center of outlined) {
    dr.drawCircle(center, CROSSING_RING, -1, COL_HINT_OUTLINE);
    dr.drawCircle(center, CROSSING_RING + 1, -1, COL_HINT_OUTLINE);
  }

  const board = { x: 0, y: 0, w: size, h: size };
  const ring = (
    at: Point,
    half: number,
    enclose: Rect[],
    inside?: (ink: number) => void,
  ): void =>
    dr.drawRing(
      { x: at.x - half, y: at.y - half, w: 2 * half, h: 2 * half },
      { enclose, avoid: [] },
      RING_THICKNESS,
      { room: board, ...(inside === undefined ? {} : { inside }) },
    );
  // The move is the line from the point to where it goes, and each end's ring
  // holds its own end of it. The ends come from the move, not from which of
  // the two the words still mark, so hiding one leaves the other's end as it
  // is. The point's end is where it is drawn, so the line shrinks to nothing
  // as a hint's move slides it.
  const from = made === null ? null : middles[made.point];
  const to = made === null ? null : pixelOf(made.to, ts);
  const blob = numbered ? GRAB_RADIUS : POINT_RADIUS;
  const length = from && to ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
  const leg = (ink: number): void => {
    if (!from || !to || length <= blob + SPOT_RADIUS) return;
    const ux = (to.x - from.x) / length;
    const uy = (to.y - from.y) / length;
    dr.drawLine(
      { x: from.x + ux * blob, y: from.y + uy * blob },
      { x: to.x - ux * SPOT_RADIUS, y: to.y - uy * SPOT_RADIUS },
      ink,
      2,
    );
  };
  for (const v of marks.of("ring", POINT)) {
    const { origin, options } = numberText(middles[v]);
    const own = numbered ? [textBox(origin, options, String(v))] : [];
    if (v === made?.point) ring(middles[v], MOVE_RING_HALF, own, leg);
    else ring(middles[v], RING_HALF, own);
  }
  if (marks.of("ring", SPOT).length > 0 && to)
    ring(to, MOVE_RING_HALF, [], (ink) => {
      leg(ink);
      dr.drawCircle(to, SPOT_RADIUS, ink, ink);
    });
}
