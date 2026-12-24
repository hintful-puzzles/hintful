/**
 * Ropes between sockets, lying over and under each other: the board, the
 * move that takes one end to another socket, and which ropes are free to be
 * taken out.
 *
 * A rope is the line it lies along, from peg to peg through its bends, and
 * the board says at each place two ropes cross which lies over. That is all
 * there is to know of it, so what is drawn is what is held. A move lays the
 * end's stretch straight to its new socket over everything in its way; then
 * every rope pulls straight as far as a real one could
 * (`hooked-ropes-sweep.ts`), so a bend that stays is held there, by a rope it
 * is hooked on or by the peg of one it lies under. The rules are
 * `openspec/changes/add-knots/design.md` § "The rope model".
 */

import type { Point } from "../contract/types.ts";
import { spreadApart } from "./hooked-ropes-apart.ts";
import { meetings, overAt, rounded } from "./hooked-ropes-loops.ts";
import {
  bend,
  crossedAt,
  forget,
  type Held,
  type Line,
  pairOf,
  setOver,
  shift,
  straighten,
  type Tangle,
} from "./hooked-ropes-sweep.ts";

/** A rope: its two sockets, and its bends in order from its first end. */
export interface Rope {
  readonly ends: readonly [number, number];
  readonly bends: readonly Point[];
}

/** A place two ropes cross, or one crosses itself: segment `i` of rope `a`
 * and segment `j` of rope `b`, and whether `a` lies over. */
export interface Crossing {
  readonly a: number;
  readonly i: number;
  readonly b: number;
  readonly j: number;
  readonly over: boolean;
}

/** A board: the sockets, the ropes (`null` once off), and every crossing, in
 * the order {@link crossed} gives them. */
export interface HookedBoard {
  readonly sockets: readonly Point[];
  readonly ropes: readonly (Rope | null)[];
  readonly crossings: readonly Crossing[];
}

/** One end of a rope to a socket. */
export interface EndMove {
  readonly rope: number;
  readonly end: 0 | 1;
  readonly to: number;
}

/** Why a move cannot be made: the socket is taken or not one, the rope is
 * off, it would wind two ropes round each other past {@link MOST_CROSSINGS},
 * or it would leave one over another and under it in one spot, which no
 * drawing can show ({@link crampedSpots}). */
export type Refusal = "occupied" | "off" | "wound" | "cramped";

/** How many times two ropes may cross each other: twice wound round, which
 * the owner's playtest found as far as winding is a puzzle. */
const MOST_CROSSINGS = 5;

/** The bends' grid, in parts of a hole: what an ID writes. */
export const GRAIN = 100;

/** A hair either way, scrambled from two whole numbers: evenly spaced ones
 * give no even spacing. */
function hair(m: number, n: number): number {
  let h = Math.imul(m + 0x9e37, 0x85ebca6b) ^ Math.imul(n + 0x79b9, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (((h ^ (h >>> 15)) >>> 0) / 2 ** 32 - 0.5) * 2e-3;
}

/** Where a bend of rope `a` is that lies nearest `p`: on the grid, but for a
 * hair, by the place and the rope, so that no three points are in line. */
export function bendPoint(a: number, p: Point): Point {
  const [x, y] = [Math.round(p.x * GRAIN), Math.round(p.y * GRAIN)];
  return {
    x: x / GRAIN + hair(x + 31 * a, y),
    y: y / GRAIN + hair(y, x * 3 + 17 * a + 5),
  };
}

/** Where the peg in socket `s` stands: a hair off the socket's middle, by its
 * number, so that no three pegs are in line, as three holes of a grid are, and
 * a rope always passes a peg on one side. */
const pegPoint = (sockets: readonly Point[], s: number): Point => ({
  x: sockets[s].x + hair(s, 1),
  y: sockets[s].y + hair(3 * s + 1, 7 * s + 2),
});

/** Rope `a`'s points, peg to peg. */
export function lineOf({ sockets, ropes }: HookedBoard, a: number): Point[] {
  const rope = ropes[a];
  if (rope === null) return [];
  const [p, q] = rope.ends.map((s) => pegPoint(sockets, s));
  return [p, ...rope.bends, q];
}

/** Every place `ropes` cross, by rope, then segment, then the other's. */
export function crossed(
  sockets: readonly Point[],
  ropes: readonly (Rope | null)[],
): Omit<Crossing, "over">[] {
  const board = { sockets, ropes, crossings: [] };
  const lines = ropes.map((_, a) => lineOf(board, a));
  const out: Omit<Crossing, "over">[] = [];
  for (const [a, s] of lines.entries())
    for (let b = a; b < lines.length; b++) {
      const t = lines[b];
      for (let i = 0; i + 1 < s.length; i++)
        for (let j = a === b ? i + 2 : 0; j + 1 < t.length; j++)
          if (crossedAt(s[i], s[i + 1], t[j], t[j + 1]) !== null)
            out.push({ a, i, b, j });
    }
  return out;
}

/** `board` opened to be worked on. */
function opened(board: HookedBoard): Tangle {
  let next = 0;
  const lines = board.ropes.map((rope, a): Line | null => {
    if (rope === null) return null;
    const pts = lineOf(board, a);
    return { pts, ids: pts.slice(1).map(() => next++) };
  });
  const last = board.sockets[board.sockets.length - 1];
  const t: Tangle = { lines, over: new Map(), last, next, undo: null };
  const id = (r: number, i: number) => (lines[r] as Line).ids[i];
  for (const { a, i, b, j, over } of board.crossings)
    setOver(t, id(a, i), id(b, j), over);
  return t;
}

/** The board `t` was worked into, its ropes' ends in `ends`. */
function closed(
  sockets: readonly Point[],
  t: Tangle,
  ends: readonly (readonly [number, number] | null)[],
): HookedBoard {
  const ropes = t.lines.map((line, a): Rope | null => {
    const e = ends[a];
    return line === null || e === null
      ? null
      : { ends: e, bends: line.pts.slice(1, -1) };
  });
  const id = (r: number, i: number) => (t.lines[r] as Line).ids[i];
  const crossings = crossed(sockets, ropes).map((c) => {
    const [p, q] = [id(c.a, c.i), id(c.b, c.j)];
    const low = t.over.get(pairOf(p, q));
    if (low === undefined) throw new Error("hooked-ropes: a crossing with no order");
    return { ...c, over: low === p < q };
  });
  return { sockets, ropes, crossings };
}

/** Straightens every bend nothing holds, until none is left. */
function unbend(t: Tangle): void {
  for (let again = true; again; ) {
    again = false;
    for (const [r, line] of t.lines.entries())
      for (let k = 1; line !== null && k + 1 < line.pts.length; )
        if (straighten(t, r, k) === null) again = true;
        else k++;
  }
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
  const n = Math.hypot(r.x - q.x, r.y - q.y);
  return n < 1e-6
    ? p
    : { x: p.x + ((r.x - q.x) * d) / n, y: p.y + ((r.y - q.y) * d) / n };
}

/** Moves bend `k` of rope `r` toward `to` as far as it goes; gives whether it
 * moved by more than a grain. */
function settle(t: Tangle, r: number, k: number, to: Point): boolean {
  const from = (t.lines[r] as Line).pts[k];
  for (const way of WAYS) {
    const goal = bendPoint(r, {
      x: from.x + (to.x - from.x) * way,
      y: from.y + (to.y - from.y) * way,
    });
    if (goal.x === from.x && goal.y === from.y) return false;
    if (shift(t, r, k, goal) === null)
      return Math.hypot(goal.x - from.x, goal.y - from.y) > 1.5 / GRAIN;
  }
  return false;
}

/** The points a bend runs on to. */
const besides = (t: Tangle, r: number, k: number): [Point, Point] => {
  const { pts } = t.lines[r] as Line;
  return [pts[k - 1], pts[k + 1]];
};

/** Brings the bend `k` of rope `r` to rest against what holds it: round a
 * peg, close to it on the far side; hooked on a rope, the two bent through
 * each other at the middle of the four points they run on to. Gives whether
 * anything moved, or `"astray"` where something else keeps it far from there. */
function rest(t: Tangle, r: number, k: number): boolean | "astray" {
  const held = straighten(t, r, k, true);
  if (held === null) return false;
  const { by, at } = held;
  const mine = middle(...besides(t, r, k));
  if (at === null) return settle(t, r, k, mine);
  if ("peg" in at) {
    const goal = offset(at.peg, mine, at.peg, OFF_PEG);
    return (
      settle(t, r, k, goal) || split(t, r, k, at.peg) || creep(t, r, k, goal, mine)
    );
  }
  const b = by[0];
  const j = "bend" in at ? at.bend : at.segment + 1;
  if ("segment" in at && !bend(t, b, at.segment, bendPoint(b, at.point))) return false;
  const theirs = middle(...besides(t, b, j));
  const hub = middle(mine, theirs);
  // Each bend past the middle, to the side the other rope pulls from.
  let moved = false;
  for (let i = 0; i < 3; i++) {
    const gives = settle(t, b, j, offset(hub, theirs, mine, OFF_HOOK));
    if (i === 0 && !gives && "segment" in at) return false;
    const goes = settle(t, r, k, offset(hub, mine, theirs, OFF_HOOK));
    moved ||= goes;
    if (!goes && !gives) break;
  }
  return moved || creep(t, r, k, hub, mine);
}

/** How far from its rest a bend still is that something else keeps from it. */
const ASTRAY = 0.5;

/** Moves bend `k` of rope `r`, where it is kept far from its rest `goal`,
 * toward straight instead, as far as it goes. */
function creep(
  t: Tangle,
  r: number,
  k: number,
  goal: Point,
  mine: Point,
): false | "astray" {
  const at = (t.lines[r] as Line).pts[k];
  if (Math.hypot(at.x - goal.x, at.y - goal.y) < ASTRAY) return false;
  const [u, w] = besides(t, r, k);
  [mine, u, w].some((p) => settle(t, r, k, p));
  return "astray";
}

/** Gives rope `r`, held at bend `k` by `peg` and by something past it, a bend
 * of its own by the peg, where it runs near it on the way. */
function split(t: Tangle, r: number, k: number, peg: Point): boolean {
  const { pts } = t.lines[r] as Line;
  if (pts.length - 2 >= MOST_BENDS) return false;
  for (const s of [k - 1, k]) {
    const [p, q] = [pts[s], pts[s + 1]];
    const l2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    const f = ((peg.x - p.x) * (q.x - p.x) + (peg.y - p.y) * (q.y - p.y)) / l2;
    const at = { x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) };
    const near = Math.hypot(at.x - peg.x, at.y - peg.y) < OFF_PEG;
    if (f * f * l2 < 0.09 || (1 - f) ** 2 * l2 < 0.09 || f < 0 || f > 1 || !near)
      continue;
    if (bend(t, r, s, bendPoint(r, at))) return true;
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
  for (const r of t.lines.keys())
    if (
      !stirred.has(r) &&
      holding(t, r).some(({ by }) => by.some((b) => stirred.has(b)))
    )
      stirred.add(r);
}

/** Brings each bend of the ropes `stirred` to rest, once; gives whether
 * anything moved, or `"astray"` where a bend is kept from its place. */
function restEach(t: Tangle, stirred: ReadonlySet<number>): boolean | "astray" {
  let all: boolean | "astray" = false;
  for (const r of stirred)
    for (let k = 1; k + 1 < (t.lines[r]?.pts.length ?? 0); k++) {
      const one = rest(t, r, k);
      if (all !== "astray" && one !== false) all = one;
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
function tighten(t: Tangle, stirred: Set<number>): void {
  pull(t, stirred);
  for (const [r, line] of t.lines.entries())
    for (let k = 1; line !== null && stirred.has(r) && k + 1 < line.pts.length; k++) {
      const at = straighten(t, r, k, true)?.at;
      if (at == null || !("segment" in at)) continue;
      const mine = middle(...besides(t, r, k));
      settle(t, r, k, offset(at.point, mine, at.point, OFF_ROPE));
    }
}

/** Each bend of rope `a` with what holds it there. */
function holding(t: Tangle, a: number): Held[] {
  const line = t.lines[a];
  if (line === null) return [];
  return line.pts.slice(1, -1).flatMap((_, k) => straighten(t, a, k + 1, true) ?? []);
}

/** For each rope of `t`, the ropes it is hooked on: those that hold a bend of
 * it, or that it holds. */
function hooksOf(t: Tangle): Set<number>[] {
  const out = t.lines.map(() => new Set<number>());
  for (const a of t.lines.keys())
    for (const { by } of holding(t, a))
      for (const b of by) {
        if (b === a) continue;
        out[a].add(b);
        out[b].add(a);
      }
  return out;
}

/** For each rope, the ropes it is hooked on. */
export const hookedOn = (board: HookedBoard): readonly ReadonlySet<number>[] =>
  hooksOf(opened(board));

/** What a search ranks `board` by, short of bringing its ropes to rest: with
 * every bend nothing holds straight, how many pairs are hooked, how many
 * ropes stay when each that lies under none left is taken out, and where every
 * rope is straight, the ropes in an order they come out in, each under
 * none left, or `null` where some lie round in a ring. */
export function outlook(board: HookedBoard): {
  readonly hooks: number;
  readonly stuck: number;
  readonly comesOut: readonly number[] | null;
} {
  const t = opened(board);
  unbend(t);
  const hooks = hooksOf(t).reduce((n, on) => n + on.size, 0) / 2;
  const bent = t.lines.some((l) => l !== null && l.pts.length > 2);
  const { crossings } = closed(
    board.sockets,
    t,
    board.ropes.map((r) => r?.ends ?? null),
  );
  const left = new Set(board.ropes.flatMap((r, a) => (r === null ? [] : [a])));
  const comesOut: number[] = [];
  const free = () =>
    [...left].find(
      (a) =>
        !crossings.some((c) => {
          const [under, over] = c.over ? [c.b, c.a] : [c.a, c.b];
          return under === a && left.has(over);
        }),
    );
  for (let a = free(); a !== undefined; a = free()) {
    comesOut.push(a);
    left.delete(a);
  }
  return {
    hooks,
    stuck: left.size,
    comesOut: bent || left.size > 0 ? null : comesOut,
  };
}

/** How many times each two ropes cross. */
export function timesCrossed({ crossings }: HookedBoard, a: number, b: number): number {
  return crossings.filter((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a))
    .length;
}

/** Whether rope `a` lies over rope `b` wherever they cross. */
export const liesOn = ({ crossings }: HookedBoard, a: number, b: number): boolean =>
  crossings.every(
    (c) => !((c.a === a && c.b === b && !c.over) || (c.a === b && c.b === a && c.over)),
  );

/** The ropes that are free, which the player may take out, lowest first: on,
 * and under no other anywhere. */
export function freeRopes(board: HookedBoard): number[] {
  const under = new Set(
    board.crossings.flatMap((c) => (c.a === c.b ? [] : [c.over ? c.b : c.a])),
  );
  return board.ropes.flatMap((r, a) => (r === null || under.has(a) ? [] : [a]));
}

/** Whether every bend of `p` is one of `q`, less than {@link ASTRAY} from it. */
const nearly = (p: HookedBoard, q: HookedBoard): boolean =>
  p.ropes.every((r, a) => {
    const to = q.ropes[a]?.bends ?? [];
    const from = r?.bends ?? [];
    return (
      from.length === to.length &&
      from.every((v, k) => Math.hypot(v.x - to[k].x, v.y - to[k].y) < ASTRAY)
    );
  });

/** The board with rope `a` taken out, and what its peg held let go. A rope
 * still held near where it lay lies as it lay: its small shift would draw the
 * eye for no reason. */
export function takenOut(board: HookedBoard, a: number): HookedBoard {
  const left = {
    ...board,
    ropes: board.ropes.map((r, i) => (i === a ? null : r)),
    crossings: board.crossings.filter((c) => c.a !== a && c.b !== a),
  };
  const still = tightened(left, []);
  const pulled = settled(left, hookedOn(board)[a], true);
  return nearly(still, pulled) && crampedSpots(still) <= crampedSpots(pulled)
    ? still
    : pulled;
}

/** Whether socket `s` holds an end. */
const taken = ({ ropes }: HookedBoard, s: number): boolean =>
  ropes.some((r) => r?.ends.includes(s));

/** The segments the way from `p` to `q` crosses, but `line`'s own last, which
 * runs to one of them. */
const meeting = ({ lines }: Tangle, line: Line, p: Point, q: Point): number[] =>
  lines.flatMap(
    (other) =>
      other?.ids.filter(
        (_, i) =>
          (other !== line || i < line.ids.length - 1) &&
          crossedAt(p, q, other.pts[i], other.pts[i + 1]) !== null,
      ) ?? [],
  );

/** How far from its peg an end is tried as a bend, in the bends' grid. */
const NUDGES = [0, 1, -1, 2, -2, 3, -3];

/** Takes the last end of `line`, rope `a`, off its peg, to be a bend beside
 * it: the nearest place where its last stretch crosses what it did. */
function lift(t: Tangle, a: number, line: Line): void {
  const n = line.pts.length;
  const [next, peg] = [line.pts[n - 2], line.pts[n - 1]];
  // Its last stretch, but where the one before it is the rope's own too.
  const own = line.ids[n - 3];
  const met = (p: Point) => meeting(t, line, next, p).filter((q) => q !== own);
  const was = met(peg);
  const places = NUDGES.flatMap((dy) =>
    NUDGES.map((dx) => bendPoint(a, { x: peg.x + dx / GRAIN, y: peg.y + dy / GRAIN })),
  ).filter((p) => !line.pts.some((q) => q.x === p.x && q.y === p.y));
  const at = places.find((p) => met(p).join() === was.join()) ?? places[0];
  const id = line.ids[n - 2];
  const now = met(at);
  for (const q of was) if (!now.includes(q)) forget(t, id, q);
  for (const q of now) if (!was.includes(q)) setOver(t, id, q, true);
  line.pts[n - 1] = at;
}

/** The board with rope `a`'s end laid at its new socket and no rope pulled
 * straight yet: its stretch over everything, from a bend where it was. */
export function laidEnd(
  board: HookedBoard,
  { rope: a, end, to }: EndMove,
): HookedBoard | Refusal {
  const rope = board.ropes[a];
  if (rope === null) return "off";
  if (to < 0 || to >= board.sockets.length || taken(board, to)) return "occupied";
  const t = opened(board);
  const line = t.lines[a] as Line;
  const turn = () => {
    if (end === 1) return;
    line.pts.reverse();
    line.ids.reverse();
  };
  turn();
  lift(t, a, line);
  const [from, goal] = [line.pts[line.pts.length - 1], pegPoint(board.sockets, to)];
  const id = t.next++;
  for (const q of meeting(t, line, from, goal)) setOver(t, id, q, true);
  line.pts.push(goal);
  line.ids.push(id);
  turn();
  const ends = board.ropes.map((r, i): readonly [number, number] | null => {
    if (r === null || i !== a) return r?.ends ?? null;
    return end === 0 ? [to, r.ends[1]] : [r.ends[0], to];
  });
  return closed(board.sockets, t, ends);
}

/** `board` with the ropes `stirred` pulled as straight as they go, and those
 * their pull moves; every rope, where none is named. */
export function tightened(
  board: HookedBoard,
  stirred: Iterable<number> = board.ropes.keys(),
): HookedBoard {
  return settled(board, stirred, false);
}

/** `board` with the ropes `stirred` pulled tight ({@link tightened}), and with
 * `spread` then moved apart where they leave crossings piled up in one spot.
 * A deal, which keeps no such board, goes without: it is most of the cost. */
function settled(
  board: HookedBoard,
  stirred: Iterable<number>,
  spread: boolean,
): HookedBoard {
  const t = opened(board);
  const pulled = new Set(stirred);
  tighten(t, pulled);
  if (spread) {
    spreadApart(t, pulled, bendPoint);
    unbend(t);
  }
  return closed(
    board.sockets,
    t,
    board.ropes.map((r) => r?.ends ?? null),
  );
}

/** The board after `move`, or why it cannot be made. */
export function moveEnd(board: HookedBoard, move: EndMove): HookedBoard | Refusal {
  const laid = laidEnd(board, move);
  if (typeof laid === "string") return laid;
  const after = settled(laid, [move.rope], true);
  if (windsPast(board, after)) return "wound";
  const most = crampedSpots(board);
  if (crampedSpots(after) <= most) return after;
  // The ropes that lay still give way before the move is refused.
  const eased = settled(after, after.ropes.keys(), true);
  return crampedSpots(eased) > most ? "cramped" : eased;
}

/** How near two crossings are one spot, in holes: a rope's width with its
 * edges, within which one crossing is painted over the other; and where a third
 * rope runs through there too, which leaves less of either to see. */
const ONE_SPOT = 0.15;
const ONE_SPOT_OF_THREE = 0.2;

/** A crossing as drawn: where, of which ropes, and whether the first lies
 * over. */
interface DrawnCrossing extends Point {
  readonly a: number;
  readonly b: number;
  readonly over: boolean;
}

/** Every crossing of two ropes of `board`, as they are drawn. */
function drawnCrossings(board: HookedBoard): DrawnCrossing[] {
  const strands = board.ropes.map((r, a) =>
    r === null ? null : rounded(lineOf(board, a)),
  );
  return strands.flatMap((s, a) =>
    strands.flatMap((t, b) => {
      if (s === null || t === null || b <= a) return [];
      return meetings(s.at, t.at).map(([x, y]) => {
        const i = Math.floor(x);
        const [p, q] = [s.at[i], s.at[i + 1]];
        return {
          a,
          b,
          x: p.x + (x - i) * (q.x - p.x),
          y: p.y + (x - i) * (q.y - p.y),
          over: overAt(board.crossings, a, s.of[i], b, t.of[Math.floor(y)]),
        };
      });
    }),
  );
}

/** How many places two ropes of `board` lie over each other and under in one
 * spot, as they are drawn. */
export function crampedSpots(board: HookedBoard): number {
  const met = drawnCrossings(board);
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const cramped = (p: DrawnCrossing, q: DrawnCrossing): boolean => {
    if (p.a !== q.a || p.b !== q.b || p.over === q.over) return false;
    const d = far(p, q);
    if (d >= ONE_SPOT_OF_THREE) return false;
    const hub = middle(p, q);
    return (
      d < ONE_SPOT ||
      met.some((c) => (c.a !== p.a || c.b !== p.b) && far(c, hub) < ONE_SPOT_OF_THREE)
    );
  };
  return met.reduce(
    (n, p, i) => n + met.slice(i + 1).filter((q) => cramped(p, q)).length,
    0,
  );
}

/** Whether two ropes cross more than `most` times on `after`, and more than
 * they did on `before`: a board loaded so may still be played, toward
 * fewer. */
export function windsPast(
  before: HookedBoard,
  after: HookedBoard,
  most = MOST_CROSSINGS,
): boolean {
  return after.ropes.some((_, a) =>
    after.ropes.some((_, b) => {
      const n = b > a ? timesCrossed(after, a, b) : 0;
      return n > most && n > timesCrossed(before, a, b);
    }),
  );
}
