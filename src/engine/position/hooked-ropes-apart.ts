/**
 * Ropes at rest moved apart where their crossings pile up in one spot. A rope
 * pulled tight comes to rest wherever what holds it is, and where a third
 * rope runs through a hook there, nothing shows which lies on which. A bend
 * near such a spot is moved a little, as a real rope could go
 * (`hooked-ropes-sweep.ts`), while that spreads the crossings.
 */

import type { Point } from "../contract/types.ts";
import { crossedAt, type Line, shift, type Tangle } from "./hooked-ropes-sweep.ts";

/** How far apart two crossings are plain to tell, in holes: a rope's width with
 * its edges, and half as much of the board between. */
const PLAIN = 0.22;

/** How far a bend is moved at a time, in holes, and which ways. */
const STEPS = [0.12, 0.25, 0.4];
const WAYS = 8;

/** How many bends are moved at most, and how much less piled up, in holes of
 * {@link PLAIN}, each must leave the crossings. */
const MOVES = 4;
const WORTHWHILE = 0.03;

/** A crossing: where it is, and the two stretches that meet there. */
interface Met {
  readonly at: Point;
  readonly by: readonly { readonly rope: number; readonly segment: number }[];
}

/** Where rope `a`'s line crosses the others of `lines` that `among` says. */
function crossingsOf(
  lines: readonly (Line | null)[],
  a: number,
  among: (b: number) => boolean,
): Met[] {
  const s = lines[a];
  const out: Met[] = [];
  for (const [b, r] of lines.entries()) {
    if (s === null || r === null || b === a || !among(b)) continue;
    for (let i = 0; i + 1 < s.pts.length; i++)
      for (let j = 0; j + 1 < r.pts.length; j++) {
        const [p, q] = [s.pts[i], s.pts[i + 1]];
        const f = crossedAt(p, q, r.pts[j], r.pts[j + 1]);
        if (f === null) continue;
        out.push({
          at: { x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) },
          by: [
            { rope: a, segment: i },
            { rope: b, segment: j },
          ],
        });
      }
  }
  return out;
}

/** How piled up `p` and `q` are: how much nearer than {@link PLAIN}. */
const pile = (p: Met, q: Met): number =>
  Math.max(0, PLAIN - Math.hypot(p.at.x - q.at.x, p.at.y - q.at.y));

/** How piled up `some` are, on each other and on `rest`. */
const piled = (some: readonly Met[], rest: readonly Met[]): number =>
  some.reduce(
    (n, p, i) =>
      n +
      some.slice(i + 1).reduce((m, q) => m + pile(p, q), 0) +
      rest.reduce((m, q) => m + pile(p, q), 0),
    0,
  );

/** The bends beside crossings piled up, of which one is a rope's in
 * `stirred`. */
function bendsBy(t: Tangle, stirred: ReadonlySet<number>): [number, number][] {
  const all = t.lines.flatMap((_, a) => crossingsOf(t.lines, a, (b) => b > a));
  const found = new Map<string, [number, number]>();
  for (const [i, p] of all.entries())
    for (const q of all.slice(i + 1)) {
      const by = [...p.by, ...q.by];
      if (pile(p, q) === 0 || !by.some(({ rope }) => stirred.has(rope))) continue;
      for (const { rope, segment } of by)
        for (const k of [segment, segment + 1])
          if (k > 0 && k < (t.lines[rope] as Line).pts.length - 1)
            found.set(`${rope} ${k}`, [rope, k]);
    }
  return [...found.values()];
}

/** Moves the one bend that spreads the crossings piled up most; gives whether
 * any does. */
function spreadOnce(
  t: Tangle,
  stirred: ReadonlySet<number>,
  place: (rope: number, p: Point) => Point,
): boolean {
  const tries: { rope: number; k: number; to: Point; less: number }[] = [];
  for (const [rope, k] of bendsBy(t, stirred)) {
    const { pts } = t.lines[rope] as Line;
    const rest = t.lines.flatMap((_, a) =>
      a === rope ? [] : crossingsOf(t.lines, a, (b) => b > a && b !== rope),
    );
    const much = () =>
      piled(
        crossingsOf(t.lines, rope, () => true),
        rest,
      );
    const [from, now] = [pts[k], much()];
    for (const step of STEPS)
      for (let way = 0; way < WAYS; way++) {
        const turn = (2 * Math.PI * way) / WAYS;
        const to = place(rope, {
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
 * `stirred` are plain to tell apart or no move of one spreads them. `place`
 * gives where a bend of a rope may stand nearest a point. */
export function spreadApart(
  t: Tangle,
  stirred: ReadonlySet<number>,
  place: (rope: number, p: Point) => Point,
): void {
  for (let n = 0; n < MOVES; n++) if (!spreadOnce(t, stirred, place)) return;
}
