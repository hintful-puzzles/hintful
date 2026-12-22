/**
 * A planning game's drawing where its description draws `ropes`: a board of
 * holes, a rope's two ends pegged in two of them, each rope along its line
 * with a loop at each bend (`hooked-ropes-loops.ts`). A hole is a dark well
 * and a peg a disc of its rope's color. A rope is a string with a dark edge,
 * and ropes are painted from the lowest up (`hooked-ropes-layering.ts`), so
 * they lie on each other.
 *
 * Every frame is of a picture (`hooked-ropes-picture.ts`): the board at rest,
 * an end where a drag has it, or the way to either from what the screen showed
 * last, so no rope jumps. Nothing marks a rope that is free: finding it is
 * the player's (the owner's playtest).
 *
 * The cursor is corner brackets round a hole, a peg picked up wears the held
 * ring, and a peg the pointer drags is drawn at the pointer, its rope
 * pulled straight to it over everything, as an end lifted goes over every
 * rope in its way. A rope a press holds along its body wears the held ring on
 * both its pegs, so the player sees which one letting go takes. Ropes cross
 * anywhere, so every frame is painted whole.
 */

import { FREE } from "../color/colors.ts";
import { cellSurface, GRID_DARK, HELD, INK } from "../color/palette.ts";
import {
  COL_CURSOR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Size } from "../contract/types.ts";
import { drawRectCorners } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
import type { MovingDrawState } from "../render/motion.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import { type HookedBoard, liesOn } from "./hooked-ropes.ts";
import { layered, stretch } from "./hooked-ropes-layering.ts";
import { hookedOf } from "./hooked-ropes-layers.ts";
import type { Strand } from "./hooked-ropes-loops.ts";
import {
  Glide,
  type Picture,
  type Pulled,
  pictureOf,
  pulledTo,
} from "./hooked-ropes-picture.ts";
import { HOLE_RADIUS, PEG_RADIUS, strandsOf } from "./hooked-ropes-strands.ts";
import type { Lifted, PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

/** What a board of hooked ropes draws: the layers the ID's `ropes` segment
 * writes. */
export interface RopesDraw {
  readonly ropes: {
    /** The layer of pegs, 0 an empty hole. */
    readonly pegs: string;
    /** The layer of the ropes' bends and crossings. */
    readonly tangle: string;
  };
}

const COL_BOARD = FIRST_GAME_SLOT;
const COL_HOLE = FIRST_GAME_SLOT + 1;
const COL_EDGE = FIRST_GAME_SLOT + 2;
const COL_HELD = FIRST_GAME_SLOT + 3;
/** The first of the ropes' colors, one a rope, which tell the ropes apart
 * and mean nothing else. */
const COL_ROPE = FIRST_GAME_SLOT + 4;

export function ropesColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_BOARD] = cellSurface(background);
  out[COL_HOLE] = GRID_DARK;
  out[COL_EDGE] = INK;
  out[COL_HELD] = HELD;
  for (const [k, color] of FREE.entries()) out[COL_ROPE + k] = color;
  return out;
}

/** What a glide goes on from. */
interface RopesMotion {
  /** The glide on screen: the picture it left and the way from there, which
   * board it goes to, and how far it was at its last frame. */
  readonly glide: {
    readonly from: Picture;
    readonly way: Glide;
    readonly key: string;
    readonly time: number;
  } | null;
  /** What the screen shows, which the next glide starts from. */
  readonly shown: Picture | null;
}

interface RopesDrawState extends PositionDrawState, MovingDrawState<RopesMotion> {
  /** The board last drawn, by its layers, at rest: a frame with no move in it
   * draws it again. */
  resting: { readonly key: string; readonly picture: Picture } | null;
}

/** A board of ropes has no tiles to cache. */
export const newRopesDrawState = (_: Size, tileSize: number): RopesDrawState => ({
  tileSize,
  tiles: new TileCache(0),
  resting: null,
  motion: { glide: null, shown: null },
});

/** How long a move's ropes take to glide from their old lines to their new:
 * laid at once, a rope a move re-lays jumps, which reads as a fault. */
export const ROPE_TIME = 0.25;

/** How wide a rope's body is at `ts` a hole. */
const ropeWidth = (ts: number): number => Math.max(3, Math.round(ts / 9));

/** How wide its dark edge is on each side. */
const EDGE = 1;

/** A polyline `width` wide in `color`. */
function stroke(dr: GameDrawing, at: readonly Point[], color: number, width: number) {
  for (let k = 1; k < at.length; k++) dr.drawLine(at[k - 1], at[k], color, width);
}

/** What every part of one frame is painted from. */
interface RopesScene {
  readonly board: HookedBoard;
  /** The board, by its layers. */
  readonly key: string;
  readonly ts: number;
  readonly w: number;
  readonly h: number;
  /** A rope's body's width. */
  readonly width: number;
  readonly pegR: number;
  readonly pixel: (p: Point) => Point;
  readonly cellAt: (c: number) => Point;
}

/** The surface, the win flash and a step's stripes on it, and the holes. */
function paintHoles(
  dr: GameDrawing,
  { ts, w, h, cellAt }: RopesScene,
  flash: Frame<unknown, unknown, unknown>["flash"],
  striped: ReadonlySet<number>,
): void {
  dr.drawRect(
    { x: 0, y: 0, w: w * ts + 2 * border(ts), h: h * ts + 2 * border(ts) },
    COL_BOARD,
  );
  for (let c = 0; c < w * h; c++) {
    const at = cellAt(c);
    const tone = flash.win(sweepStep(c % w, Math.floor(c / w)));
    if (tone !== WIN_NONE) dr.drawRect({ ...at, w: ts, h: ts }, winSlot(tone));
    if (striped.has(c)) dr.drawHatch({ ...at, w: ts, h: ts }, hatchPeriod(ts));
    const mid = { x: at.x + ts / 2, y: at.y + ts / 2 };
    dr.drawCircle(mid, Math.max(2, Math.round(ts * HOLE_RADIUS)), COL_HOLE, COL_HOLE);
  }
}

/** The width a rope has that is `size` of the way on the board. */
const widthAt = (width: number, size: number): number =>
  Math.max(1, Math.round(width * size));

/** Every rope of `picture` from the lowest up, each piece its edge, then its
 * body, then the pegs it ends in. Where a rope is cut, the body runs on over
 * the next piece's, so no edge lies across it. The peg of `pulled`, in the
 * air, is left to be painted over everything. */
function paintRopes(
  dr: GameDrawing,
  { width, pegR }: RopesScene,
  picture: Picture,
  pulled: Pulled | null,
): void {
  // As far from a peg's middle as a rope's edge still touches it.
  const reach = pegR + width / 2 + EDGE;
  for (const { rope, from, to, past: most } of layered(picture, reach)) {
    const line = picture.lines[rope] as readonly Point[];
    const size = picture.sizes[rope];
    const wide = widthAt(width, size);
    const past = Math.min(most, 2 * EDGE + wide / 2);
    stroke(dr, stretch(line, from, to), COL_EDGE, wide + 2 * EDGE);
    stroke(dr, stretch(line, from - past, to + past), COL_ROPE + rope, wide);
    const ends = [...(from === 0 ? [0] : []), ...(to === Infinity ? [1] : [])] as (
      | 0
      | 1
    )[];
    for (const end of ends)
      if (pulled?.rope !== rope || pulled.end !== end)
        paintPeg(dr, pegR * size, endOf(line, end), rope);
  }
}

const endOf = (line: readonly Point[], end: 0 | 1): Point =>
  line[end === 0 ? 0 : line.length - 1];

/** Rope `a`'s peg at `at`, `r` in radius. */
function paintPeg(dr: GameDrawing, r: number, at: Point, a: number): void {
  if (r >= 1) dr.drawCircle(at, r, COL_ROPE + a, COL_EDGE);
}

/** The held ring round a peg at `at`. */
function paintHeld(dr: GameDrawing, { pegR }: RopesScene, at: Point): void {
  for (const d of [0, 1]) dr.drawCircle(at, pegR + 3 - d, -1, COL_HELD);
}

/** A step's rings and outlines, and the cursor. */
function paintMarks(
  dr: GameDrawing,
  { ts, w, cellAt, pegR }: RopesScene,
  marks: ReturnType<typeof stepMarks>,
  ui: PositionUi,
): void {
  const half = Math.floor(ts / 2);
  const index = (p: Point) => p.y * w + p.x;
  // Round the peg, not the hole's square: a ring as wide as the square
  // would sit over the ropes beside the peg.
  const r = pegR + Math.max(4, Math.round(ts * 0.08));
  for (const p of marks.of("ring", CELL)) {
    const at = cellAt(index(p));
    const box = { x: at.x + half - r, y: at.y + half - r, w: 2 * r, h: 2 * r };
    dr.drawRing(box, NOTHING_TO_CLEAR, 2);
  }
  // The outline is a box, the shape it has in every game, so that it and
  // the ring round the next peg differ by more than their color.
  for (const p of marks.of("outline", CELL)) {
    const at = cellAt(index(p));
    const box = { x: at.x + half - r, y: at.y + half - r, w: 2 * r, h: 2 * r };
    drawMarkSides(dr, { box, outer: 0, inner: 2 }, MARK_ALL, COL_HINT_OUTLINE);
  }
  if (ui.cursor?.visible !== true) return;
  const at = cellAt(ui.cursor.y * w + ui.cursor.x);
  const thick = Math.max(2, ts >> 4);
  drawRectCorners(dr, at.x + half, at.y + half, half - 2, COL_CURSOR, thick);
}

/** The scene of `state`'s board. */
function sceneOf<P extends Layers, B>(
  draw: RopesDraw["ropes"],
  { tileSize: ts }: RopesDrawState,
  state: PositionState<P, B>,
): RopesScene {
  const { w, h } = state.board;
  const b = border(ts);
  const [pegs, tangle] = [state.position[draw.pegs], state.position[draw.tangle]];
  return {
    board: hookedOf(w, pegs, tangle),
    key: `${pegs.join()}/${tangle.join()}`,
    ts,
    w,
    h,
    width: ropeWidth(ts),
    pegR: Math.max(3, Math.round(ts * PEG_RADIUS)),
    pixel: (p) => ({ x: b + p.x * ts + ts / 2, y: b + p.y * ts + ts / 2 }),
    cellAt: (c) => ({ x: b + (c % w) * ts, y: b + Math.floor(c / w) * ts }),
  };
}

/** The end `lifted` holds, where the drag has it. */
function pulledBy(
  { board, pixel, ts }: RopesScene,
  { from, dragged, pointer }: Lifted,
): Pulled | null {
  const rope = board.ropes.findIndex((r) => r?.ends.includes(from));
  if (!dragged || pointer === null || rope < 0) return null;
  const at = pulledTo(pixel(board.sockets[from]), pointer, ts);
  const corner = pixel({ x: 0, y: 0 });
  return {
    rope,
    end: board.ropes[rope]?.ends[0] === from ? 0 : 1,
    at: { x: (at.x - corner.x) / ts, y: (at.y - corner.y) / ts },
  };
}

/** The picture of this frame, which it leaves as the one shown: the board at
 * rest or with an end pulled, or on the way there from what the screen showed
 * when the glide began. */
function pictured<P extends Layers, B, M>(
  draw: RopesDraw["ropes"],
  ds: RopesDrawState,
  scene: RopesScene,
  pulled: Pulled | null,
  { prev, animTime }: Frame<PositionState<P, B>, PositionUi, M>,
): Picture {
  const { board, key, pixel } = scene;
  if (ds.resting?.key !== key)
    ds.resting = { key, picture: pictureOf(board, pixel, null) };
  const to = pulled === null ? ds.resting.picture : pictureOf(board, pixel, pulled);
  if (prev === null || animTime >= ROPE_TIME) {
    ds.motion = { glide: null, shown: to };
    return to;
  }
  let { glide } = ds.motion;
  if (glide === null || glide.key !== key || animTime < glide.time) {
    const from =
      ds.motion.shown ?? pictureOf(sceneOf(draw, ds, prev).board, pixel, null);
    glide = { from, way: new Glide(from, to), key, time: animTime };
  } else {
    // An end pulled anew moves where the glide goes.
    const way = pulled === null ? glide.way : new Glide(glide.from, to);
    glide = { ...glide, way, time: animTime };
  }
  const shown = glide.way.at(animTime / ROPE_TIME);
  ds.motion = { glide, shown };
  return shown;
}

/** How far from `p` the segment from `a` to `b` comes. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t =
    len2 === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2),
        );
  return Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
}

/** The ropes last drawn for a press, by the board's layers. */
let pressed: { key: string; drawn: (Strand | null)[] } | null = null;

/** Where a press lands on a board of ropes: the hole of the first end of the
 * rope drawn nearest the pointer, within a fingertip's reach of its body, or
 * `null` where none is. The top one of two equally near. */
export function ropeAt<P extends Layers, B>({ ropes: draw }: RopesDraw) {
  return (
    state: PositionState<P, B>,
    { tileSize: ts }: { readonly tileSize: number },
    p: Point,
  ): number | null => {
    const pegs = state.position[draw.pegs];
    const tangle = state.position[draw.tangle];
    const board = hookedOf(state.board.w, pegs, tangle);
    const key = `${state.board.w}:${pegs.join()}/${tangle.join()}`;
    if (pressed?.key !== key) pressed = { key, drawn: strandsOf(board) };
    const b = border(ts);
    const pixel = (q: Point): Point => ({
      x: b + q.x * ts + ts / 2,
      y: b + q.y * ts + ts / 2,
    });
    const reach = ropeWidth(ts) / 2 + Math.max(4, Math.round(ts * 0.2));
    let best: { rope: number; d: number } | null = null;
    pressed.drawn.forEach((strand, a) => {
      if (strand === null) return;
      const at = strand.at.map(pixel);
      let d = Infinity;
      for (let i = 0; i + 1 < at.length; i++)
        d = Math.min(d, segmentDistance(p, at[i], at[i + 1]));
      const higher = best !== null && d === best.d && liesOn(board, a, best.rope);
      if (d <= reach && (best === null || d < best.d || higher)) best = { rope: a, d };
    });
    const found = best as { rope: number; d: number } | null;
    return found === null ? null : (board.ropes[found.rope]?.ends[0] ?? null);
  };
}

/** Paint the board `draw` describes. */
export function redrawRopes<P extends Layers, B, M>(
  { ropes: draw }: RopesDraw,
  dr: GameDrawing,
  drawState: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const ds = drawState as RopesDrawState;
  const scene = sceneOf(draw, ds, state);
  const { board, pegR, pixel } = scene;
  const lifted = ui.lifted ?? null;
  const pulled = lifted === null ? null : pulledBy(scene, lifted);
  const marks = stepMarks(hint ?? frame.deadEnd);
  const index = (p: Point) => p.y * scene.w + p.x;
  paintHoles(dr, scene, flash, new Set(marks.of("stripes", CELL).map(index)));
  const picture = pictured(draw, ds, scene, pulled, frame);
  paintRopes(dr, scene, picture, pulled);
  if (pulled !== null) {
    const at = endOf(picture.lines[pulled.rope] as readonly Point[], pulled.end);
    paintPeg(dr, pegR, at, pulled.rope);
    paintHeld(dr, scene, at);
  } else if (lifted !== null) paintHeld(dr, scene, pixel(board.sockets[lifted.from]));
  const traced = board.ropes.find((r) => r?.ends.includes(ui.traced ?? -1));
  for (const s of traced?.ends ?? []) paintHeld(dr, scene, pixel(board.sockets[s]));
  paintMarks(dr, scene, marks, ui);
  const b = border(scene.ts);
  dr.drawUpdate({
    x: 0,
    y: 0,
    w: scene.w * scene.ts + 2 * b,
    h: scene.h * scene.ts + 2 * b,
  });
}
