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
import type { Point } from "../../contract/types.ts";
import { type HookedBoard, lineOf } from "./board.ts";
import { type DrawnRope, drawnRopes, meetings, overAt, rounded } from "./drawn.ts";
import { tweened } from "./tween.ts";

/** A place two ropes cross, `a` not after `b`, or one crosses itself: how far
 * along each, as a point's index and the way to the next, and whether `a`
 * lies over. */
export interface Meeting {
  readonly a: number;
  readonly b: number;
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
        if (above !== null) out.push({ a, b, x, y, over: above });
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
      (drawn[a] as DrawnRope).of[Math.floor(x)],
      (drawn[b] as DrawnRope).of[Math.floor(y)],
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

const placed = ({ lines, meets }: Picture): Placed[] =>
  meets.map(({ a, b, x, y, over }) => ({
    a,
    b,
    u: partAt(lines[a] as readonly Point[], x),
    v: partAt(lines[b] as readonly Point[], y),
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
