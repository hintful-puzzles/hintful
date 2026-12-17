/**
 * A planning game's drawing where its description draws `tubes`: a layer
 * whose value at a slot is the color of the ball in it (0 an empty slot),
 * tubes standing in rows on the board's quiet surface, each ball a disc of
 * its color with a symbol of its own on it, so no two colors are told apart
 * by hue alone (`render/piece.ts`). A column of the grid is a tube and its
 * top row the tube's mouth; the balls sit at the bottom.
 *
 * Each tube repaints alone when its key changes; a frame with something in
 * flight (a pour's animation, a dragged run) paints the whole board, and the
 * frame after it paints the whole board again to take the flight off. The
 * run a `carry` gesture has picked up rises out of its tube, and one the
 * pointer drags hangs from it.
 */

import { FREE, FREE_TEXT } from "../color/colors.ts";
import { cellSurface, GRID_DARK, HELD } from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawPiece } from "../render/piece.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import type { PositionDrawState } from "./render.ts";
import { slotRect, type TubeBoard, tubeAt, tubesSize } from "./tubes-layout.ts";

/** What a board of tubes draws. */
export interface TubesDraw {
  readonly tubes: {
    /** The layer whose value is a ball's color, 0 where the slot is empty. */
    readonly layer: string;
  };
}

/** How long a pour flies, in seconds: a move made dozens of times a board
 * sits at the short end of the 150–300 ms that interface motion guidelines
 * give a small element's move (Material Design 3, "Easing and duration"). */
export const POUR_SECONDS = 0.2;

/** The most colors a ball may be, and so the symbols there are. */
const MOST = FREE.length;

// --- palette ----------------------------------------------------------------

/** The tube's glass, round its inside. */
const COL_WALL = FIRST_GAME_SLOT;
/** The inside of a tube. */
const COL_INSIDE = FIRST_GAME_SLOT + 1;
/** The ring round each ball of the run picked up. */
const COL_HELD = FIRST_GAME_SLOT + 2;
/** A ball of color `v` is `COL_BALL + v - 1`, its symbol `COL_SYMBOL + v - 1`. */
const COL_BALL = FIRST_GAME_SLOT + 3;
export const COL_SYMBOL = COL_BALL + MOST;

export function tubesColors(background: Color): Color[] {
  const out = rolePalette(background);
  // The glass is a line round the tube, strong enough to read as one on the
  // plain board.
  out[COL_WALL] = GRID_DARK;
  out[COL_INSIDE] = cellSurface(background);
  out[COL_HELD] = HELD;
  for (let i = 0; i < MOST; i++) {
    out[COL_BALL + i] = FREE[i];
    out[COL_SYMBOL + i] = FREE_TEXT[i];
  }
  return out;
}

// --- one ball ---------------------------------------------------------------

type Poly = readonly (readonly [number, number])[];

function circle(r: number, n: number): Poly {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  });
}

function bar(hw: number, hh: number): Poly {
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
}

function rotated(pts: Poly, a: number): Poly {
  return pts.map(([x, y]) => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
  ]);
}

function star(): Poly {
  return Array.from({ length: 10 }, (_, k) => {
    const r = k % 2 === 0 ? 1 : 0.42;
    const a = -Math.PI / 2 + (Math.PI * k) / 5;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  });
}

/**
 * The symbol of each color, in the order of `FREE`: a dot, a triangle, a
 * square, a diamond, a plus, a cross, a ring, a bar, a star and a triangle
 * standing on its point. Each as polygons round the ball's middle, in units
 * of the symbol's half width.
 */
const SYMBOLS: readonly Poly[][] = [
  [circle(0.45, 12)],
  [
    [
      [0, -0.9],
      [0.85, 0.65],
      [-0.85, 0.65],
    ],
  ],
  [bar(0.7, 0.7)],
  [
    [
      [0, -0.95],
      [0.75, 0],
      [0, 0.95],
      [-0.75, 0],
    ],
  ],
  [bar(0.95, 0.28), bar(0.28, 0.95)],
  [rotated(bar(0.95, 0.22), Math.PI / 4), rotated(bar(0.95, 0.22), -Math.PI / 4)],
  [],
  [bar(0.9, 0.3)],
  [star()],
  [
    [
      [0, 0.9],
      [0.85, -0.65],
      [-0.85, -0.65],
    ],
  ],
];
/** Which symbol is a ring, drawn as two circles rather than a polygon. */
const RING_SYMBOL = 6;

/** A ball of color `v` in the slot box `cell`, ringed as held where `held`. */
function drawBall(dr: GameDrawing, cell: Rect, v: number, held: boolean): void {
  const i = v - 1;
  if (held) drawPiece(dr, cell, "disc", COL_HELD);
  drawPiece(dr, cell, "disc", COL_BALL + i, held ? 0.78 : 1);
  const cx = cell.x + cell.w / 2;
  const cy = cell.y + cell.h / 2;
  const r = cell.w * (held ? 0.15 : 0.18);
  if (i % SYMBOLS.length === RING_SYMBOL) {
    dr.drawCircle({ x: cx, y: cy }, r * 0.8, -1, COL_SYMBOL + i);
    dr.drawCircle({ x: cx, y: cy }, r * 0.8 - 1, -1, COL_SYMBOL + i);
    return;
  }
  for (const poly of SYMBOLS[i % SYMBOLS.length]) {
    const pts = poly.map(([x, y]) => ({ x: cx + x * r, y: cy + y * r }));
    dr.drawPolygon(pts, COL_SYMBOL + i, COL_SYMBOL + i);
  }
}

// --- draw state -------------------------------------------------------------

export interface TubesDrawState extends PositionDrawState {
  /** What each tube last showed, as its key; "" before it is drawn. */
  readonly tubes: string[];
  /** Whether the last frame drew something in flight, which the next frame
   * paints the whole board over. */
  flying: boolean;
}

export const newTubesDrawState = (
  { w }: TubeBoard,
  tileSize: number,
): TubesDrawState => ({
  tileSize,
  // A tube's key is a string, which a tile's words cannot hold.
  tiles: new TileCache(0),
  tubes: new Array<string>(w).fill(""),
  flying: false,
});

// --- one tube ---------------------------------------------------------------

interface TubeLook {
  /** Each slot's ball, row 0 the mouth. */
  readonly balls: readonly number[];
  /** The row of the top ball of the run lifted out, and how many it is. */
  readonly lifted: { readonly from: number; readonly count: number } | null;
  readonly cursor: boolean;
  readonly tone: WinTone;
  /** Slots, by row, the hint rings, and a rival's stripes cover. */
  readonly ringed: readonly number[];
  readonly striped: readonly number[];
}

const keyOf = (l: TubeLook): string =>
  `${l.balls.join("")}|${l.lifted === null ? "" : `${l.lifted.from}+${l.lifted.count}`}|${l.cursor ? 1 : 0}|${l.tone}|${l.ringed.join(",")}|${l.striped.join(",")}`;

/** The box round several slots of one tube. */
function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: x1 - x, h: y1 - y };
}

function drawTube(
  dr: GameDrawing,
  b: TubeBoard,
  ts: number,
  t: number,
  l: TubeLook,
): void {
  const { region, inside } = tubeAt(b, ts, t);
  dr.clip(region);
  dr.drawRect(region, COL_BACKGROUND);

  // The glass: the inside's box with a round bottom, a line wide all round.
  // A circle is drawn about a pixel's center and stroked half a pixel past
  // its radius, so one of radius (ts - 1) / 2 covers exactly the ts pixels
  // the walls stand either side of.
  const r = (ts - 1) / 2;
  const wall = Math.max(1, Math.floor(ts / 18));
  const glass = (d: number, color: number) => {
    dr.drawRect(
      {
        x: inside.x - d,
        y: inside.y - d,
        w: inside.w + 2 * d,
        h: inside.h - ts / 2 + d,
      },
      color,
    );
    dr.drawCircle(
      { x: inside.x + r, y: inside.y + inside.h - 1 - r },
      r + d,
      color,
      color,
    );
  };
  glass(wall, COL_WALL);
  glass(0, l.tone === WIN_NONE ? COL_INSIDE : winSlot(l.tone));
  // The mouth is open: the glass's top edge is not drawn.
  dr.drawRect(
    { x: inside.x, y: inside.y - wall, w: inside.w, h: wall },
    COL_BACKGROUND,
  );

  const lift = Math.floor(ts * 0.6);
  const held = (y: number) =>
    l.lifted !== null && y >= l.lifted.from && y < l.lifted.from + l.lifted.count;
  // Where row y's ball is drawn, lifted out of the tube when it is picked up,
  // and so where a mark on it goes with it.
  const slot = (y: number): Rect => ({
    x: inside.x,
    y: inside.y + y * ts - (held(y) ? lift : 0),
    w: ts,
    h: ts,
  });
  for (let y = 0; y < b.h; y++) {
    const v = l.balls[y];
    if (v !== 0) drawBall(dr, slot(y), v, held(y));
  }

  // Stripes keep this far in from the walls and the foot, so that none falls
  // outside the glass where its bottom is round.
  const rim = Math.ceil(ts * 0.15);
  for (const y of l.striped) {
    const { x, y: top } = slot(y);
    const h = y === b.h - 1 ? ts - rim : ts;
    dr.drawHatch({ x: x + rim, y: top, w: ts - 2 * rim, h }, hatchPeriod(ts));
  }
  // One ring round each unbroken span of rows, so a ring never claims a slot
  // between two it names.
  let start = 0;
  for (let k = 1; k <= l.ringed.length; k++) {
    if (k < l.ringed.length && l.ringed[k] === l.ringed[k - 1] + 1) continue;
    const box = around(l.ringed.slice(start, k).map(slot));
    dr.drawRing(box, NOTHING_TO_CLEAR, Math.max(2, Math.floor(ts / 14)));
    start = k;
  }

  // The cursor: a bar under the tube, clear of the balls.
  if (l.cursor) {
    const y = inside.y + inside.h + Math.floor(ts / 6);
    dr.drawRect(
      { x: inside.x, y, w: inside.w, h: Math.max(2, Math.floor(ts / 10)) },
      COL_CURSOR,
    );
  }
  dr.unclip();
  dr.drawUpdate(region);
}

// --- what is in flight ------------------------------------------------------

/** Balls in the air, all of one color: the top left of each one's slot box. */
interface Flight {
  readonly color: number;
  readonly balls: readonly Point[];
}

function drawFlight(dr: GameDrawing, ts: number, f: Flight): void {
  for (const at of f.balls) {
    drawBall(dr, { x: at.x, y: at.y, w: ts, h: ts }, f.color, false);
    dr.drawUpdate({ x: at.x, y: at.y, w: ts, h: ts });
  }
}

/** How many balls tube `t` of `values` holds. */
const heightOf = (values: ArrayLike<number>, b: TubeBoard, t: number): number => {
  let n = 0;
  for (let y = 0; y < b.h; y++) if (values[y * b.w + t] !== 0) n++;
  return n;
};

/** How many balls of the top ball's color lie in an unbroken run from the
 * ball at row `from` of tube `t` down. */
function runFrom(
  values: ArrayLike<number>,
  b: TubeBoard,
  t: number,
  from: number,
): number {
  const color = values[from * b.w + t];
  if (color === 0) return 0;
  let n = 0;
  while (from + n < b.h && values[(from + n) * b.w + t] === color) n++;
  return n;
}

/** The pour between two boards one pour apart: the tube that lost balls, the
 * one that gained them, and how many. */
function pourBetween(
  a: ArrayLike<number>,
  c: ArrayLike<number>,
  b: TubeBoard,
): { from: number; to: number; count: number } | null {
  let from = -1;
  let to = -1;
  for (let t = 0; t < b.w; t++) {
    const d = heightOf(c, b, t) - heightOf(a, b, t);
    if (d < 0) from = t;
    if (d > 0) to = t;
  }
  if (from < 0 || to < 0) return null;
  return { from, to, count: heightOf(c, b, to) - heightOf(a, b, to) };
}

/** How far behind the ball before it each ball of a pour sets off, as a share
 * of one ball's flight, so the run streams out rather than sliding as a
 * column through the tubes beside it. */
const POUR_LAG = 0.25;

/**
 * The way one ball flies from slot box `a` to slot box `b`: up out of its
 * tube into its row's headroom (`hoverA`, clear of every mouth), across in
 * the headroom of the row it lands in (`hoverB`), and down into its slot.
 *
 * Between rows it goes by the gap beside its tube, toward the other tube, or
 * toward the board's middle `midX` where that tube stands right below: no
 * way between the rows is clear of glass, and over a gap a ball overlaps only
 * a quarter of each wall, where any other way crosses a tube.
 */
function flightPath(
  a: Point,
  b: Point,
  hoverA: number,
  hoverB: number,
  ts: number,
  midX: number,
): Point[] {
  const path = [a, { x: a.x, y: hoverA }];
  if (hoverA !== hoverB) {
    const right = Math.abs(b.x - a.x) < ts ? a.x + ts / 2 < midX : b.x > a.x;
    // A tube is ts wide and the gap beside it half that, so a ball over the
    // gap's middle stands three quarters of a ball to the side.
    const gap = a.x + (right ? 0.75 : -0.75) * ts;
    path.push({ x: gap, y: hoverA }, { x: gap, y: hoverB });
  }
  path.push({ x: b.x, y: hoverB }, b);
  return path;
}

/** The point `f` of the way along `path`, measured by length. */
function along(path: readonly Point[], f: number): Point {
  const legs = path
    .slice(1)
    .map((p, k) => Math.hypot(p.x - path[k].x, p.y - path[k].y));
  let d = Math.min(1, Math.max(0, f)) * legs.reduce((x, y) => x + y, 0);
  for (let k = 0; k < legs.length; k++) {
    if (d <= legs[k] || k === legs.length - 1) {
      const t = legs[k] === 0 ? 1 : Math.min(1, d / legs[k]);
      return {
        x: path[k].x + (path[k + 1].x - path[k].x) * t,
        y: path[k].y + (path[k + 1].y - path[k].y) * t,
      };
    }
    d -= legs[k];
  }
  return path[path.length - 1];
}

/** What a frame shows of the tubes while balls are out of them, and the
 * balls. */
interface InFlight {
  readonly shown: ArrayLike<number>;
  readonly flight: Flight;
}

/** The balls of `pour`, `animTime` into the move from `was` to `values`: the
 * run is out of the tube it left and not yet in the one it reaches. */
function pourFlight(
  b: TubeBoard,
  ts: number,
  was: ArrayLike<number>,
  values: ArrayLike<number>,
  pour: NonNullable<ReturnType<typeof pourBetween>>,
  animTime: number,
): InFlight {
  const { w, h } = b;
  const f = Math.min(1, animTime / POUR_SECONDS);
  const left = Array.from(values);
  const landed = h - heightOf(values, b, pour.to);
  const color = values[landed * w + pour.to];
  for (let k = 0; k < pour.count; k++) left[(landed + k) * w + pour.to] = 0;
  const fromTop = slotRect(b, ts, (h - heightOf(was, b, pour.from)) * w + pour.from);
  const toTop = slotRect(b, ts, landed * w + pour.to);
  const hoverFrom = tubeAt(b, ts, pour.from).region.y;
  const hoverTo = tubeAt(b, ts, pour.to).region.y;
  const midX = tubesSize(b, ts).w / 2;
  const span = 1 + (pour.count - 1) * POUR_LAG;
  // Ball k of the run, from the top, leaves k-th and lands the deepest
  // still empty: the top ball goes first and comes to rest lowest.
  const balls = Array.from({ length: pour.count }, (_, k) => {
    const start = { x: fromTop.x, y: fromTop.y + k * ts };
    const end = { x: toTop.x, y: toTop.y + (pour.count - 1 - k) * ts };
    return along(
      flightPath(start, end, hoverFrom, hoverTo, ts, midX),
      f * span - k * POUR_LAG,
    );
  });
  return { shown: left, flight: { color, balls } };
}

/** The run lifted from `source`, hanging from `pointer` as it stood in its
 * tube; `null` where there is no run there. */
function dragFlight(
  b: TubeBoard,
  ts: number,
  values: ArrayLike<number>,
  source: { readonly t: number; readonly y: number },
  pointer: Point,
): InFlight | null {
  const run = runFrom(values, b, source.t, source.y);
  if (run <= 0) return null;
  const left = Array.from(values);
  for (let k = 0; k < run; k++) left[(source.y + k) * b.w + source.t] = 0;
  const x = pointer.x - Math.floor(ts / 2);
  const y = pointer.y - Math.floor(ts / 2);
  return {
    shown: left,
    flight: {
      color: values[source.y * b.w + source.t],
      balls: Array.from({ length: run }, (_, k) => ({ x, y: y + k * ts })),
    },
  };
}

// --- redraw -----------------------------------------------------------------

/** Paint the board `draw` describes. */
export function redrawTubes<P extends Layers, B, M>(
  draw: TubesDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { prev, state, ui, animTime, flash, hint } = frame;
  const state_ = ds as TubesDrawState;
  const b: TubeBoard = state.board;
  const { w, h } = b;
  const ts = ds.tileSize;
  const size = tubesSize(b, ts);
  const values = state.position[draw.tubes.layer];

  const { lifted = null } = ui;
  const source =
    lifted === null ? null : { t: lifted.from % w, y: Math.floor(lifted.from / w) };
  /** Whether the pointer that drags the lifted run is out of its tube, so
   * that the run hangs from it: while in it, the run is held up in place. */
  const dragging =
    lifted?.dragged === true &&
    lifted.pointer !== null &&
    source !== null &&
    !within(tubeAt(b, ts, source.t).region, lifted.pointer);
  // What flies this frame: a pour under way, or a run dragged by the pointer.
  const was = prev === null ? null : prev.position[draw.tubes.layer];
  const pour = was !== null && animTime > 0 ? pourBetween(was, values, b) : null;
  const flying =
    was !== null && pour !== null
      ? pourFlight(b, ts, was, values, pour, animTime)
      : dragging && lifted?.pointer && source !== null
        ? dragFlight(b, ts, values, source, lifted.pointer)
        : null;
  const flight = flying?.flight ?? null;
  const shown: ArrayLike<number> = flying?.shown ?? values;

  if (state_.flying || flight !== null) {
    dr.drawRect({ x: 0, y: 0, w: size.w, h: size.h }, COL_BACKGROUND);
    dr.drawUpdate({ x: 0, y: 0, w: size.w, h: size.h });
    state_.tubes.fill("");
  }

  // The displayed step's marks, read from its words and from nowhere else.
  const marks = stepMarks(hint ?? frame.deadEnd);
  const ringed = new Set(marks.of("ring", CELL).map((p) => p.y * w + p.x));
  const striped = new Set(marks.of("stripes", CELL).map((p) => p.y * w + p.x));
  const cursor = ui.cursor;

  for (let t = 0; t < w; t++) {
    const { col, row } = tubeAt(b, ts, t);
    const rowsOf = (set: ReadonlySet<number>) => {
      const out: number[] = [];
      for (let y = 0; y < h; y++) if (set.has(y * w + t)) out.push(y);
      return out;
    };
    const look: TubeLook = {
      balls: Array.from({ length: h }, (_, y) => shown[y * w + t]),
      lifted:
        source !== null && source.t === t && !dragging
          ? { from: source.y, count: runFrom(values, b, t, source.y) }
          : null,
      cursor: cursor?.visible === true && cursor.x === t,
      tone: flash.win(sweepStep(col, row)),
      ringed: rowsOf(ringed),
      striped: rowsOf(striped),
    };
    const key = keyOf(look);
    if (key === state_.tubes[t]) continue;
    drawTube(dr, b, ts, t, look);
    state_.tubes[t] = key;
  }

  if (flight !== null) drawFlight(dr, ts, flight);
  state_.flying = flight !== null;
}

const within = (r: Rect, p: Point): boolean =>
  p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
