/**
 * A planning game's drawing where its description draws `ropes`: a board of
 * holes, a rope's two ends pegged in two of them, each rope taut between the
 * ropes it is caught on (`hooked-ropes.ts`). A hole is a dark well and a peg
 * a disc of its rope's color. A rope is a string with a dark edge, and where
 * two cross, the one on top is painted again over the other: the higher of
 * the pair, or in a twist the one its crossing says. A pair's contacts at
 * one point are drawn as a twist (`hooked-ropes-twist.ts`): the two ropes
 * cross each other along a short stretch, over and under in turn, so a coil
 * shows its turns as crossings.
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
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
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
  tauten,
} from "./hooked-ropes.ts";
import { hookedOf } from "./hooked-ropes-layers.ts";
import { tweened } from "./hooked-ropes-tween.ts";
import {
  HOLE_RADIUS,
  PEG_RADIUS,
  type TwistedStrand,
  twistedStrands,
} from "./hooked-ropes-twist.ts";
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

/** What the board last drawn, by its layers, was drawn from: its shapes,
 * its ropes with their twists and the pegs they go round, and its free ropes,
 * which a frame with no move in it draws again. */
interface Shaped {
  readonly key: string;
  readonly shapes: Shapes;
  readonly twisted: readonly (TwistedStrand | null)[];
  readonly free: readonly number[];
}

interface RopesDrawState extends PositionDrawState {
  shaped: Shaped | null;
  /** The board a move glides from, kept apart so that neither board's
   * shapes are worked out again each frame. */
  before: Shaped | null;
}

/** A board of ropes has no tiles to cache. */
export const newRopesDrawState = (_: Size, tileSize: number): RopesDrawState => ({
  tileSize,
  tiles: new TileCache(0),
  shaped: null,
  before: null,
});

/** How long a move's ropes take to glide from their old lines to their new:
 * laid at once, a rope a move re-lays jumps, which reads as a fault. */
export const ROPE_TIME = 0.2;

/** How wide a rope's body is at `ts` a hole. */
const ropeWidth = (ts: number): number => Math.max(3, Math.round(ts / 9));

/** How wide its dark edge is on each side. */
const EDGE = 1;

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

/** The stretch of `line` from `back` pixels before the point `along` it
 * (segment index plus fraction) to `reach` pixels after it. */
function around(
  line: readonly Point[],
  along: number,
  reach: number,
  back: number = reach,
): Point[] {
  const s = Math.max(0, Math.min(Math.floor(along), line.length - 2));
  const t = along - s;
  const lerp = (p: Point, q: Point, f: number): Point => ({
    x: p.x + f * (q.x - p.x),
    y: p.y + f * (q.y - p.y),
  });
  const mid = lerp(line[s], line[s + 1], t);
  // Walks from `mid` toward one end, a vertex at a time, until `reach` is
  // spent.
  const walk = (vertices: readonly Point[], spend: number): Point[] => {
    const out: Point[] = [];
    let from = mid;
    let left = spend;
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
  const before = walk(line.slice(0, s + 1).reverse(), back);
  const ahead = walk(line.slice(s + 1), reach);
  return [...before.reverse(), mid, ...ahead];
}

/** A polyline `width` wide in `color`. */
function stroke(dr: GameDrawing, at: readonly Point[], color: number, width: number) {
  for (let k = 1; k < at.length; k++) dr.drawLine(at[k - 1], at[k], color, width);
}

/** A drawn rope: its points in pixels, and for each segment, the rope it
 * crosses there in a twist and whether it lies over it, or `null`. */
interface Strand {
  readonly at: readonly Point[];
  readonly over: TwistedStrand["over"];
}

/** Each rope's strand, its twists drawn, in pixels. */
function strands(
  twisted: readonly (TwistedStrand | null)[],
  pixel: (p: Point) => Point,
): (Strand | null)[] {
  return twisted.map((s) =>
    s === null ? null : { at: s.at.map(pixel), over: s.over },
  );
}

/** Whether `a` lies on top where its segment `i` crosses `b`'s segment `j`:
 * where either is a twist's crossing of the two, as the twist says; elsewhere
 * the higher of the pair. */
function onTop(
  board: HookedBoard,
  [sa, sb]: readonly [Strand, Strand],
  [a, b]: readonly [number, number],
  i: number,
  j: number,
): boolean {
  const mine = sa.over[i];
  if (mine != null && mine.rope === b) return mine.over;
  const theirs = sb.over[j];
  if (theirs != null && theirs.rope === a) return !theirs.over;
  return board.above[a][b];
}

/** How wide a rope's body is where it is twisted with another: narrower,
 * as a ply of the two, so that a coil's crossings, which come close, stay
 * apart. */
const plyWidth = (width: number): number => Math.max(2, Math.round(width * 0.7));

/** A rope's stretch: its edge, then its body, narrower in a twist. */
function paintRope(
  dr: GameDrawing,
  { at, over }: Strand,
  color: number,
  width: number,
): void {
  const wide = (k: number) => (over[k - 1] === null ? width : plyWidth(width));
  for (let k = 1; k < at.length; k++)
    dr.drawLine(at[k - 1], at[k], COL_EDGE, wide(k) + 2 * EDGE);
  for (let k = 1; k < at.length; k++) dr.drawLine(at[k - 1], at[k], color, wide(k));
}

/** What `board`, from its layers, is drawn from, worked out once a
 * position, kept in `slot`. */
function shapedOf(
  ds: RopesDrawState,
  board: HookedBoard,
  key: string,
  slot: "shaped" | "before" = "shaped",
): Shaped {
  const kept = ds[slot];
  if (kept?.key === key) return kept;
  const shapes = tauten(board);
  const made = {
    key,
    shapes,
    twisted: twistedStrands(board, shapes),
    free: freeRopes(board, () => shapes),
  };
  ds[slot] = made;
  return made;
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
    dr.drawCircle(mid, Math.max(2, Math.round(ts * HOLE_RADIUS)), COL_HOLE, COL_HOLE);
  }
}

/** Every rope but the held one, lowest first, then each crossing painted
 * again with its top rope over, the higher ropes' last, then the pegs, and a
 * rope over a peg it runs across where it lies over the peg's rope. */
function paintRopes(dr: GameDrawing, scene: RopesScene): void {
  const { board, drawn, held, width } = scene;
  const order = drawn
    .map((_, a) => a)
    .filter((a) => drawn[a] !== null && a !== held)
    .sort(
      (p, q) =>
        board.above[p].filter(Boolean).length - board.above[q].filter(Boolean).length,
    );
  for (const a of order) paintRope(dr, drawn[a] as Strand, COL_ROPE + a, width);
  paintTwists(dr, scene, order);
  // The body reaches past the edge, so the stretch leaves no edge across the
  // rope's own body.
  const { tops, unders } = crossingTops(board, drawn, order);
  for (const { a, along, sine } of tops) {
    const line = (drawn[a] as Strand).at;
    const room = roomAlong(line, along, unders.get(a) ?? [], width);
    paintOver(dr, scene, a, along, overReach(width, sine), room);
  }
  paintFolds(dr, scene, order);
  // A free rope lies over every rope it crosses.
  for (const a of scene.free) {
    if (!order.includes(a)) continue;
    const strand = drawn[a] as Strand;
    stroke(dr, strand.at, COL_SHINE, width + 2 * EDGE + 2 * shineOf(width));
    paintRope(dr, strand, COL_ROPE + a, width);
  }
  for (const a of order)
    for (const s of (board.ropes[a] ?? { ends: [] }).ends)
      paintPeg(dr, scene, scene.pixel(board.sockets[s]), a);
  // The peg painted over a rope run across it would say it lies under.
  for (const { rope, at } of acrossPegs(scene, order))
    paintOver(
      dr,
      scene,
      rope,
      alongAt((drawn[rope] as Strand).at, at),
      scene.pegR + 2 * EDGE + width,
    );
}

/** Each rope of `order` drawn across another's peg, and the peg, where it
 * lies over the peg's rope: a pair caught on each other has no order. */
function acrossPegs(
  { board, drawn, pixel, pegR }: RopesScene,
  order: readonly number[],
): { rope: number; at: Point }[] {
  const out: { rope: number; at: Point }[] = [];
  for (const rope of order)
    for (const pegged of order) {
      const line = (drawn[rope] as Strand).at;
      const caught = board.ropes[rope]?.hooks.some((h) => h.rope === pegged) ?? true;
      if (pegged === rope || caught || !board.above[rope][pegged]) continue;
      for (const s of board.ropes[pegged]?.ends ?? []) {
        const at = pixel(board.sockets[s]);
        if (line.some((p, i) => i > 0 && segmentDistance(at, line[i - 1], p) < pegR))
          out.push({ rope, at });
      }
    }
  return out;
}

/** Each twist's crossings, its top strand painted over the other: each run
 * of a strand that lies over the other, from where the two swing apart before
 * the crossing to where they do after it, its edge then its body, and the
 * body again a little past each end, over the edge's cap, where the rope
 * runs on. The run ends where the strands lie furthest apart, so neither
 * paints over the other's body there. */
function paintTwists(
  dr: GameDrawing,
  scene: RopesScene,
  order: readonly number[],
): void {
  const { drawn, width } = scene;
  for (const a of order) {
    const { at, over } = drawn[a] as Strand;
    for (let i = 0; i < over.length; i++) {
      if (over[i]?.over !== true) continue;
      let j = i;
      while (j + 1 < over.length && over[j + 1]?.over === true) j++;
      paintRope(
        dr,
        { at: at.slice(i, j + 2), over: over.slice(i, j + 1) },
        COL_ROPE + a,
        width,
      );
      for (const end of [i, j + 1])
        stroke(dr, around(at, end, EDGE + 1), COL_ROPE + a, plyWidth(width));
      i = j;
    }
  }
}

/** Where a rope folds back on itself, the stretch after the fold painted
 * over the one before it, edged, so the fold does not read as a cut end. */
function paintFolds(
  dr: GameDrawing,
  { drawn, width }: RopesScene,
  order: readonly number[],
) {
  for (const a of order) {
    const { at } = drawn[a] as Strand;
    for (const v of foldsOf(at))
      paintRope(dr, { at: ahead(at, v, 2 * width), over: [] }, COL_ROPE + a, width);
  }
}

/** The points of `line` where it turns back by more than {@link FOLD}. */
function foldsOf(line: readonly Point[]): number[] {
  const out: number[] = [];
  for (let v = 1; v + 1 < line.length; v++) {
    const [p, q, r] = [line[v - 1], line[v], line[v + 1]];
    const [u, w] = [
      { x: q.x - p.x, y: q.y - p.y },
      { x: r.x - q.x, y: r.y - q.y },
    ];
    const n = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
    if (n > 0 && (u.x * w.x + u.y * w.y) / n < Math.cos(FOLD)) out.push(v);
  }
  return out;
}

/** How sharply a rope turns to be folded back: past this angle, its two
 * stretches overlap by more than a rope's width near the turn. */
const FOLD = (2 * Math.PI) / 3;

/** The stretch of `line` from its point `v` on, `reach` pixels long. */
function ahead(line: readonly Point[], v: number, reach: number): Point[] {
  const out: Point[] = [line[v]];
  let left = reach;
  for (let k = v + 1; k < line.length && left > 0; k++) {
    const [p, q] = [line[k - 1], line[k]];
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const f = Math.min(1, left / d);
    out.push({ x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) });
    left -= d;
  }
  return out;
}

/** Where `line` crosses itself: along the later of the two stretches, which
 * is painted over the earlier, and along the earlier. */
function selfCrossings(line: readonly Point[]): { along: number; other: number }[] {
  const out: { along: number; other: number }[] = [];
  for (let j = 2; j + 1 < line.length; j++)
    for (const [x, y] of crossings(line.slice(0, j), line.slice(j, j + 2)))
      out.push({ along: j + y, other: x });
  return out;
}

/** A crossing painted again: the rope on top, where along it, and the sine
 * of the angle the two cross at. */
interface Top {
  readonly a: number;
  readonly along: number;
  readonly sine: number;
}

/** The sine of the angle between `line`'s segment at `x` and `other`'s at
 * `y` (each a segment index plus fraction). */
function sineAt(line: readonly Point[], x: number, other: readonly Point[], y: number) {
  const dir = (l: readonly Point[], t: number) => {
    // A crossing at a line's very start may lie a rounding error before it.
    const i = Math.max(0, Math.min(Math.floor(t), l.length - 2));
    return { x: l[i + 1].x - l[i].x, y: l[i + 1].y - l[i].y };
  };
  const [u, v] = [dir(line, x), dir(other, y)];
  const n = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return n === 0 ? 1 : Math.abs(u.x * v.y - u.y * v.x) / n;
}

/** How far either way of a crossing a rope's edged body, centered on its
 * own line, touches the other's: long where they cross at a shallow angle. */
const touching = (width: number, sine: number): number =>
  (width + 2 * EDGE) / Math.max(sine, 0.05);

/** How far either way of a crossing its top rope's edge is painted again:
 * past the other rope, so the repaint's end lies clear of it. */
const overReach = (width: number, sine: number): number =>
  Math.min(8 * width, touching(width, sine) + EDGE);

/** How far, in pixels, `line` is the rope's own from `along` it, back and
 * ahead: up to where it passes under another rope, so a repaint stops short
 * of the other's body, and its cap meets that rope's edge. */
function roomAlong(
  line: readonly Point[],
  along: number,
  unders: readonly { along: number; sine: number }[],
  width: number,
): { back: number; ahead: number } {
  // The body's cap reaches past its end by half its width, which the
  // distance at which two edged bodies touch counts.
  const here = arcAt(line, along);
  let [back, ahead] = [Infinity, Infinity];
  for (const u of unders) {
    const d = arcAt(line, u.along) - here;
    const clear = Math.max(0, Math.abs(d) - touching(width, u.sine));
    if (d > 0) ahead = Math.min(ahead, clear);
    else if (d < 0) back = Math.min(back, clear);
  }
  return { back, ahead };
}

/** How far along `line`, in pixels, its point `along` lies. */
function arcAt(line: readonly Point[], along: number): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const seg = Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y);
    if (along < i + 1) return total + (along - i) * seg;
    total += seg;
  }
  return total;
}

/** Each crossing of the ropes in `order` (lowest first) outside a twist: the
 * rope on top and where along it, the higher ropes' last; and each place a
 * rope crosses itself. */
function crossingTops(
  board: HookedBoard,
  drawn: readonly (Strand | null)[],
  order: readonly number[],
): { tops: Top[]; unders: Map<number, { along: number; sine: number }[]> } {
  const tops: Top[] = [];
  const unders = new Map<number, { along: number; sine: number }[]>();
  const under = (a: number, along: number, sine: number) =>
    unders.set(a, [...(unders.get(a) ?? []), { along, sine }]);
  for (const p of order)
    for (const q of order) {
      if (p >= q) continue;
      const [sp, sq] = [drawn[p] as Strand, drawn[q] as Strand];
      for (const [x, y] of crossings(sp.at, sq.at)) {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const top = onTop(board, [sp, sq], [p, q], i, j);
        const sine = sineAt(sp.at, x, sq.at, y);
        if (top) under(q, y, sine);
        else under(p, x, sine);
        if (sp.over[i]?.rope === q || sq.over[j]?.rope === p) continue;
        tops.push(top ? { a: p, along: x, sine } : { a: q, along: y, sine });
      }
    }
  for (const a of order) {
    const line = (drawn[a] as Strand).at;
    for (const { along, other } of selfCrossings(line))
      tops.push({ a, along, sine: sineAt(line, along, line, other) });
  }
  tops.sort((f, g) => order.indexOf(f.a) - order.indexOf(g.a));
  return { tops, unders };
}

/** Rope `a` painted again within `reach` pixels of the point `along` it, its
 * body reaching past its edge, and no further than `room` says. */
function paintOver(
  dr: GameDrawing,
  { drawn, width }: RopesScene,
  a: number,
  along: number,
  reach: number,
  room: { readonly back: number; readonly ahead: number } = {
    back: Infinity,
    ahead: Infinity,
  },
): void {
  const line = (drawn[a] as Strand).at;
  const past = 2 * EDGE + width / 2;
  const [back, ahead] = [room.back, room.ahead].map((r) => Math.min(reach + past, r));
  stroke(
    dr,
    around(line, along, Math.max(0, ahead - past), Math.max(0, back - past)),
    COL_EDGE,
    width + 2 * EDGE,
  );
  stroke(dr, around(line, along, ahead, back), COL_ROPE + a, width);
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
  paintRope(dr, strand, COL_ROPE + traced, width);
  for (const s of rope.ends) paintPeg(dr, scene, pixel(board.sockets[s]), traced);
}

/** Rope `a`'s peg at `at`. */
const paintPeg = (dr: GameDrawing, { pegR }: RopesScene, at: Point, a: number) =>
  dr.drawCircle(at, pegR, COL_ROPE + a, COL_EDGE);

/** The held ring round a peg at `at`. */
function paintHeld(dr: GameDrawing, { pegR }: RopesScene, at: Point): void {
  for (const d of [0, 1]) dr.drawCircle(at, pegR + 3 - d, -1, COL_HELD);
}

/** The rope a drag holds, its end at the pointer, over everything: straight
 * from the pointer to its first twist, or to its other end. The bends of
 * its line beside the socket it left, kept, pulled it back there and out in
 * a kink round nothing. */
function paintDragged(dr: GameDrawing, scene: RopesScene, lifted: Lifted): void {
  const { board, drawn, held, pixel } = scene;
  const rope = board.ropes[held];
  const strand = drawn[held];
  const pointer = lifted.pointer;
  if (rope === null || strand === null || pointer === null) return;
  const end = rope.ends[0] === lifted.from ? 0 : 1;
  const forward = end === 0 ? strand : reversed(strand);
  const twist = forward.over.findIndex((o) => o !== null);
  const from = twist < 0 ? forward.at.length - 1 : twist;
  const at = [pointer, ...forward.at.slice(from)];
  const over = [null, ...forward.over.slice(from)];
  paintRope(dr, { at, over }, COL_ROPE + held, scene.width);
  paintPeg(dr, scene, pixel(board.sockets[rope.ends[1 - end]]), held);
  paintPeg(dr, scene, pointer, held);
  paintHeld(dr, scene, pointer);
}

/** `strand` from its other end: segment `k` of it is segment `n - 2 - k`
 * of `strand`, `n` its points. */
function reversed({ at, over }: Strand): Strand {
  return { at: [...at].reverse(), over: over.slice(0, at.length - 1).reverse() };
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
  // would sit over the ropes and twists beside the peg.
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
  const { shapes, twisted, free } = shapedOf(
    ds,
    board,
    `${pegs.join()}/${tangle.join()}`,
  );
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
    pegR: Math.max(3, Math.round(ts * PEG_RADIUS)),
    pixel,
    cellAt: (c) => ({ x: b + (c % w) * ts, y: b + Math.floor(c / w) * ts }),
    drawn: strands(twisted, pixel),
    held:
      dragged === null
        ? -1
        : board.ropes.findIndex((r) => r?.ends.includes(dragged.from)),
    free,
    traced:
      traced === null ? -1 : board.ropes.findIndex((r) => r?.ends.includes(traced)),
  };
}

/** Each rope's line on the board a move glides from, in pixels. A drag
 * showed its end where it lands already, so that end starts there. */
function linesBefore<P extends Layers, B, M>(
  draw: RopesDraw["ropes"],
  ds: RopesDrawState,
  prev: PositionState<P, B>,
  { board, pixel, w }: RopesScene,
  { ui, dir }: Frame<PositionState<P, B>, PositionUi, M>,
): (Point[] | null)[] {
  const pegs = prev.position[draw.pegs];
  const tangle = prev.position[draw.tangle];
  const was = hookedOf(w, pegs, tangle);
  const { twisted } = shapedOf(ds, was, `${pegs.join()}/${tangle.join()}`, "before");
  return strands(twisted, pixel).map((strand, a) => {
    const now = board.ropes[a];
    const then = was.ropes[a];
    if (strand === null) return null;
    const at = [...strand.at];
    if (ui.dropped !== true || dir < 0 || now === null || then === null) return at;
    if (now.ends[0] !== then.ends[0]) at[0] = pixel(board.sockets[now.ends[0]]);
    if (now.ends[1] !== then.ends[1])
      at[at.length - 1] = pixel(board.sockets[now.ends[1]]);
    return at;
  });
}

/** The ropes `f` of the way from their lines before a move to their lines
 * after, each plain, lowest first, with its pegs: a twist's crossings are
 * drawn again once the ropes come to rest. */
function paintGliding(
  dr: GameDrawing,
  scene: RopesScene,
  from: readonly (Point[] | null)[],
  f: number,
): void {
  const { board, drawn, width } = scene;
  const height = (a: number) => (board.above[a] ?? []).filter(Boolean).length;
  const order = from.map((_, a) => a).sort((p, q) => height(p) - height(q));
  for (const a of order) {
    const at = tweened(from[a], drawn[a]?.at ?? null, f);
    if (at === null) continue;
    paintRope(dr, { at, over: at.map(() => null) }, COL_ROPE + a, width);
    paintPeg(dr, scene, at[0], a);
    paintPeg(dr, scene, at[at.length - 1], a);
  }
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
let pressed: { key: string; drawn: (TwistedStrand | null)[] } | null = null;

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
    if (pressed?.key !== key)
      pressed = { key, drawn: twistedStrands(board, tauten(board)) };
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
  const { prev, animTime } = frame;
  if (prev === null || animTime >= ROPE_TIME) paintRopes(dr, scene);
  else {
    const from = linesBefore(draw, ds as RopesDrawState, prev, scene, frame);
    paintGliding(dr, scene, from, animTime / ROPE_TIME);
  }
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
