/**
 * A planning game's drawing where its description draws `ropes`: a board of
 * holes, a rope's two ends pegged in two of them, each rope taut between the
 * ropes it is caught on (`hooked-ropes.ts`). A hole is a dark well and a peg
 * a disc of its rope's color. A rope is a string with a dark edge, and where
 * two cross, the one on top is painted again over the other: the higher of
 * the pair, or at a hook the leg that lies over there. A hook is drawn as two
 * V's caught in each other: each rope's bend is pushed back past the other
 * rope, so the legs of the two cross beside the contact, one leg of each
 * over and one under. Where the two run nearly straight through the
 * contact, no nudge can show that (two near-straight strands cross an odd
 * number of times), and where a pair is wound round more than once at one
 * point, a coil, the turns do not show; either is drawn as a knot, a bead
 * of both ropes' colors, with a coil's turns written on it.
 *
 * A free rope, which the player may take out, shines: a light halo round
 * its body, painted over the ropes it lies on, as it lies over every rope
 * it crosses.
 *
 * The cursor is corner brackets round a hole, a peg picked up wears the held
 * ring, and a peg the pointer drags is drawn at the pointer, its rope
 * following over everything, as an end lifted goes over every rope in its
 * way. A rope a press holds along its body is painted over everything, so
 * the player sees which one letting go takes. Ropes cross anywhere, so every
 * frame is painted whole.
 */

import { FREE } from "../color/colors.ts";
import { cellSurface, GRID_DARK, HELD, INK, PAPER } from "../color/palette.ts";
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
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import {
  crossings,
  freeRopes,
  type HookedBoard,
  type Shapes,
  straightOverPegs,
  tauten,
} from "./hooked-ropes.ts";
import { hookedOf } from "./hooked-ropes-layers.ts";
import type { Lifted, PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

/** What a board of hooked ropes draws: the layers the ID's `ropes` segment
 * writes. */
export interface RopesDraw {
  readonly ropes: {
    /** The layer of pegs, 0 an empty hole. */
    readonly pegs: string;
    /** The layer of the ropes' contacts and height order. */
    readonly tangle: string;
  };
}

const COL_BOARD = FIRST_GAME_SLOT;
const COL_HOLE = FIRST_GAME_SLOT + 1;
const COL_EDGE = FIRST_GAME_SLOT + 2;
const COL_HELD = FIRST_GAME_SLOT + 3;
/** The halo of a free rope. */
const COL_SHINE = FIRST_GAME_SLOT + 4;
/** The first of the ropes' colors, one a rope, which tell the ropes apart
 * and mean nothing else. */
const COL_ROPE = FIRST_GAME_SLOT + 5;

export function ropesColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_BOARD] = cellSurface(background);
  out[COL_HOLE] = GRID_DARK;
  out[COL_EDGE] = INK;
  out[COL_HELD] = HELD;
  out[COL_SHINE] = PAPER;
  for (const [k, color] of FREE.entries()) out[COL_ROPE + k] = color;
  return out;
}

/** The shapes of the board last drawn, by its layers, which a frame with no
 * move in it draws again. */
interface RopesDrawState extends PositionDrawState {
  shaped: { key: string; shapes: Shapes } | null;
}

/** A board of ropes has no tiles to cache. */
export const newRopesDrawState = (_: Size, tileSize: number): RopesDrawState => ({
  tileSize,
  tiles: new TileCache(0),
  shaped: null,
});

/** How wide a rope's body is at `ts` a hole. */
const ropeWidth = (ts: number): number => Math.max(3, Math.round(ts / 9));

/** How wide its dark edge is on each side. */
const EDGE = 1;

/** A drawn rope: its points in pixels, and at each, the contact it is, or
 * `null` at an end. */
interface Strand {
  readonly at: readonly Point[];
  readonly contact: readonly (number | null)[];
}

/** How far a rope's two legs must pull its bend aside, as the length of the
 * sum of their unit vectors, for the bend to show as a V: below it the rope
 * runs within about twenty degrees of straight through the contact. */
const BENT = 0.35;

/** The unit vector along `v`, or `null` for one of no length. */
function unit(v: Point): Point | null {
  const n = Math.hypot(v.x, v.y);
  return n < 1e-9 ? null : { x: v.x / n, y: v.y / n };
}

/** Each rope's strand: its shape in pixels, each contact pushed back from
 * the way its legs pull it, by `back` pixels, so that a hook's two bends lie
 * each past the other rope. */
function strands(
  board: HookedBoard,
  shapes: Shapes,
  pixel: (p: Point) => Point,
  back: number,
): (Strand | null)[] {
  return shapes.map((shape, a) => {
    const rope = board.ropes[a];
    if (shape === null || rope === null) return null;
    const at = shape.map((p, i) => {
      const here = pixel(p);
      if (i === 0 || i === shape.length - 1) return here;
      const [prev, next] = [pixel(shape[i - 1]), pixel(shape[i + 1])];
      const ways = [prev, next].map((q) => unit({ x: q.x - here.x, y: q.y - here.y }));
      const sum =
        ways[0] === null || ways[1] === null
          ? null
          : { x: ways[0].x + ways[1].x, y: ways[0].y + ways[1].y };
      const pull = sum === null || Math.hypot(sum.x, sum.y) < BENT ? null : unit(sum);
      // A knot is drawn where the rope runs straight through.
      return pull === null
        ? here
        : { x: here.x - back * pull.x, y: here.y - back * pull.y };
    });
    const contact = shape.map((_, i) =>
      i === 0 || i === shape.length - 1 ? null : rope.hooks[i - 1].id,
    );
    return { at, contact };
  });
}

/** The contact rope `a`'s segment `i` leaves or reaches that rope `b` shares,
 * nearer the end of the segment at `t` along it, with the leg the segment is
 * of `a` there: 0 toward `a`'s first end. */
function hookAt(
  board: HookedBoard,
  strand: Strand,
  a: number,
  b: number,
  i: number,
  t: number,
): { id: number; leg: 0 | 1 } | null {
  const rope = board.ropes[a];
  if (rope === null) return null;
  const sides: [number, 0 | 1][] = [
    [i, 1],
    [i + 1, 0],
  ];
  if (t > 0.5) sides.reverse();
  for (const [v, leg] of sides) {
    const id = strand.contact[v];
    if (id === null || id === undefined) continue;
    if (rope.hooks[v - 1].rope === b) return { id, leg };
  }
  return null;
}

/** Whether `a` lies on top where its segment `i`, at `t` along it, crosses
 * `b`'s segment `j` at `u`: at a hook the two share, its leg that lies over
 * there; elsewhere the higher of the pair. */
function onTop(
  board: HookedBoard,
  [sa, sb]: readonly [Strand, Strand],
  [a, b]: readonly [number, number],
  [i, t]: readonly [number, number],
  [j, u]: readonly [number, number],
): boolean {
  const mine = hookAt(board, sa, a, b, i, t);
  const theirs = hookAt(board, sb, b, a, j, u);
  if (mine !== null && theirs !== null && mine.id === theirs.id) {
    const hook = board.ropes[a]?.hooks.find((h) => h.id === mine.id);
    return hook?.overLeg === mine.leg;
  }
  return board.above[a][b];
}

/** Where along `line` (segment index plus fraction) it comes nearest `p`. */
function alongAt(line: readonly Point[], p: Point): number {
  let best = { along: 0, d: Infinity };
  for (let s = 0; s + 1 < line.length; s++) {
    const [a, b] = [line[s], line[s + 1]];
    const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t =
      len2 === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2),
          );
    const d = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
    if (d < best.d) best = { along: s + t, d };
  }
  return best.along;
}

/** The stretch of `line` within `reach` pixels either way of the point `along`
 * it (segment index plus fraction). */
function around(line: readonly Point[], along: number, reach: number): Point[] {
  const s = Math.max(0, Math.min(Math.floor(along), line.length - 2));
  const t = along - s;
  const lerp = (p: Point, q: Point, f: number): Point => ({
    x: p.x + f * (q.x - p.x),
    y: p.y + f * (q.y - p.y),
  });
  const mid = lerp(line[s], line[s + 1], t);
  // Walks from `mid` toward one end, a vertex at a time, until `reach` is
  // spent.
  const walk = (vertices: readonly Point[]): Point[] => {
    const out: Point[] = [];
    let from = mid;
    let left = reach;
    for (const v of vertices) {
      const d = Math.hypot(v.x - from.x, v.y - from.y);
      if (d >= left) {
        out.push(lerp(from, v, left / d));
        return out;
      }
      out.push(v);
      left -= d;
      from = v;
    }
    return out;
  };
  const back = walk(line.slice(0, s + 1).reverse());
  const ahead = walk(line.slice(s + 1));
  return [...back.reverse(), mid, ...ahead];
}

/** A polyline `width` wide in `color`. */
function stroke(dr: GameDrawing, at: readonly Point[], color: number, width: number) {
  for (let k = 1; k < at.length; k++) dr.drawLine(at[k - 1], at[k], color, width);
}

/** A rope's stretch: its edge, then its body. */
function paintRope(
  dr: GameDrawing,
  at: readonly Point[],
  color: number,
  width: number,
): void {
  stroke(dr, at, COL_EDGE, width + 2 * EDGE);
  stroke(dr, at, color, width);
}

/** A knot: the point, the two ropes, and how many times they are wound
 * round each other there. */
interface Knot {
  readonly at: Point;
  readonly ropes: readonly [number, number];
  readonly turns: number;
}

/** The contacts drawn as knots: each point where a pair is wound round more
 * than once, or where a strand was not bent, with its turns. */
function knotsOf(
  board: HookedBoard,
  shapes: Shapes,
  drawn: readonly (Strand | null)[],
  pixel: (p: Point) => Point,
): Knot[] {
  const knots: Knot[] = [];
  for (const [a, rope] of board.ropes.entries()) {
    const shape = shapes[a];
    const strand = drawn[a];
    if (rope === null || shape === null || strand === null) continue;
    rope.hooks.forEach((hook, k) => {
      // Each pair once, from its lower rope.
      if (hook.rope < a) return;
      const at = pixel(shape[k + 1]);
      const near = (p: Point) => Math.hypot(p.x - at.x, p.y - at.y) < 0.5;
      const straight = near(strand.at[k + 1]);
      const turns = rope.hooks.filter(
        (h, i) => h.rope === hook.rope && near(pixel(shape[i + 1])),
      ).length;
      if (!straight && turns < 2) return;
      if (knots.some((n) => n.ropes[1] === hook.rope && near(n.at))) return;
      knots.push({ at, ropes: [a, hook.rope], turns });
    });
  }
  return knots;
}

/** A knot: a bead edged dark, half in each rope's color, split across, and
 * a coil's turns written on it. */
function paintKnot(dr: GameDrawing, { at, ropes, turns }: Knot, r: number): void {
  dr.drawCircle(at, r + EDGE, COL_EDGE, COL_EDGE);
  dr.drawCircle(at, r, COL_ROPE + ropes[0], COL_ROPE + ropes[0]);
  const half = Array.from({ length: 9 }, (_, i) => {
    const t = Math.PI * (0.25 + i / 8);
    return { x: at.x + r * Math.cos(t), y: at.y + r * Math.sin(t) };
  });
  dr.drawPolygon(half, COL_ROPE + ropes[1], COL_ROPE + ropes[1]);
  if (turns < 2) return;
  dr.drawText(
    at,
    {
      fontType: "variable",
      size: Math.round(1.4 * r),
      align: "center",
      baseline: "mathematical",
    },
    COL_EDGE,
    String(turns),
  );
}

/** The board's ropes, from `board`'s layers, and their shapes, solved once a
 * position. */
function shapedOf(ds: RopesDrawState, board: HookedBoard, key: string): Shapes {
  if (ds.shaped?.key !== key) ds.shaped = { key, shapes: tauten(board) };
  return ds.shaped.shapes;
}

/** What every part of one frame is painted from. */
interface RopesScene {
  readonly board: HookedBoard;
  readonly shapes: Shapes;
  readonly ts: number;
  readonly w: number;
  readonly h: number;
  /** A rope's body's width. */
  readonly width: number;
  readonly pegR: number;
  readonly pixel: (p: Point) => Point;
  readonly cellAt: (c: number) => Point;
  readonly drawn: readonly (Strand | null)[];
  /** The rope a drag holds, painted apart, or -1. */
  readonly held: number;
  /** The ropes that are free. */
  readonly free: readonly number[];
  /** The rope a press holds along its body, painted over everything, or
   * -1. */
  readonly traced: number;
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
    dr.drawCircle(mid, Math.max(2, Math.round(ts / 6)), COL_HOLE, COL_HOLE);
  }
}

/** Every rope but the held one, lowest first, then each crossing painted
 * again with its top rope over, the higher ropes' last, then the pegs, a
 * straight rope over a peg it lies over, and the knots. */
function paintRopes(dr: GameDrawing, scene: RopesScene): void {
  const { board, drawn, held, width } = scene;
  const order = drawn
    .map((_, a) => a)
    .filter((a) => drawn[a] !== null && a !== held)
    .sort(
      (p, q) =>
        board.above[p].filter(Boolean).length - board.above[q].filter(Boolean).length,
    );
  for (const a of order) paintRope(dr, (drawn[a] as Strand).at, COL_ROPE + a, width);
  // The body reaches past the edge, so the stretch leaves no edge across the
  // rope's own body.
  for (const { a, along } of crossingTops(board, drawn, order))
    paintOver(dr, scene, a, along, 2 * width);
  // A free rope lies over every rope it crosses.
  for (const a of scene.free) {
    if (!order.includes(a)) continue;
    const at = (drawn[a] as Strand).at;
    stroke(dr, at, COL_SHINE, width + 2 * EDGE + 2 * shineOf(width));
    paintRope(dr, at, COL_ROPE + a, width);
  }
  for (const a of order)
    for (const s of (board.ropes[a] ?? { ends: [] }).ends)
      paintPeg(dr, scene, scene.pixel(board.sockets[s]), a);
  // A straight rope run over a peg lies over it where it lies over the
  // peg's rope: the peg painted over it would say it lies under.
  for (const { rope, socket, pegged } of straightOverPegs(board)) {
    if (!order.includes(rope) || !board.above[rope][pegged]) continue;
    const along = alongAt(
      (drawn[rope] as Strand).at,
      scene.pixel(board.sockets[socket]),
    );
    paintOver(dr, scene, rope, along, scene.pegR + 2 * EDGE + width);
  }
  // After the pegs: the taut drawing pulls a hook round a rope's end onto
  // its peg, where a peg painted later hid a coil of several turns.
  for (const knot of knotsOf(board, scene.shapes, drawn, scene.pixel))
    if (knot.ropes[0] !== held && knot.ropes[1] !== held)
      paintKnot(dr, knot, Math.max(3, Math.round(1.6 * width)));
}

/** Each crossing of the ropes in `order` (lowest first): the rope on top
 * and where along it, the higher ropes' last. */
function crossingTops(
  board: HookedBoard,
  drawn: readonly (Strand | null)[],
  order: readonly number[],
): { a: number; along: number }[] {
  const tops: { a: number; along: number }[] = [];
  for (const p of order)
    for (const q of order) {
      if (p >= q) continue;
      const [sp, sq] = [drawn[p] as Strand, drawn[q] as Strand];
      for (const [x, y] of crossings(sp.at, sq.at)) {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const top = onTop(board, [sp, sq], [p, q], [i, x - i], [j, y - j]);
        tops.push(top ? { a: p, along: x } : { a: q, along: y });
      }
    }
  return tops.sort((f, g) => order.indexOf(f.a) - order.indexOf(g.a));
}

/** Rope `a` painted again within `reach` pixels of the point `along` it, its
 * body reaching past its edge. */
function paintOver(
  dr: GameDrawing,
  { drawn, width }: RopesScene,
  a: number,
  along: number,
  reach: number,
): void {
  const line = (drawn[a] as Strand).at;
  stroke(dr, around(line, along, reach), COL_EDGE, width + 2 * EDGE);
  stroke(dr, around(line, along, reach + 2 * EDGE + width / 2), COL_ROPE + a, width);
}

/** How wide a free rope's halo is beyond its edge, on each side. */
const shineOf = (width: number): number => Math.max(2, Math.round(width / 2));

/** The rope a press holds, painted over everything with its pegs. */
function paintTraced(dr: GameDrawing, scene: RopesScene): void {
  const { board, drawn, traced, width, pixel } = scene;
  const rope = board.ropes[traced];
  const strand = drawn[traced];
  if (rope === null || strand === null) return;
  if (scene.free.includes(traced))
    stroke(dr, strand.at, COL_SHINE, width + 2 * EDGE + 2 * shineOf(width));
  paintRope(dr, strand.at, COL_ROPE + traced, width);
  for (const s of rope.ends) paintPeg(dr, scene, pixel(board.sockets[s]), traced);
}

/** Rope `a`'s peg at `at`. */
const paintPeg = (dr: GameDrawing, { pegR }: RopesScene, at: Point, a: number) =>
  dr.drawCircle(at, pegR, COL_ROPE + a, COL_EDGE);

/** The held ring round a peg at `at`. */
function paintHeld(dr: GameDrawing, { pegR }: RopesScene, at: Point): void {
  for (const d of [0, 1]) dr.drawCircle(at, pegR + 3 - d, -1, COL_HELD);
}

/** The rope a drag holds, its end at the pointer, over everything. */
function paintDragged(dr: GameDrawing, scene: RopesScene, lifted: Lifted): void {
  const { board, drawn, held, pixel } = scene;
  const rope = board.ropes[held];
  const strand = drawn[held];
  const pointer = lifted.pointer;
  if (rope === null || strand === null || pointer === null) return;
  const end = rope.ends[0] === lifted.from ? 0 : 1;
  const at = [...strand.at];
  at[end === 0 ? 0 : at.length - 1] = pointer;
  paintRope(dr, at, COL_ROPE + held, scene.width);
  paintPeg(dr, scene, pixel(board.sockets[rope.ends[1 - end]]), held);
  paintPeg(dr, scene, pointer, held);
  paintHeld(dr, scene, pointer);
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
  // Round the peg, not the hole's square: a hook is pulled to a peg it
  // bends round, and a knot there would sit under a ring as wide as the
  // square.
  const r = pegR + Math.max(4, Math.round(ts * 0.08));
  for (const p of marks.of("ring", CELL)) {
    const at = cellAt(index(p));
    const box = { x: at.x + half - r, y: at.y + half - r, w: 2 * r, h: 2 * r };
    dr.drawRing(box, NOTHING_TO_CLEAR, 2);
  }
  for (const p of marks.of("outline", CELL)) {
    const at = cellAt(index(p));
    const mid = { x: at.x + half, y: at.y + half };
    for (const d of [0, 1]) dr.drawCircle(mid, r - d, -1, COL_HINT_OUTLINE);
  }
  if (ui.cursor?.visible !== true) return;
  const at = cellAt(ui.cursor.y * w + ui.cursor.x);
  const thick = Math.max(2, ts >> 4);
  drawRectCorners(dr, at.x + half, at.y + half, half - 2, COL_CURSOR, thick);
}

/** The scene of `state`'s board at `ts` a hole, with the rope a drag holds. */
function sceneOf<P extends Layers, B>(
  draw: RopesDraw["ropes"],
  ds: RopesDrawState,
  state: PositionState<P, B>,
  ui: PositionUi,
  dragged: Lifted | null,
): RopesScene {
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = border(ts);
  const pegs = state.position[draw.pegs];
  const tangle = state.position[draw.tangle];
  const board = hookedOf(w, pegs, tangle);
  const shapes = shapedOf(ds, board, `${pegs.join()}/${tangle.join()}`);
  const pixel = (p: Point): Point => ({
    x: b + p.x * ts + ts / 2,
    y: b + p.y * ts + ts / 2,
  });
  const width = ropeWidth(ts);
  const traced = ui.traced ?? null;
  return {
    board,
    shapes,
    ts,
    w,
    h,
    width,
    pegR: Math.max(3, Math.round(ts * 0.22)),
    pixel,
    cellAt: (c) => ({ x: b + (c % w) * ts, y: b + Math.floor(c / w) * ts }),
    drawn: strands(board, shapes, pixel, width + 2 * EDGE),
    held:
      dragged === null
        ? -1
        : board.ropes.findIndex((r) => r?.ends.includes(dragged.from)),
    free: freeRopes(board, () => shapes),
    traced:
      traced === null ? -1 : board.ropes.findIndex((r) => r?.ends.includes(traced)),
  };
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

/** The shapes last solved for a press, by the board's layers. */
let pressedShapes: { key: string; shapes: Shapes } | null = null;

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
    if (pressedShapes?.key !== key) pressedShapes = { key, shapes: tauten(board) };
    const b = border(ts);
    const pixel = (q: Point): Point => ({
      x: b + q.x * ts + ts / 2,
      y: b + q.y * ts + ts / 2,
    });
    const reach = ropeWidth(ts) / 2 + Math.max(4, Math.round(ts * 0.2));
    let best: { rope: number; d: number } | null = null;
    pressedShapes.shapes.forEach((shape, a) => {
      if (shape === null) return;
      const at = shape.map(pixel);
      let d = Infinity;
      for (let i = 0; i + 1 < at.length; i++)
        d = Math.min(d, segmentDistance(p, at[i], at[i + 1]));
      const higher = best !== null && d === best.d && board.above[a][best.rope];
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
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const lifted = ui.lifted ?? null;
  const dragged = lifted?.dragged === true && lifted.pointer !== null ? lifted : null;
  const scene = sceneOf(draw, ds as RopesDrawState, state, ui, dragged);
  const marks = stepMarks(hint ?? frame.deadEnd);
  const index = (p: Point) => p.y * scene.w + p.x;
  paintHoles(dr, scene, flash, new Set(marks.of("stripes", CELL).map(index)));
  paintRopes(dr, scene);
  if (scene.traced >= 0) paintTraced(dr, scene);
  if (lifted !== null && dragged === null)
    paintHeld(dr, scene, scene.pixel(scene.board.sockets[lifted.from]));
  if (dragged !== null && scene.held >= 0) paintDragged(dr, scene, dragged);
  paintMarks(dr, scene, marks, ui);
  const b = border(scene.ts);
  dr.drawUpdate({
    x: 0,
    y: 0,
    w: scene.w * scene.ts + 2 * b,
    h: scene.h * scene.ts + 2 * b,
  });
}
