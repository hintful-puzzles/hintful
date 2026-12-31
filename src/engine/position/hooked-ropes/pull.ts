/**
 * Ropes pulled straight as far as real ones could go (`sweep.ts`), so a bend
 * that stays is held there, by a rope it is hooked on or by the peg of one it
 * lies under; and where each bend held comes to rest.
 */

import { between, distance } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import {
  bendPoint,
  crossed,
  GRAIN,
  type HookedBoard,
  lineOf,
  type Rope,
} from "./board.ts";
import {
  bend,
  type Held,
  type Line,
  pairOf,
  setOver,
  shift,
  straighten,
  type Tangle,
} from "./sweep.ts";

/** The number of segment `i` of rope `r`. A board's crossings name their ropes
 * by number, so this is where one is found to have its line. */
const segmentAt = ({ lines }: Tangle, r: number, i: number): number =>
  need(lines[r], "the line of a rope that crosses another").ids[i];

/** `board` opened to be worked on. */
export function opened(board: HookedBoard): Tangle {
  let next = 0;
  const lines = board.ropes.map((rope, a): Line | null => {
    if (rope === null) return null;
    const pts = lineOf(board, a);
    return { rope: a, pts, ids: pts.slice(1).map(() => next++) };
  });
  const last = board.sockets[board.sockets.length - 1];
  const t: Tangle = { lines, over: new Map(), last, next, undo: null };
  for (const { a, i, b, j, over } of board.crossings)
    setOver(t, segmentAt(t, a, i), segmentAt(t, b, j), over);
  return t;
}

/** The two sockets of each rope of `board`, `null` for one off. */
export const endsOf = ({ ropes }: HookedBoard): (Rope["ends"] | null)[] =>
  ropes.map((r) => r?.ends ?? null);

/** The board `t` was worked into, its ropes' ends in `ends`. */
export function closed(
  sockets: readonly Point[],
  t: Tangle,
  ends: readonly (Rope["ends"] | null)[],
): HookedBoard {
  const ropes = t.lines.map((line, a): Rope | null => {
    const e = ends[a];
    return line === null || e === null
      ? null
      : { ends: e, bends: line.pts.slice(1, -1) };
  });
  const crossings = crossed(sockets, ropes).map((c) => {
    const [p, q] = [segmentAt(t, c.a, c.i), segmentAt(t, c.b, c.j)];
    const low = t.over.get(pairOf(p, q));
    if (low === undefined) throw new Error("hooked-ropes: a crossing with no order");
    return { ...c, over: low === p < q };
  });
  return { sockets, ropes, crossings };
}

/** Straightens every bend nothing holds, until none is left; gives what holds
 * each rope's bends that stay, in order along it. */
export function unbend(t: Tangle): Held[][] {
  for (;;) {
    let again = false;
    const held = t.lines.map((line) => {
      const kept: Held[] = [];
      while (line !== null && kept.length + 2 < line.pts.length) {
        const by = straighten(t, line, kept.length + 1);
        if (by === null) again = true;
        else kept.push(by);
      }
      return kept;
    });
    if (!again) return held;
  }
}

/** For each rope, the ropes it is hooked on, by what holds each one's bends:
 * those that hold a bend of it, or that it holds. */
export function hooksOf(held: readonly (readonly Held[])[]): Set<number>[] {
  const out = held.map(() => new Set<number>());
  for (const [a, bends] of held.entries())
    for (const { by } of bends)
      for (const { rope: b } of by) {
        if (b === a) continue;
        out[a].add(b);
        out[b].add(a);
      }
  return out;
}

/** What holds each bend of `line`. */
const holding = (t: Tangle, line: Line): Held[] =>
  line.pts.slice(1, -1).flatMap((_, k) => straighten(t, line, k + 1, true) ?? []);

/** For each rope, the ropes it is hooked on. */
export function hookedOn(board: HookedBoard): readonly ReadonlySet<number>[] {
  const t = opened(board);
  return hooksOf(t.lines.map((line) => (line === null ? [] : holding(t, line))));
}

/** How far a rope's bend stands off a peg that holds it: its edge, and a rope
 * beside it. */
const OFF_PEG = 0.4;

/** How far the bends of two hooked ropes stand off the middle of the hook. */
const OFF_HOOK = 0.23;

/** How far a bend stands past a rope it is hooked on that stays straight. */
const OFF_ROPE = 0.35;

/** The most rounds of pulling, and the most bends a rope is given. */
const ROUNDS = 40;
const MOST_BENDS = 8;

/** The parts of the way to its rest a bend is tried at. */
const WAYS = [1, 0.5, 0.25, 0.1, 0.04];

const middle = (p: Point, q: Point): Point => ({
  x: (p.x + q.x) / 2,
  y: (p.y + q.y) / 2,
});

/** `d` from `p`, the way that leads from `q` to `r`; or there, where they
 * are one. */
function offset(p: Point, q: Point, r: Point, d: number): Point {
  const n = distance(r, q);
  return n < 1e-6
    ? p
    : { x: p.x + ((r.x - q.x) * d) / n, y: p.y + ((r.y - q.y) * d) / n };
}

/** Moves bend `k` of `line` toward `to` as far as it goes; gives whether it
 * moved by more than a grain. */
function settle(t: Tangle, line: Line, k: number, to: Point): boolean {
  const from = line.pts[k];
  for (const way of WAYS) {
    const goal = bendPoint(line.rope, between(from, to, way));
    if (goal.x === from.x && goal.y === from.y) return false;
    if (shift(t, line, k, goal) === null) return distance(goal, from) > 1.5 / GRAIN;
  }
  return false;
}

/** The points the bend `k` of a line runs on to. */
const besides = ({ pts }: Line, k: number): [Point, Point] => [pts[k - 1], pts[k + 1]];

/** Brings the bend `k` of `line` to rest against what holds it: round a
 * peg, close to it on the far side; hooked on a rope, the two bent through
 * each other at the middle of the four points they run on to. Gives whether
 * anything moved, or `"astray"` where something else keeps it far from there. */
function rest(t: Tangle, line: Line, k: number): boolean | "astray" {
  const held = straighten(t, line, k, true);
  if (held === null) return false;
  const { by, at } = held;
  const mine = middle(...besides(line, k));
  if (at === null) return settle(t, line, k, mine);
  if ("peg" in at) {
    const goal = offset(at.peg, mine, at.peg, OFF_PEG);
    return (
      settle(t, line, k, goal) ||
      split(t, line, k, at.peg) ||
      creep(t, line, k, goal, mine)
    );
  }
  const [other] = by;
  const j = "bend" in at ? at.bend : at.segment + 1;
  if ("segment" in at && !bend(t, other, at.segment, bendPoint(other.rope, at.point)))
    return false;
  const theirs = middle(...besides(other, j));
  const hub = middle(mine, theirs);
  // Each bend past the middle, to the side the other rope pulls from.
  let moved = false;
  for (let i = 0; i < 3; i++) {
    const gives = settle(t, other, j, offset(hub, theirs, mine, OFF_HOOK));
    if (i === 0 && !gives && "segment" in at) return false;
    const goes = settle(t, line, k, offset(hub, mine, theirs, OFF_HOOK));
    moved ||= goes;
    if (!goes && !gives) break;
  }
  return moved || creep(t, line, k, hub, mine);
}

/** How far from its rest a bend still is that something else keeps from it. */
export const ASTRAY = 0.5;

/** Moves bend `k` of `line`, where it is kept far from its rest `goal`,
 * toward straight instead, as far as it goes. */
function creep(
  t: Tangle,
  line: Line,
  k: number,
  goal: Point,
  mine: Point,
): false | "astray" {
  if (distance(line.pts[k], goal) < ASTRAY) return false;
  const [u, w] = besides(line, k);
  [mine, u, w].some((p) => settle(t, line, k, p));
  return "astray";
}

/** How near a peg to either end of a stretch gives it no bend of its own. */
const FROM_BEND = 0.3;

/** Gives `line`, held at bend `k` by `peg` and by something past it, a bend
 * of its own by the peg, where it runs near it on the way. */
function split(t: Tangle, line: Line, k: number, peg: Point): boolean {
  const { pts } = line;
  if (pts.length - 2 >= MOST_BENDS) return false;
  for (const s of [k - 1, k]) {
    const [p, q] = [pts[s], pts[s + 1]];
    const l2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    const f = ((peg.x - p.x) * (q.x - p.x) + (peg.y - p.y) * (q.y - p.y)) / l2;
    if (f < 0 || f > 1) continue;
    const at = between(p, q, f);
    if (
      distance(at, p) < FROM_BEND ||
      distance(at, q) < FROM_BEND ||
      distance(at, peg) >= OFF_PEG
    )
      continue;
    if (bend(t, line, s, bendPoint(line.rope, at))) return true;
  }
  return false;
}

/** Adds to `stirred` each rope of `t` that lies otherwise than in `was`, and
 * each with a bend one in it holds. */
function stir(
  t: Tangle,
  was: readonly (readonly Point[] | null)[],
  stirred: Set<number>,
): void {
  for (const [r, line] of t.lines.entries())
    if (line?.pts.some((p, i) => p !== was[r]?.[i])) stirred.add(r);
  for (const line of t.lines)
    if (
      line !== null &&
      !stirred.has(line.rope) &&
      holding(t, line).some(({ by }) => by.some((b) => stirred.has(b.rope)))
    )
      stirred.add(line.rope);
}

/** Brings each bend of the ropes `stirred` to rest, once; gives whether
 * anything moved, or `"astray"` where a bend is kept from its place. */
function restEach(t: Tangle, stirred: ReadonlySet<number>): boolean | "astray" {
  let all: boolean | "astray" = false;
  for (const r of stirred) {
    const line = t.lines[r];
    for (let k = 1; line !== null && k + 1 < line.pts.length; k++) {
      const one = rest(t, line, k);
      if (all !== "astray" && one !== false) all = one;
    }
  }
  return all;
}

/** Pulls the ropes `stirred` tight, and each a rope pulled holds or moves,
 * until nothing moves or the ropes come back to where they were. The rest lie
 * as they lay, since a rope that shifts when one it has nothing to do with goes
 * draws the eye for no reason; but where one pulled is kept astray, they all
 * give way. */
function pull(t: Tangle, stirred: Set<number>): void {
  const lay = () => t.lines.map((l) => l?.pts.slice() ?? null);
  let was = lay();
  unbend(t);
  const seen = new Set<string>();
  for (let round = 0; round < ROUNDS; round++) {
    stir(t, was, stirred);
    was = lay();
    const moved = restEach(t, stirred);
    unbend(t);
    if (moved === "astray" && stirred.size < t.lines.length) {
      for (const r of t.lines.keys()) stirred.add(r);
      continue;
    }
    const now = t.lines
      .map((l) => l?.pts.slice(1, -1).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`))
      .join("|");
    if (moved === false || seen.has(now)) return;
    seen.add(now);
  }
}

/** Pulls the ropes `stirred` tight ({@link pull}), then has each bend of
 * theirs round a rope that stays straight stand past it, where the hook
 * shows. */
export function tighten(t: Tangle, stirred: Set<number>): void {
  pull(t, stirred);
  for (const [r, line] of t.lines.entries())
    for (let k = 1; line !== null && stirred.has(r) && k + 1 < line.pts.length; k++) {
      const at = straighten(t, line, k, true)?.at;
      if (at == null || !("segment" in at)) continue;
      const mine = middle(...besides(line, k));
      settle(t, line, k, offset(at.point, mine, at.point, OFF_ROPE));
    }
}
