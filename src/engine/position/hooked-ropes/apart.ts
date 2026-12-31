/**
 * Ropes at rest moved apart where their crossings pile up in one spot. A rope
 * pulled tight comes to rest wherever what holds it is, and where a third
 * rope runs through a hook there, nothing shows which lies on which. A bend
 * near such a spot is moved a little, as a real rope could go
 * (`sweep.ts`), while that spreads the crossings.
 */

import { between } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { bendPoint } from "./board.ts";
import { crossedAt } from "./geometry.ts";
import { MOST_ROOM, roomFor, type Weave, weaveOf } from "./readable.ts";
import { pairOf, shift, type Tangle } from "./sweep.ts";

/** How far a bend is moved at a time, in holes, and in how many directions. */
const STEPS = [0.12, 0.25, 0.4];
const DIRECTIONS = 8;

/** How many bends are moved at most, and how much less piled up, in holes of
 * `roomFor`, each must leave the crossings. */
const MOVES = 4;
const WORTHWHILE = 0.03;

/** A crossing, with the two stretches that meet there. */
interface Met extends Weave {
  readonly by: readonly [Stretch, Stretch];
}

interface Stretch {
  readonly rope: number;
  readonly segment: number;
}

/** Where segment `i` of rope `a` crosses the ropes of `lines` that `among`
 * says, itself never. */
function crossingsAlong(
  { lines, over }: Tangle,
  a: number,
  i: number,
  among: (b: number) => boolean,
): Met[] {
  const { pts, ids } = need(lines[a], "the line of a rope");
  const [p, q] = [pts[i], pts[i + 1]];
  const out: Met[] = [];
  for (const [b, r] of lines.entries()) {
    if (r === null || b === a || !among(b)) continue;
    for (let j = 0; j + 1 < r.pts.length; j++) {
      const f = crossedAt(p, q, r.pts[j], r.pts[j + 1]);
      if (f === null) continue;
      const by = [
        { rope: a, segment: i },
        { rope: b, segment: j },
      ] as const;
      const [mine, theirs] = [
        [a, p, q],
        [b, r.pts[j], r.pts[j + 1]],
      ] as const;
      const above = over.get(pairOf(ids[i], r.ids[j])) === ids[i] < r.ids[j];
      const [top, low] = above ? [mine, theirs] : [theirs, mine];
      out.push({ ...weaveOf(between(p, q, f), top, low), by });
    }
  }
  return out;
}

/** Every crossing of two ropes of `t`. */
const allCrossings = (t: Tangle): Met[] =>
  t.lines.flatMap(
    (l, a) => l?.ids.flatMap((_, i) => crossingsAlong(t, a, i, (b) => b > a)) ?? [],
  );

/** How piled up `p` and `q` are: how much nearer than {@link roomFor} them. */
function pile(p: Met, q: Met): number {
  const [dx, dy] = [p.at.x - q.at.x, p.at.y - q.at.y];
  const d2 = dx * dx + dy * dy;
  if (d2 >= MOST_ROOM * MOST_ROOM) return 0;
  return Math.max(0, roomFor(p, q) - Math.sqrt(d2));
}

/** How piled up `some` are, on each other and on `rest`. */
function piled(some: readonly Met[], rest: readonly Met[]): number {
  let n = 0;
  for (const [i, p] of some.entries()) {
    for (let j = i + 1; j < some.length; j++) n += pile(p, some[j]);
    for (const q of rest) n += pile(p, q);
  }
  return n;
}

/** The bends beside the crossings `all` piled up, of which one is a rope's in
 * `stirred`. */
function bendsBy(
  { lines }: Tangle,
  all: readonly Met[],
  stirred: ReadonlySet<number>,
): [number, number][] {
  const found = new Map<string, [number, number]>();
  for (const [i, p] of all.entries())
    for (let j = i + 1; j < all.length; j++) {
      if (pile(p, all[j]) === 0) continue;
      const by = [...p.by, ...all[j].by];
      if (!by.some(({ rope }) => stirred.has(rope))) continue;
      for (const { rope, segment } of by)
        for (const k of [segment, segment + 1])
          if (k > 0 && k < need(lines[rope], "the line of a rope").pts.length - 1)
            found.set(`${rope} ${k}`, [rope, k]);
    }
  return [...found.values()];
}

/** Moves the one bend that spreads the crossings piled up most; gives whether
 * any does. */
function spreadOnce(t: Tangle, stirred: ReadonlySet<number>): boolean {
  const tries: { rope: number; k: number; to: Point; less: number }[] = [];
  const all = allCrossings(t);
  for (const [rope, k] of bendsBy(t, all, stirred)) {
    const { pts } = need(t.lines[rope], "the line of a rope");
    // Only the two stretches that meet at the bend move with it.
    const moves = (s: Stretch) =>
      s.rope === rope && (s.segment === k - 1 || s.segment === k);
    const rest = all.filter(({ by }) => !by.some(moves));
    const much = () =>
      piled(
        [k - 1, k].flatMap((i) => crossingsAlong(t, rope, i, () => true)),
        rest,
      );
    const [from, now] = [pts[k], much()];
    for (const step of STEPS)
      for (let way = 0; way < DIRECTIONS; way++) {
        const turn = (2 * Math.PI * way) / DIRECTIONS;
        const to = bendPoint(rope, {
          x: from.x + step * Math.cos(turn),
          y: from.y + step * Math.sin(turn),
        });
        pts[k] = to;
        // Of two that spread them alike, the shorter way.
        const less = now - much() - step / 20;
        if (less > WORTHWHILE) tries.push({ rope, k, to, less });
      }
    pts[k] = from;
  }
  tries.sort((p, q) => q.less - p.less);
  return tries.some(({ rope, k, to }) => shift(t, rope, k, to) === null);
}

/** Moves bends of `t`, at rest, until the crossings piled up by the ropes
 * `stirred` are plain to tell apart or no move of one spreads them. */
export function spreadApart(t: Tangle, stirred: ReadonlySet<number>): void {
  for (let n = 0; n < MOVES; n++) if (!spreadOnce(t, stirred)) return;
}
