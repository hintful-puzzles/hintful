/**
 * What a frame of a board of hooked ropes shows: each rope's line in pixels,
 * and at each place two cross, which lies over. A frame at rest shows the
 * board; one with an end dragged, that rope pulled to the pointer; and one in
 * a glide, the way from what the screen showed last to either.
 *
 * Every glide starts from the picture last painted, whatever it was of, so
 * nothing the player does makes a rope jump: a move, an undo, an end let go of
 * between holes, or a new move before the last came to rest.
 */

import { between, distance, lengthTo } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { type HookedBoard, lineOf, pegPoint } from "./board.ts";
import { type DrawnRope, drawnRopes, meetings, overAt, rounded } from "./drawn.ts";
import { tweened } from "./tween.ts";

/** A place two ropes cross, `a` not after `b`, or one crosses itself: the two
 * and their lines, how far along each, as a point's index and the way to the
 * next, and whether `a` lies over. */
export interface Meeting {
  readonly a: number;
  readonly b: number;
  readonly lines: readonly [readonly Point[], readonly Point[]];
  readonly x: number;
  readonly y: number;
  readonly over: boolean;
}

/** The ropes as a frame shows them: each one's line, `null` for one off the
 * board, how much of its width it has, less than all of it only on its way on
 * or off, and where they cross. */
export interface Picture {
  readonly lines: readonly (readonly Point[] | null)[];
  readonly sizes: readonly number[];
  readonly meets: readonly Meeting[];
}

/** An end a drag holds: the rope, which end, and where the drag has it. */
export interface Pulled {
  readonly rope: number;
  readonly end: 0 | 1;
  readonly at: Point;
}

/** Where every two of `lines` cross, `a` over as `over` says of the two at
 * the places given. */
function meetingsOf(
  lines: readonly (readonly Point[] | null)[],
  over: (a: number, x: number, b: number, y: number) => boolean | null,
): Meeting[] {
  const out: Meeting[] = [];
  for (const [a, s] of lines.entries())
    for (const [b, t] of lines.entries()) {
      if (s === null || t === null || b < a) continue;
      for (const [x, y] of meetings(s, t)) {
        // A rope's own stretches meet at every point of it.
        if (a === b && Math.floor(y) < Math.floor(x) + 2) continue;
        const above = over(a, x, b, y);
        if (above !== null) out.push({ a, b, lines: [s, t], x, y, over: above });
      }
    }
  return out;
}

/** The picture of `board` in pixels, with `pulled` where a drag has it: its
 * rope straight from there to its nearest bend, that stretch over everything
 * and the rest of the rope as it lies. */
export function pictureOf(
  board: HookedBoard,
  pixel: (p: Point) => Point,
  pulled: Pulled | null,
): Picture {
  const drawn = drawnRopes(board);
  if (pulled !== null) drawn[pulled.rope] = pulledRope(board, pulled);
  const last = (r: number) => board.ropes[r]?.bends.length ?? 0;
  /** Whether segment `i` of rope `r` is the stretch the drag pulls. */
  const aloft = (r: number, i: number) =>
    pulled?.rope === r && i === (pulled.end === 0 ? 0 : last(r));
  const lies = (a: number, x: number, b: number, y: number): boolean | null => {
    const [i, j] = [
      need(drawn[a], "a rope that crosses another").of[Math.floor(x)],
      need(drawn[b], "a rope that crosses another").of[Math.floor(y)],
    ];
    if (aloft(a, i) || aloft(b, j)) return a === b && i === j ? null : aloft(a, i);
    if (a !== b) return overAt(board.crossings, a, i, b, j);
    const own = board.crossings.find(
      (c) => c.a === a && c.b === a && c.i === i && c.j === j,
    );
    return own?.over ?? null;
  };
  const lines = drawn.map((s) => s?.at.map(pixel) ?? null);
  return { lines, sizes: lines.map(() => 1), meets: meetingsOf(lines, lies) };
}

/** The rope `pulled` holds as drawn, its end where the drag has it. */
function pulledRope(board: HookedBoard, { rope, end, at }: Pulled): DrawnRope {
  const line = lineOf(board, rope);
  line[end === 0 ? 0 : line.length - 1] = at;
  return rounded(line);
}

/** How far along `line` its place `x` (a point's index and the way to the
 * next) lies, as a part of its length. */
function partAt(line: readonly Point[], x: number): number {
  const total = lengthTo(line, Infinity);
  return total === 0 ? 0 : lengthTo(line, x) / total;
}

/** A crossing by how far along each of its two ropes it is, for telling it on
 * the ropes' lines a moment later. */
interface Placed {
  readonly a: number;
  readonly b: number;
  readonly u: number;
  readonly v: number;
  readonly over: boolean;
}

const placed = ({ meets }: Picture): Placed[] =>
  meets.map(({ a, b, lines: [s, t], x, y, over }) => ({
    a,
    b,
    u: partAt(s, x),
    v: partAt(t, y),
    over,
  }));

/** How much nearer a crossing of the far end of a glide must be to be taken
 * for one on the way: the ends' own crossings are theirs. */
const FAR = 0.5;

/** The way from one picture to another. */
export class Glide {
  private readonly was: readonly Placed[];
  private readonly will: readonly Placed[];

  constructor(
    private readonly from: Picture,
    private readonly to: Picture,
  ) {
    this.was = placed(from);
    this.will = placed(to);
  }

  /** The picture `f` of the way. */
  at(f: number): Picture {
    if (f <= 0) return this.from;
    if (f >= 1) return this.to;
    const { from, to } = this;
    const lines = to.lines.map((line, a) => tweened(from.lines[a] ?? null, line, f));
    const sizes = to.lines.map((line, a) => {
      const [then, now] = [from.lines[a] == null ? 0 : from.sizes[a], line ? 1 : 0];
      return then + (now - then) * f;
    });
    // Points stand evenly along a tweened line, so an index is a part of it.
    const n = (lines.find((l) => l !== null)?.length ?? 2) - 1;
    const meets = meetingsOf(lines, (a, x, b, y) => this.over(a, x / n, b, y / n, f));
    return { lines, sizes, meets };
  }

  /** Which of `a` and `b` lies over where they cross on the way: as at the
   * nearest crossing of the two at either end of it, or where neither end has
   * one, the higher. A rope crossing itself on the way alone shows nothing. */
  private over(a: number, u: number, b: number, v: number, f: number): boolean | null {
    let best: Placed | null = null;
    let least = Infinity;
    for (const [set, far] of [
      [this.was, FAR * f],
      [this.will, FAR * (1 - f)],
    ] as const)
      for (const c of set) {
        if (c.a !== a || c.b !== b) continue;
        const off = Math.abs(c.u - u) + Math.abs(c.v - v) + far;
        if (off < least) [best, least] = [c, off];
      }
    if (best !== null) return best.over;
    return a === b ? null : heightIn(this.to, a) >= heightIn(this.to, b);
  }
}

/** Part of the way a move is shown: how long it takes, in seconds, and the
 * picture so far of it, 0 to 1. */
export interface Leg {
  readonly time: number;
  at(f: number): Picture;
}

/** The picture `time` seconds into `legs`, one after the other. */
export function alongLegs(legs: readonly Leg[], time: number): Picture {
  let left = time;
  const last = legs[legs.length - 1];
  for (const leg of legs) {
    if (left < leg.time || leg === last) return leg.at(Math.min(1, left / leg.time));
    left -= leg.time;
  }
  throw new Error("hooked-ropes: a move shown in no legs");
}

/** How long the end a move carries, or the rope it takes out, is on its way
 * alone; and how long every rope then takes to come to rest. */
export const CARRY_TIME = 0.2;
export const SETTLE_TIME = 0.25;

/** Every rope on its way at once from one picture to another. */
export function glide(from: Picture, to: Picture, time = SETTLE_TIME): Leg {
  const way = new Glide(from, to);
  return { time, at: (f) => way.at(f) };
}

/** What a move did from one board to the next: the end it carried and where
 * to, or the rope it took out. */
type Made =
  | { readonly rope: number; readonly end: 0 | 1; readonly to: number }
  | { readonly rope: number; readonly end: null };

/** The one move between `before` and `after`, or `null` where more than one
 * lies between them, or none. */
function madeBetween(before: HookedBoard, after: HookedBoard): Made | null {
  const made = before.ropes.flatMap((r, rope): Made[] => {
    const now = after.ropes[rope];
    if (r === null) return [];
    if (now === null) return [{ rope, end: null }];
    return ([0, 1] as const).flatMap((end) =>
      now.ends[end] === r.ends[end] ? [] : [{ rope, end, to: now.ends[end] }],
    );
  });
  const back = before.ropes.some((r, a) => r === null && after.ropes[a] !== null);
  return made.length === 1 && !back ? made[0] : null;
}

/** What a move's way is shown from: the boards before the move and after it,
 * whether it is undone, and the picture on the screen, with whether that is of
 * a board at rest. */
export interface Shown {
  readonly before: HookedBoard;
  readonly after: HookedBoard;
  readonly undone: boolean;
  readonly shown: Picture;
  readonly resting: boolean;
}

/**
 * The way a move is shown, from what the screen shows to `to`, the board it
 * leads to at rest. A rope is let go only once what held it is out of its way,
 * so a move takes two legs: its end is carried to its hole, or its rope taken
 * out, with every other rope lying as it lay; then all come to rest. Undone,
 * the same the other way round. An end a drag has carried already has the
 * second leg alone.
 */
export function wayOf(
  { before, after, undone, shown, resting }: Shown,
  to: Picture,
  pixel: (p: Point) => Point,
): Leg[] {
  const made = madeBetween(before, after);
  if (made === null) return [glide(shown, to)];
  const { rope } = made;
  const start = pictureOf(before, pixel, null);
  /** The board before the move, with its move `f` of the way made and no other
   * rope stirred. */
  let carried: (f: number) => Picture;
  if (made.end === null) {
    const without: Picture = {
      ...start,
      lines: start.lines.map((l, a) => (a === rope ? null : l)),
      meets: start.meets.filter(({ a, b }) => a !== rope && b !== rope),
    };
    const out = new Glide(start, without);
    carried = (f) => out.at(f);
  } else {
    const { end, to: hole } = made;
    const home = need(before.ropes[rope], "the rope that moved").ends[end];
    const [p, q] = [home, hole].map((s) => pegPoint(before.sockets, s));
    carried = (f) => pictureOf(before, pixel, { rope, end, at: between(p, q, f) });
  }
  if (undone)
    return [glide(shown, carried(1)), { time: CARRY_TIME, at: (f) => carried(1 - f) }];
  if (resting) return [{ time: CARRY_TIME, at: carried }, glide(carried(1), to)];
  const [now, was] = [shown, start].map(({ lines }) => {
    const line = lines[rope];
    return line == null || made.end === null
      ? null
      : line[made.end * (line.length - 1)];
  });
  const byHand = now !== null && was !== null && distance(now, was) > 1;
  return byHand
    ? [glide(shown, to)]
    : [glide(shown, carried(1), CARRY_TIME), glide(carried(1), to)];
}

/** How many places rope `a` lies over another, less those it lies under. */
const heightIn = ({ meets }: Picture, a: number): number =>
  meets.reduce((n, m) => {
    if (m.a === m.b || (m.a !== a && m.b !== a)) return n;
    return n + ((m.a === a) === m.over ? 1 : -1);
  }, 0);

/** Where a drag has the end it took from the hole at `home`, its pointer at
 * `pointer`, a hole being `ts` wide: at home until the pointer leaves it, and
 * with the pointer a little way out, so the end never jumps to it. */
export function pulledTo(home: Point, pointer: Point, ts: number): Point {
  const f = (distance(pointer, home) / ts - HOLDS) / (FREE - HOLDS);
  return between(home, pointer, Math.min(1, Math.max(0, f)));
}

/** How far from its hole's middle a pointer leaves an end there, and from
 * where on the end is under it. */
const HOLDS = 0.3;
const FREE = 0.9;
