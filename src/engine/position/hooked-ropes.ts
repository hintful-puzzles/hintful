/**
 * Ropes between sockets, some hooked round each other: the board, the move
 * that takes one end to another socket, and ropes coming off. Only a hook is
 * topology. Every other pair of ropes has a height order, and crosses
 * wherever the two ropes' shapes do, the higher on top; a rope whose shape
 * changes slides over and under the rest as that order says. The rules are
 * the table in `openspec/changes/add-knots/design.md` § "The rope model".
 *
 * A rope's shape is the polyline from its first socket through its hooks'
 * contact points to its second, each contact where the ropes are shortest
 * in all ({@link tauten}): equal tension at rest.
 */

import type { Point } from "../contract/types.ts";

/** A hook on a rope: the rope it is caught on, and which of this rope's two
 * legs at the contact lies over that rope, 0 the leg toward the first end. */
export interface Hook {
  readonly rope: number;
  readonly overLeg: 0 | 1;
}

/** A rope: its two sockets, and its hooks in order from its first end. */
export interface Rope {
  readonly ends: readonly [number, number];
  readonly hooks: readonly Hook[];
}

/** A board: the sockets, the ropes (`null` once off), and the height order
 * of each pair that is not hooked, `above[a][b]` true where `a` lies over
 * `b`. */
export interface HookedBoard {
  readonly sockets: readonly Point[];
  readonly ropes: readonly (Rope | null)[];
  readonly above: readonly (readonly boolean[])[];
}

/** One end of a rope to a socket. */
export interface EndMove {
  readonly rope: number;
  readonly end: 0 | 1;
  readonly to: number;
}

/** Why a move cannot be made: the socket is taken or not one, the rope is
 * off, or the move would wind the rope round another twice, or round two
 * at once, which the board does not hold. */
export type Refusal = "occupied" | "off" | "winds";

/** Each rope's shape, `null` for a rope that is off. */
export type Shapes = readonly (readonly Point[] | null)[];

const EPS = 1e-9;

/** Each hooked pair's contact, keyed `a * n + b` with `a < b`, started at
 * the middle of the pair's four sockets. */
function startContacts(board: HookedBoard): Map<number, Point> {
  const { sockets, ropes } = board;
  const n = ropes.length;
  const contacts = new Map<number, Point>();
  ropes.forEach((rope, a) => {
    if (rope === null) return;
    for (const { rope: b } of rope.hooks) {
      const k = Math.min(a, b) * n + Math.max(a, b);
      if (contacts.has(k)) continue;
      const other = ropes[b];
      if (other === null)
        throw new Error(`hooked-ropes: rope ${a} is hooked on rope ${b}, which is off`);
      const ends = [...rope.ends, ...other.ends].map((s) => sockets[s]);
      contacts.set(k, {
        x: ends.reduce((sum, q) => sum + q.x, 0) / 4,
        y: ends.reduce((sum, q) => sum + q.y, 0) / 4,
      });
    }
  });
  return contacts;
}

/** Rope `a`'s polyline through the contacts as they stand. */
function lineOf(board: HookedBoard, contacts: Map<number, Point>, a: number): Point[] {
  const rope = board.ropes[a];
  if (rope === null) return [];
  const n = board.ropes.length;
  return [
    board.sockets[rope.ends[0]],
    ...rope.hooks.map(
      ({ rope: b }) => contacts.get(Math.min(a, b) * n + Math.max(a, b)) as Point,
    ),
    board.sockets[rope.ends[1]],
  ];
}

/** Weiszfeld's step: the point the distances to `neighbors` pull `c` to, or
 * `null` where `c` sits on one of them, a corner the step cannot leave. */
function weiszfeld(c: Point, neighbors: readonly Point[]): Point | null {
  let wx = 0;
  let wy = 0;
  let w = 0;
  for (const q of neighbors) {
    const d = Math.hypot(q.x - c.x, q.y - c.y);
    if (d < EPS) return null;
    wx += q.x / d;
    wy += q.y / d;
    w += 1 / d;
  }
  return { x: wx / w, y: wy / w };
}

/** Each rope's shape, its contacts placed where the ropes through them are
 * shortest in all. The total length is convex in the contacts, so
 * Weiszfeld's step per contact, in a fixed order from a fixed start, settles
 * on the same shape every run. */
export function tauten(board: HookedBoard): Shapes {
  const n = board.ropes.length;
  const contacts = startContacts(board);
  const order = [...contacts.keys()].sort((p, q) => p - q);
  for (let round = 0; round < 400; round++) {
    let moved = 0;
    for (const k of order) {
      const pair = [Math.floor(k / n), k % n];
      // The points before and after the contact on each of its two ropes.
      const neighbors = pair.flatMap((r, side) => {
        const line = lineOf(board, contacts, r);
        const i = (board.ropes[r] as Rope).hooks.findIndex(
          (h) => h.rope === pair[1 - side],
        );
        return [line[i], line[i + 2]];
      });
      const c = contacts.get(k) as Point;
      const next = weiszfeld(c, neighbors);
      if (next === null) continue;
      moved = Math.max(moved, Math.hypot(next.x - c.x, next.y - c.y));
      contacts.set(k, next);
    }
    if (moved < 1e-7) break;
  }
  return board.ropes.map((rope, a) =>
    rope === null ? null : lineOf(board, contacts, a),
  );
}

/** Where a crossing lies along a polyline: the segment and how far along
 * it, as one number, segment index plus fraction. */
type Along = number;

function cross(o: Point, p: Point, q: Point): number {
  return (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
}

/** Where segments `p0 p1` and `q0 q1` meet, as fractions along each, or
 * `null`. Segments that touch at an end meet; collinear ones are taken as
 * not meeting, which a socket grid's straight ropes along one line are. */
function meet(p0: Point, p1: Point, q0: Point, q1: Point): [number, number] | null {
  const d = cross(p0, p1, { x: p0.x + q1.x - q0.x, y: p0.y + q1.y - q0.y });
  if (Math.abs(d) < EPS) return null;
  const t = cross(p0, q0, { x: p0.x + q1.x - q0.x, y: p0.y + q1.y - q0.y }) / d;
  const u = cross(p0, q0, { x: p0.x + p1.x - p0.x, y: p0.y + p1.y - p0.y }) / d;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return [t, u];
}

/** Where polylines `s` and `t` cross, each as its place along both; a
 * point the two share as a vertex (a hook's contact) is not a crossing. */
export function crossings(s: readonly Point[], t: readonly Point[]): [Along, Along][] {
  const out: [Along, Along][] = [];
  for (let i = 0; i + 1 < s.length; i++) {
    for (let j = 0; j + 1 < t.length; j++) {
      const m = meet(s[i], s[i + 1], t[j], t[j + 1]);
      if (m === null) continue;
      const here = {
        x: s[i].x + m[0] * (s[i + 1].x - s[i].x),
        y: s[i].y + m[0] * (s[i + 1].y - s[i].y),
      };
      if (
        s
          .slice(1, -1)
          .some((p) => t.slice(1, -1).some((q) => near(p, q) && near(p, here)))
      )
        continue;
      const along: [Along, Along] = [i + m[0], j + m[1]];
      // A crossing at a shared segment end is seen from both segments.
      if (
        out.some(
          ([a, b]) => Math.abs(a - along[0]) < 1e-7 && Math.abs(b - along[1]) < 1e-7,
        )
      )
        continue;
      out.push(along);
    }
  }
  return out;
}

const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;

/** Rope `a`'s hook on rope `b`, if it has one. */
function hookedOn(board: HookedBoard, a: number, b: number): Hook | null {
  return board.ropes[a]?.hooks.find((h) => h.rope === b) ?? null;
}

/** Whether rope `a` comes off: on, hooked on nothing, and above every rope
 * its shape crosses. Such a rope is straight. */
function comesOff(board: HookedBoard, shapes: Shapes, a: number): boolean {
  const rope = board.ropes[a];
  const shape = shapes[a];
  if (rope === null || shape === null || rope.hooks.length > 0) return false;
  return board.ropes.every((other, b) => {
    const line = shapes[b];
    if (b === a || other === null || line === null) return true;
    return board.above[a][b] || crossings(shape, line).length === 0;
  });
}

/** The board with every rope that comes off taken off, again until none
 * does: a rope with no hook bends no other, so the order is immaterial. */
export function clear(board: HookedBoard): HookedBoard {
  let now = board;
  for (;;) {
    const shapes = tauten(now);
    const off = now.ropes.map((_, a) => comesOff(now, shapes, a));
    if (!off.includes(true)) return now;
    now = { ...now, ropes: now.ropes.map((r, a) => (off[a] ? null : r)) };
  }
}

/** The socket each end of each rope is in, `occupied[s]` true where one is. */
function occupied(board: HookedBoard): boolean[] {
  const out = board.sockets.map(() => false);
  for (const rope of board.ropes)
    if (rope !== null) for (const s of rope.ends) out[s] = true;
  return out;
}

/** What a move does to the pair of the moved rope A and another rope B. */
type PairAfter =
  | { readonly kind: "keep" }
  | { readonly kind: "over" }
  | { readonly kind: "unhook" }
  | {
      readonly kind: "hook";
      readonly alongA: number;
      readonly bOverLeg: 0 | 1;
      readonly bAt: number;
    }
  | { readonly kind: "winds" };

/** The moved rope's side of the table in add-knots' design, for one other
 * rope: `fromFixed` is A's line from its fixed end, `stretch` the stretch
 * laid from the old socket to the new, `line` B's shape. */
function pairAfter(
  board: HookedBoard,
  move: EndMove,
  b: number,
  fromFixed: readonly Point[],
  stretch: readonly Point[],
  line: readonly Point[],
): PairAfter {
  const { rope: a, end } = move;
  const over = crossings(stretch, line);
  const laidOver = over.length % 2 === 1;
  const hooks = (board.ropes[a] as Rope).hooks;
  const hook = hookedOn(board, a, b);
  if (hook !== null) {
    if (!laidOver) return { kind: "keep" };
    const nearest = end === 1 ? hooks[hooks.length - 1] : hooks[0];
    return hook.overLeg === end && nearest.rope === b
      ? { kind: "unhook" }
      : { kind: "winds" };
  }
  const met = crossings(fromFixed, line);
  const crossed = met.length % 2 === 1;
  if (crossed && !laidOver) return { kind: "keep" };
  if (!crossed || board.above[a][b]) return { kind: "over" };
  // A passed under B and is laid back over it: hooked, where it crossed.
  const [alongA, alongB] = met[met.length - 1];
  if (alongA < fromFixed.length - 2) return { kind: "winds" };
  const [, alongY] = over.reduce((best, c) =>
    Math.abs(c[1] - alongB) < Math.abs(best[1] - alongB) ? c : best,
  );
  // B's hooks before the crossing are those whose contact comes first.
  return {
    kind: "hook",
    alongA,
    bOverLeg: alongB < alongY ? 0 : 1,
    bAt: Math.floor(alongB),
  };
}

/** The board after `move`, with nothing yet taken off, or why it cannot be
 * made. */
export function moveEnd(board: HookedBoard, move: EndMove): HookedBoard | Refusal {
  const { rope: a, end, to } = move;
  const rope = board.ropes[a];
  if (rope === null) return "off";
  if (to < 0 || to >= board.sockets.length || occupied(board)[to]) return "occupied";
  const shapes = tauten(board);
  const shape = shapes[a] as Point[];
  // A's line read from its fixed end, so the moving end is last.
  const fromFixed = end === 1 ? shape : [...shape].reverse();
  const stretch = [board.sockets[rope.ends[end]], board.sockets[to]];
  const verdicts: [number, PairAfter][] = [];
  for (const [b, line] of shapes.entries()) {
    if (b === a || line === null) continue;
    const verdict = pairAfter(board, move, b, fromFixed, stretch, line);
    if (verdict.kind === "winds") return "winds";
    verdicts.push([b, verdict]);
  }
  return applied(board, move, verdicts);
}

/** The board with each pair's verdict on `move` carried out. */
function applied(
  board: HookedBoard,
  { rope: a, end, to }: EndMove,
  verdicts: readonly [number, PairAfter][],
): HookedBoard {
  const ropes = board.ropes.map((r) =>
    r === null ? null : { ends: [...r.ends] as [number, number], hooks: [...r.hooks] },
  );
  const above = board.above.map((row) => [...row]);
  const ra = ropes[a] as { ends: [number, number]; hooks: Hook[] };
  const hooking: [number, PairAfter & { kind: "hook" }][] = [];
  for (const [b, verdict] of verdicts) {
    const rb = ropes[b] as { hooks: Hook[] };
    if (verdict.kind === "hook") hooking.push([b, verdict]);
    if (verdict.kind === "unhook") {
      ra.hooks = ra.hooks.filter((h) => h.rope !== b);
      rb.hooks = rb.hooks.filter((h) => h.rope !== a);
    }
    if (verdict.kind !== "over" && verdict.kind !== "unhook") continue;
    above[a][b] = verdict.kind === "over";
    above[b][a] = verdict.kind !== "over";
  }
  // New hooks sit past every old one toward the moving end, in the order
  // the crossings came along A from its fixed end.
  hooking.sort(([, p], [, q]) => p.alongA - q.alongA);
  for (const [b, { bAt, bOverLeg }] of hooking) {
    const hook: Hook = { rope: b, overLeg: end };
    if (end === 1) ra.hooks.push(hook);
    else ra.hooks.unshift(hook);
    (ropes[b] as { hooks: Hook[] }).hooks.splice(bAt, 0, {
      rope: a,
      overLeg: bOverLeg,
    });
  }
  ra.ends[end] = to;
  return { sockets: board.sockets, ropes, above };
}
