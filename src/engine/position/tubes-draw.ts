/**
 * A planning game's drawing where its description draws `tubes`: a layer
 * whose value at a slot is the color of the ball in it (0 an empty slot),
 * tubes standing in rows on the board's quiet surface, each ball a disc of
 * its color with a symbol of its own on it, so no two colors are told apart
 * by hue alone (`render/symbols.ts`). A column of the grid is a tube and its
 * top row the tube's mouth; the balls sit at the bottom.
 *
 * Each tube repaints alone when its key changes; a frame with something in
 * flight (a pour's animation, a dragged run) paints the whole board, and the
 * frame after it paints the whole board again to take the flight off. The
 * run a `carry` gesture has picked up rises out of its tube, and one the
 * pointer drags hangs from it.
 *
 * A tube that `hangs` is a string of beads (`strings-draw.ts`), its cells,
 * keys and marks the same.
 */

import { clamp } from "../board/clamp.ts";
import { pointAlong } from "../board/plane.ts";
import { COL_BACKGROUND, COL_CURSOR } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Point, Rect } from "../contract/types.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import { LIFT } from "./carry-input.ts";
import type { PositionUi } from "./input.ts";
import type { Layers } from "./position-runtime.ts";
import type { PositionDrawState } from "./render.ts";
import {
  drawString,
  stringRun,
  strungBetween,
  strungFlight,
  strungSeconds,
} from "./strings-draw.ts";
import {
  COL_INSIDE,
  COL_WALL,
  drawBall,
  type Flight,
  type InFlight,
  ringRows,
  type TubeLook,
} from "./tubes-balls.ts";
import {
  goneStrings,
  slotRect,
  stringCursor,
  type TubeBoard,
  tubeAt,
  tubeBoard,
  tubesSize,
} from "./tubes-layout.ts";

export { tubesColors } from "./tubes-balls.ts";

/** What a board of tubes draws. */
export interface TubesDraw {
  readonly tubes: {
    /** The layer whose value is a ball's color, 0 where the slot is empty. */
    readonly layer: string;
    /** The view that says the color each string is tied to, where the tubes
     * hang. */
    readonly hangs?: string;
  };
}

/** The color each column of `s` is tied to, 0 for none. */
export type OwnColors = (
  s: Pick<PositionState<Layers, unknown>, "board" | "position">,
) => readonly number[];

/** How long a pour flies, in seconds: a move made dozens of times a board
 * sits at the short end of the 150–300 ms that interface motion guidelines
 * give a small element's move (Material Design 3, "Easing and duration"). */
export const POUR_SECONDS = 0.2;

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

const keyOf = (l: TubeLook): string =>
  `${l.balls.join("")}|${l.lifted === null ? "" : `${l.lifted.from}+${l.lifted.count}`}|${l.cursor ? 1 : 0}|${l.tone}|${l.ringed.join(",")}|${l.striped.join(",")}|${l.own}|${l.at}|${l.takenUp}`;

/** A tube's glass: its box with a round bottom, a line wide all round. A
 * circle is drawn about a pixel's center and stroked half a pixel past its
 * radius, so one of radius (ts - 1) / 2 covers exactly the ts pixels the walls
 * stand either side of. */
function drawGlass(dr: GameDrawing, inside: Rect, ts: number, tone: WinTone): void {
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
  glass(0, tone === WIN_NONE ? COL_INSIDE : winSlot(tone));
  // The mouth is open: the glass's top edge is not drawn.
  dr.drawRect(
    { x: inside.x, y: inside.y - wall, w: inside.w, h: wall },
    COL_BACKGROUND,
  );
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

  drawGlass(dr, inside, ts, l.tone);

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
  ringRows(dr, ts, l.ringed, slot);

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

function drawFlight(dr: GameDrawing, ts: number, f: Flight): void {
  for (const { at, color, grown } of f) {
    drawBall(dr, { x: at.x, y: at.y, w: ts, h: ts }, color, false, grown);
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
    const at = pointAlong(
      flightPath(start, end, hoverFrom, hoverTo, ts, midX),
      clamp(f * span - k * POUR_LAG, 0, 1),
    );
    return { color, at };
  });
  return { shown: left, flight: balls };
}

/** How many balls a pick up at row `from` of tube `t` takes. */
const heldRun = (
  values: ArrayLike<number>,
  b: TubeBoard,
  t: number,
  from: number,
): number =>
  b.hangs === true ? stringRun(values, b, t, from) : runFrom(values, b, t, from);

/** The balls on their way `animTime` into the move from `was` to `values`, or
 * `null` where no one pour made it. */
function movedFlight(
  b: TubeBoard,
  ts: number,
  was: ArrayLike<number>,
  values: ArrayLike<number>,
  strung: Parameters<typeof strungFlight>[4],
  animTime: number,
): InFlight | null {
  if (b.hangs === true) return strungFlight(b, ts, was, values, strung, animTime);
  const pour = pourBetween(was, values, b);
  return pour === null ? null : pourFlight(b, ts, was, values, pour, animTime);
}

/** How long the move from `was` to `now` takes to show. */
export function tubesMoveTime(
  draw: TubesDraw,
  ownColors: OwnColors | null,
  board: PositionBoard<unknown>,
  was: Layers,
  now: Layers,
): number {
  const b = tubeBoard(draw, board);
  if (ownColors === null) return POUR_SECONDS;
  const own = ownColors({ board, position: now });
  const { layer } = draw.tubes;
  const strung = strungBetween(was[layer], now[layer], b, own);
  return strung === null ? 0 : strungSeconds(b.h, strung.done);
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
  const run = heldRun(values, b, source.t, source.y);
  if (run <= 0) return null;
  const left = Array.from(values);
  for (let k = 0; k < run; k++) left[(source.y + k) * b.w + source.t] = 0;
  const x = pointer.x - Math.floor(ts / 2);
  const y = pointer.y - Math.floor(ts / 2);
  return {
    shown: left,
    flight: Array.from({ length: run }, (_, k) => ({
      color: values[(source.y + k) * b.w + source.t],
      at: { x, y: y + k * ts },
    })),
  };
}

// --- redraw -----------------------------------------------------------------

/** The tube and row a run is picked up from, and where the pointer that drags
 * it is, out of its tube, so that the run hangs from it: while in it, the run
 * is held up in place. */
function pickedUp(
  b: TubeBoard,
  ts: number,
  ui: PositionUi,
): { readonly t: number; readonly y: number; readonly out: Point | null } | null {
  const { lifted = null } = LIFT.peek(ui);
  if (lifted === null) return null;
  const t = lifted.from % b.w;
  const { dragged, pointer } = lifted;
  const out = dragged && pointer !== null && !within(tubeAt(b, ts, t).region, pointer);
  return { t, y: Math.floor(lifted.from / b.w), out: out ? pointer : null };
}

/** What string `t` shows beside its beads, `own` the color each is tied to: one
 * whose color has left the board is gone, once it is taken up. Nothing on a
 * board of tubes. */
function stringLooks(
  b: TubeBoard,
  own: readonly number[] | null,
  values: ArrayLike<number>,
  flying: InFlight | null,
  ui: PositionUi,
): (t: number) => Pick<TubeLook, "own" | "at" | "takenUp"> {
  if (own === null) return () => ({ own: 0, at: -1, takenUp: 0 });
  const { cursor } = ui;
  const { lifted = null } = LIFT.peek(ui);
  const up = flying?.takenUp ?? null;
  const gone = goneStrings(own, [
    ...Array.from(flying?.shown ?? values),
    ...(flying?.flight ?? []).map(({ color }) => color),
    ...(up === null ? [] : [up.color]),
  ]);
  const at =
    cursor?.visible === true
      ? stringCursor(values, b, cursor, lifted?.from ?? null)
      : -1;
  return (t) => ({
    own: gone[t] ? null : own[t],
    at: at >= 0 && at % b.w === t ? Math.floor(at / b.w) : -1,
    takenUp: up?.t === t ? up.slots : 0,
  });
}

/** What flies this frame: a pour or a run under way, or a run dragged by the
 * pointer; `null` where nothing does. */
function flyingNow<P extends Layers, B, M>(
  draw: TubesDraw,
  b: TubeBoard,
  ts: number,
  { prev, state, ui, animTime }: Frame<PositionState<P, B>, PositionUi, M>,
  source: ReturnType<typeof pickedUp>,
  own: readonly number[] | null,
): InFlight | null {
  const { layer } = draw.tubes;
  const values = state.position[layer];
  const moved =
    prev === null || animTime <= 0
      ? null
      : movedFlight(
          b,
          ts,
          prev.position[layer],
          values,
          { own: own ?? [], dropped: LIFT.peek(ui).dropped ?? null },
          animTime,
        );
  if (moved !== null || source === null || source.out === null) return moved;
  return dragFlight(b, ts, values, source, source.out);
}

/** Paint the board `draw` describes. */
export function redrawTubes<P extends Layers, B, M>(
  draw: TubesDraw,
  ownColors: OwnColors | null,
  dr: GameDrawing,
  ds: TubesDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const b = tubeBoard(draw, state.board);
  const { w, h } = b;
  const ts = ds.tileSize;
  const size = tubesSize(b, ts);
  const values = state.position[draw.tubes.layer];

  const source = pickedUp(b, ts, ui);
  const own = ownColors?.(state) ?? null;
  const flying = flyingNow(draw, b, ts, frame, source, own);
  const flight = flying?.flight ?? null;
  const shown: ArrayLike<number> = flying?.shown ?? values;

  if (ds.flying || flight !== null) {
    dr.drawRect({ x: 0, y: 0, w: size.w, h: size.h }, COL_BACKGROUND);
    dr.drawUpdate({ x: 0, y: 0, w: size.w, h: size.h });
    ds.tubes.fill("");
  }

  // The displayed step's marks, read from its words and from nowhere else.
  const marks = stepMarks(hint ?? frame.deadEnd);
  const ringed = new Set(marks.of("ring", CELL).map((p) => p.y * w + p.x));
  const striped = new Set(marks.of("stripes", CELL).map((p) => p.y * w + p.x));
  const cursor = ui.cursor;
  const strungAs = stringLooks(b, own, values, flying, ui);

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
        source !== null && source.t === t && source.out === null
          ? { from: source.y, count: heldRun(values, b, t, source.y) }
          : null,
      cursor: cursor?.visible === true && cursor.x === t,
      tone: flash.win(sweepStep(col, row)),
      ringed: rowsOf(ringed),
      striped: rowsOf(striped),
      ...strungAs(t),
    };
    const key = keyOf(look);
    if (key === ds.tubes[t]) continue;
    (b.hangs === true ? drawString : drawTube)(dr, b, ts, t, look);
    ds.tubes[t] = key;
  }

  if (flight !== null) drawFlight(dr, ts, flight);
  ds.flying = flight !== null;
}

const within = (r: Rect, p: Point): boolean =>
  p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
