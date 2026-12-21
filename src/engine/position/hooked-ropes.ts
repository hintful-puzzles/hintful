/**
 * Ropes between sockets, caught on each other at contacts: the board, the
 * move that takes one end to another socket, and which ropes are free to be
 * taken out. Only a
 * contact is topology. Every other pair of ropes has a height order, and
 * crosses wherever the two ropes' shapes do, the higher on top; a rope whose
 * shape changes slides over and under the rest as that order says. The rules
 * are `openspec/changes/add-knots/design.md` § "The rope model".
 *
 * A contact is where one rope is wound round another: each of the two has
 * one leg over the other there and one under. A pair may hold several (a
 * coil), and a rope holds its contacts in order from its first end, so a
 * rope wound round two others holds both, in the order it reached them.
 *
 * A rope's shape is the polyline from its first socket through its contacts
 * to its second, the contacts placed where the ropes are shortest in all
 * ({@link tauten}): equal tension at rest.
 */

import type { Point } from "../contract/types.ts";

/** A contact on a rope: its id, which the other rope's entry shares, the
 * rope it is caught on, and which of this rope's two legs there lies over
 * that rope, 0 the leg toward the first end. */
export interface Hook {
  readonly id: number;
  readonly rope: number;
  readonly overLeg: 0 | 1;
}

/** A rope: its two sockets, and its contacts in order from its first end. */
export interface Rope {
  readonly ends: readonly [number, number];
  readonly hooks: readonly Hook[];
}

/** A board: the sockets, the ropes (`null` once off), and the height order
 * of each pair, `above[a][b]` true where `a` lies over `b`. A pair with a
 * contact crosses only there, and its height order waits for the last one to
 * go. */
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
 * off, or it would wind two ropes round each other past {@link MOST_TURNS}. */
export type Refusal = "occupied" | "off" | "wound";

/** How many times two ropes may be wound round each other: the owner's
 * playtest found more tedious, with no puzzle in it. */
export const MOST_TURNS = 2;

/** Each rope's shape, `null` for a rope that is off. */
export type Shapes = readonly (readonly Point[] | null)[];

/** What gives a board's shapes: {@link tauten}, or a search's memo of it,
 * which may key on the ropes alone, since the height order bends none. */
export type Taut = (board: HookedBoard) => Shapes;

const EPS = 1e-9;

/** How close two contacts the drawing has drawn together lie: the last
 * smoothing of {@link tauten}'s lengths, with room. */
const TOUCH = 1e-4;

/** Each contact's start, the middle of its two ropes' four sockets, checked
 * to be on two ropes that are on and name each other. */
function startContacts(board: HookedBoard): Map<number, Point> {
  const { sockets, ropes } = board;
  const seen = new Map<number, { a: number; b: number }>();
  ropes.forEach((rope, a) => {
    for (const { id, rope: b } of rope?.hooks ?? []) {
      const met = seen.get(id);
      if (met === undefined) seen.set(id, { a, b });
      else if (met.a !== b || met.b !== a || met.a === -1)
        throw new Error(`hooked-ropes: contact ${id} is not one pair's`);
      else seen.set(id, { a: -1, b: -1 });
    }
  });
  const contacts = new Map<number, Point>();
  for (const [id, { a }] of seen) {
    if (a !== -1) throw new Error(`hooked-ropes: contact ${id} is on rope ${a} alone`);
    const pair = ropes.filter((r) => r?.hooks.some((h) => h.id === id)) as Rope[];
    const ends = pair.flatMap((r) => r.ends.map((s) => sockets[s]));
    contacts.set(id, {
      x: ends.reduce((sum, q) => sum + q.x, 0) / 4,
      y: ends.reduce((sum, q) => sum + q.y, 0) / 4,
    });
  }
  return contacts;
}

/** Rope `a`'s polyline through the contacts as they stand. */
function lineOf(board: HookedBoard, contacts: Map<number, Point>, a: number): Point[] {
  const rope = board.ropes[a];
  if (rope === null) return [];
  return [
    board.sockets[rope.ends[0]],
    ...rope.hooks.map(({ id }) => contacts.get(id) as Point),
    board.sockets[rope.ends[1]],
  ];
}

/** `x` solving `m x = r` for a symmetric positive definite `m`, which
 * Gaussian elimination needs no pivot for. `m` and `r` are overwritten. */
function solve(m: number[][], r: number[]): number[] {
  const n = r.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const f = m[j][i] / m[i][i];
      if (f === 0) continue;
      for (let k = i; k < n; k++) m[j][k] -= f * m[i][k];
      r[j] -= f * r[i];
    }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = r[i];
    for (let k = i + 1; k < n; k++) s -= m[i][k] * x[k];
    x[i] = s / m[i][i];
  }
  return x;
}

/** The smoothings {@link tauten} passes through, coarse to fine: a contact
 * lying on a socket or on another contact leaves it while the smoothing is
 * coarse, if the shortest shape has it elsewhere. */
const SMOOTHINGS = [1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6];

/** The most steps {@link tauten} takes at one smoothing. */
const STEPS = 50;

/** The ropes' total length, each segment's smoothed by `smooth`, with each
 * contact at `at`, x and y of the `i`th of `ids` at `2i` and `2i + 1`. */
function smoothedLength(
  board: HookedBoard,
  at: readonly number[],
  index: ReadonlyMap<number, number>,
  smooth: number,
): number {
  let total = 0;
  for (const rope of board.ropes) {
    if (rope === null) continue;
    const line = [
      board.sockets[rope.ends[0]],
      ...rope.hooks.map(({ id }) => {
        const i = index.get(id) as number;
        return { x: at[2 * i], y: at[2 * i + 1] };
      }),
      board.sockets[rope.ends[1]],
    ];
    for (let s = 0; s + 1 < line.length; s++)
      total += Math.sqrt(
        (line[s].x - line[s + 1].x) ** 2 +
          (line[s].y - line[s + 1].y) ** 2 +
          smooth ** 2,
      );
  }
  return total;
}

/** The gradient and Hessian of a length, being summed. */
interface Slopes {
  readonly grad: number[];
  readonly hess: number[][];
}

/** Adds to `into` one segment's length, smoothed by `smooth`, from the
 * point `p` to `q` (each a contact's number, or -1 for a socket), `d` being
 * p - q. Its length r has gradient d / r in p and the opposite in q, and
 * Hessian (I - d d' / r^2) / r in each, the opposite between them. */
function addSegment(
  into: Slopes,
  p: number,
  q: number,
  d: readonly [number, number],
  smooth: number,
): void {
  const r = Math.sqrt(d[0] ** 2 + d[1] ** 2 + smooth ** 2);
  const block = [0, 1].map((u) =>
    [0, 1].map((v) => ((u === v ? 1 : 0) - (d[u] * d[v]) / r ** 2) / r),
  );
  const ends = [
    [p, 1],
    [q, -1],
  ] as const;
  for (const [i, si] of ends) {
    if (i === -1) continue;
    for (let u = 0; u < 2; u++) into.grad[2 * i + u] += (si * d[u]) / r;
    for (const [j, sj] of ends)
      if (j !== -1)
        for (let u = 0; u < 2; u++)
          for (let v = 0; v < 2; v++)
            into.hess[2 * i + u][2 * j + v] += si * sj * block[u][v];
  }
}

/** The gradient and Hessian of the ropes' length, each segment's smoothed
 * by `smooth`, in the contacts, x and y of the one `index` numbers `i` at
 * `2i` and `2i + 1`. */
function lengthSlopes(
  board: HookedBoard,
  contacts: Map<number, Point>,
  index: ReadonlyMap<number, number>,
  smooth: number,
): Slopes {
  const n = 2 * index.size;
  const slopes: Slopes = {
    grad: new Array<number>(n).fill(0),
    hess: Array.from({ length: n }, () => new Array<number>(n).fill(0)),
  };
  board.ropes.forEach((rope, a) => {
    if (rope === null) return;
    const line = lineOf(board, contacts, a);
    const k = [-1, ...rope.hooks.map(({ id }) => index.get(id) as number), -1];
    for (let s = 0; s + 1 < line.length; s++)
      addSegment(
        slopes,
        k[s],
        k[s + 1],
        [line[s].x - line[s + 1].x, line[s].y - line[s + 1].y],
        smooth,
      );
  });
  return slopes;
}

/** One of {@link tauten}'s steps: Newton's, for every contact at once, on the
 * ropes' length smoothed by `smooth`, halved until the length falls. Returns
 * how far the furthest contact moved. */
function newtonStep(
  board: HookedBoard,
  contacts: Map<number, Point>,
  ids: readonly number[],
  smooth: number,
): number {
  const n = 2 * ids.length;
  const index = new Map(ids.map((id, i) => [id, i]));
  const at = ids.flatMap((id) => {
    const c = contacts.get(id) as Point;
    return [c.x, c.y];
  });
  const { grad, hess } = lengthSlopes(board, contacts, index, smooth);
  // A contact whose four legs lie along one line is free along it.
  let trace = 0;
  for (let i = 0; i < n; i++) trace += hess[i][i];
  for (let i = 0; i < n; i++) hess[i][i] += 1e-12 * trace;
  const step = solve(
    hess,
    grad.map((g) => -g),
  );
  const before = smoothedLength(board, at, index, smooth);
  const slope = step.reduce((sum, d, i) => sum + d * grad[i], 0);
  let t = 1;
  let next = at.map((x, i) => x + step[i]);
  for (let halved = 0; halved < 40; halved++) {
    if (smoothedLength(board, next, index, smooth) <= before + 1e-4 * t * slope) break;
    t /= 2;
    next = at.map((x, i) => x + t * step[i]);
  }
  let moved = 0;
  ids.forEach((id, i) => {
    const p = { x: next[2 * i], y: next[2 * i + 1] };
    moved = Math.max(moved, Math.hypot(p.x - at[2 * i], p.y - at[2 * i + 1]));
    contacts.set(id, p);
  });
  return moved;
}

/** Each rope's shape, its contacts placed where the ropes through them are
 * shortest in all. The total length is convex in the contacts, and every
 * contact moves at once (Newton's step for all of them together): two
 * contacts the shortest shape puts together, as a coil's, then move as one,
 * where moving one at a time would hold each on the other. The steps are
 * fixed and start from a fixed place, so the shape is the same every run. */
export function tauten(board: HookedBoard): Shapes {
  const contacts = startContacts(board);
  const ids = [...contacts.keys()].sort((p, q) => p - q);
  if (ids.length > 0)
    for (const smooth of SMOOTHINGS)
      for (let step = 0; step < STEPS; step++)
        if (newtonStep(board, contacts, ids, smooth) < smooth * 1e-4) break;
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

const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < TOUCH;

/** Whether a meeting `m` of segment `i` of `s` and `j` of `t` is at an end
 * of either polyline. */
const atAnEnd = (
  s: readonly Point[],
  t: readonly Point[],
  i: number,
  j: number,
  [u, v]: readonly [number, number],
): boolean =>
  (i === 0 && u < EPS) ||
  (i === s.length - 2 && u > 1 - EPS) ||
  (j === 0 && v < EPS) ||
  (j === t.length - 2 && v > 1 - EPS);

/** Where polylines `s` and `t` cross, each as its place along both; a
 * point the two share as a vertex (a contact) is not a crossing. Nor is an
 * end of either lying on the other: the end is taken a hair back along its
 * own line, the side it comes from. A rope whose taut line runs exactly
 * through another's peg lies beside it, crossing nothing there, as it is
 * drawn; counted, the touch was counted again by a move of that end, and
 * made a hook nothing showed. */
export function crossings(s: readonly Point[], t: readonly Point[]): [Along, Along][] {
  const out: [Along, Along][] = [];
  const shared = s.slice(1, -1).filter((p) => t.slice(1, -1).some((q) => near(p, q)));
  for (let i = 0; i + 1 < s.length; i++) {
    for (let j = 0; j + 1 < t.length; j++) {
      const m = meet(s[i], s[i + 1], t[j], t[j + 1]);
      if (m === null || atAnEnd(s, t, i, j, m)) continue;
      const here = {
        x: s[i].x + m[0] * (s[i + 1].x - s[i].x),
        y: s[i].y + m[0] * (s[i + 1].y - s[i].y),
      };
      if (shared.some((p) => near(p, here))) continue;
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

/** Whether rope `a` is free: on, with no contact, and above every rope its
 * shape crosses. Such a rope is straight, and nothing holds it. */
function isFree(board: HookedBoard, shapes: Shapes, a: number): boolean {
  const rope = board.ropes[a];
  const shape = shapes[a];
  if (rope === null || shape === null || rope.hooks.length > 0) return false;
  return board.ropes.every((other, b) => {
    const line = shapes[b];
    if (b === a || other === null || line === null) return true;
    return board.above[a][b] || crossings(shape, line).length === 0;
  });
}

/** The ropes that are free, which the player may take out, lowest first. */
export function freeRopes(board: HookedBoard, taut: Taut = tauten): number[] {
  const shapes = taut(board);
  return board.ropes.flatMap((_, a) => (isFree(board, shapes, a) ? [a] : []));
}

/** The board with rope `a` taken out. A free rope bends no other, so no
 * other's shape changes. */
export function takenOut(board: HookedBoard, a: number): HookedBoard {
  return { ...board, ropes: board.ropes.map((r, i) => (i === a ? null : r)) };
}

/** Whether socket `s` lies on the segment from `p` to `q`, short of its
 * ends. */
function onSegment(s: Point, p: Point, q: Point): boolean {
  if (Math.abs(cross(p, q, s)) > EPS) return false;
  const t =
    ((s.x - p.x) * (q.x - p.x) + (s.y - p.y) * (q.y - p.y)) /
    ((q.x - p.x) ** 2 + (q.y - p.y) ** 2);
  return t > EPS && t < 1 - EPS;
}

/** Each rope with no contact, so straight, that runs over a socket another
 * rope's end is in, with that socket and rope: the two meet at the peg, and
 * the rope is drawn round it (`hooked-ropes-twist.ts`). */
function straightOverPegs(
  board: HookedBoard,
): { rope: number; socket: number; pegged: number }[] {
  const { sockets, ropes } = board;
  return ropes.flatMap((r, rope) =>
    r === null || r.hooks.length > 0
      ? []
      : ropes.flatMap((q, pegged) =>
          q === null || pegged === rope
            ? []
            : q.ends
                .filter((s) =>
                  onSegment(sockets[s], sockets[r.ends[0]], sockets[r.ends[1]]),
                )
                .map((socket) => ({ rope, socket, pegged })),
        ),
  );
}

/** Whether any straight rope runs over another rope's peg: a deal lays its
 * ropes straight past every peg. */
export const straightOverPeg = (board: HookedBoard): boolean =>
  straightOverPegs(board).length > 0;

/** The socket each end of each rope is in, `occupied[s]` true where one is. */
function occupied(board: HookedBoard): boolean[] {
  const out = board.sockets.map(() => false);
  for (const rope of board.ropes)
    if (rope !== null) for (const s of rope.ends) out[s] = true;
  return out;
}

/** A contact to add to a rope: in which segment of its polyline as it stood
 * (segment `s` runs from its `s`th vertex, the socket at 0, to the next),
 * where along the polyline, to order two in one segment, and the entry. */
interface Insert {
  readonly segment: number;
  readonly along: number;
  readonly hook: Hook;
}

/** A move's changes, worked out on the board as it stood. */
interface Changes {
  readonly inserts: Map<number, Insert[]>;
  readonly removed: Set<number>;
  /** Pairs `[a, b]` whose height order becomes `a` over `b`. */
  readonly over: [number, number][];
}

/** How far along its rope a carried end's stretch starts from its socket. */
const NUDGE = 1e-5;

/** The stretch a move carries its end along, to its new socket from the old
 * one taken a hair along its rope, as {@link crossings} takes an end: so a
 * rope running exactly through the old socket is crossed by the stretch
 * only where the end goes to its other side. */
function stretchOf(
  board: HookedBoard,
  shapes: Shapes,
  { rope: a, end, to }: EndMove,
): Point[] {
  const line = shapes[a] as readonly Point[];
  const [from, next] = end === 0 ? [line[0], line[1]] : [line.at(-1), line.at(-2)];
  if (from === undefined || next === undefined) throw new Error("a rope of one point");
  const k = NUDGE / Math.max(Math.hypot(next.x - from.x, next.y - from.y), NUDGE);
  const start = {
    x: from.x + (next.x - from.x) * k,
    y: from.y + (next.y - from.y) * k,
  };
  return [start, board.sockets[to]];
}

/** Of the stretch's crossings with another rope, each as its place along
 * the stretch and along that rope, the place along that rope nearest to
 * `along`. */
function nearestOf(stretchMet: readonly [Along, Along][], along: number): number {
  return stretchMet.reduce(
    (best, [, y]) => (Math.abs(y - along) < Math.abs(best - along) ? y : best),
    stretchMet[0][1],
  );
}

/** A move being worked out: the board as it stood, the move, the changes
 * so far, and the next contact's id. */
interface Working {
  readonly board: HookedBoard;
  readonly move: EndMove;
  readonly changes: Changes;
  readonly nextId: () => number;
}

/** A contact put on `rope` by the move being worked out. */
function add({ board, changes }: Working, rope: number, insert: Insert): void {
  const list = changes.inserts.get(rope) ?? [];
  // A crossing at a socket may lie a rounding past the polyline's ends.
  const last = (board.ropes[rope] as Rope).hooks.length;
  list.push({ ...insert, segment: Math.max(0, Math.min(insert.segment, last)) });
  changes.inserts.set(rope, list);
}

/** What a move does to the pair the moved rope `a` makes with another rope
 * `b`, by the table: `stretchMet` is where the stretch crosses `b`. */
type PairEffect =
  | { readonly kind: "unchanged" }
  /** `a` lies over `b`. */
  | { readonly kind: "over" }
  /** `a` passed under `b` and is laid back over it, where `met` says they
   * crossed. */
  | {
      readonly kind: "hook";
      readonly met: readonly [Along, Along][];
      readonly stretchMet: readonly [Along, Along][];
    }
  /** `a`'s contact `i` with `b` slides off; `last` where it was the pair's
   * only one. */
  | { readonly kind: "unhook"; readonly i: number; readonly last: boolean }
  /** `a` is wound round `b` again beside its contact `i`. */
  | {
      readonly kind: "wind";
      readonly i: number;
      readonly stretchMet: readonly [Along, Along][];
    };

const UNCHANGED: PairEffect = { kind: "unchanged" };
const OVER: PairEffect = { kind: "over" };

/** The table, for the moved rope and one other rope `b`, on the shapes
 * before the move and the stretch from the old socket to the new. */
function pairEffect(
  board: HookedBoard,
  move: EndMove,
  shapes: Shapes,
  stretch: readonly Point[],
  b: number,
): PairEffect {
  const { rope: a, end } = move;
  const line = shapes[b] as Point[];
  const stretchMet = crossings(stretch, line);
  const laidOver = stretchMet.length % 2 === 1;
  const mine = (board.ropes[a] as Rope).hooks.flatMap((h, i) =>
    h.rope === b ? [i] : [],
  );
  if (mine.length > 0) {
    if (!laidOver) return UNCHANGED;
    // The contact nearest the moving end, and the leg from it to that end:
    // laid over B again, a leg that lay over it slides off, and one that lay
    // under it is wound round again.
    const i = end === 1 ? mine[mine.length - 1] : mine[0];
    return (board.ropes[a] as Rope).hooks[i].overLeg === end
      ? { kind: "unhook", i, last: mine.length === 1 }
      : { kind: "wind", i, stretchMet };
  }
  const met = crossings(shapes[a] as Point[], line);
  const crossed = met.length % 2 === 1;
  if (crossed && !laidOver) return UNCHANGED;
  if (!crossed || board.above[a][b]) return OVER;
  return { kind: "hook", met, stretchMet };
}

/** The changes `effect` makes to the pair the moved rope makes with `b`. */
function pairChanges(working: Working, b: number, effect: PairEffect): void {
  const { board, move, changes } = working;
  const a = move.rope;
  switch (effect.kind) {
    case "unchanged":
      return;
    case "over":
      changes.over.push([a, b]);
      return;
    case "unhook": {
      changes.removed.add((board.ropes[a] as Rope).hooks[effect.i].id);
      if (effect.last) changes.over.push([b, a]);
      return;
    }
    case "wind":
      wound(working, b, effect.i, effect.stretchMet);
      return;
    case "hook":
      hooked(working, b, effect.met, effect.stretchMet);
      return;
  }
}

/** The moved rope wound round `b` again beside its contact `i`, on both
 * ropes, where the stretch crosses `b` at `stretchMet`. */
function wound(
  working: Working,
  b: number,
  i: number,
  stretchMet: readonly [Along, Along][],
): void {
  const { board, move } = working;
  const { rope: a, end } = move;
  const { id } = (board.ropes[a] as Rope).hooks[i];
  const j = (board.ropes[b] as Rope).hooks.findIndex((h) => h.id === id);
  const after = nearestOf(stretchMet, j + 1) > j + 1;
  const fresh = working.nextId();
  add(working, a, {
    segment: end === 1 ? i + 1 : i,
    along: end === 1 ? i + 1 : i + 1 - EPS,
    hook: { id: fresh, rope: b, overLeg: end },
  });
  add(working, b, {
    segment: after ? j + 1 : j,
    along: after ? j + 1 : j + 1 - EPS,
    hook: { id: fresh, rope: a, overLeg: after ? 0 : 1 },
  });
}

/** The moved rope caught on `b` where it crossed it (`met`), at its
 * crossing nearest the moving end, between the contacts it had there. */
function hooked(
  working: Working,
  b: number,
  met: readonly [Along, Along][],
  stretchMet: readonly [Along, Along][],
): void {
  const { rope: a, end } = working.move;
  const [alongA, alongB] = end === 1 ? met[met.length - 1] : met[0];
  const fresh = working.nextId();
  add(working, a, {
    segment: Math.floor(alongA),
    along: alongA,
    hook: { id: fresh, rope: b, overLeg: end },
  });
  add(working, b, {
    segment: Math.floor(alongB),
    along: alongB,
    hook: {
      id: fresh,
      rope: a,
      overLeg: alongB < nearestOf(stretchMet, alongB) ? 0 : 1,
    },
  });
}

/** `hooks` with the contacts `removed` taken out and `inserts` put in their
 * segments, in order along the rope. */
function rebuilt(
  hooks: readonly Hook[],
  inserts: readonly Insert[],
  removed: ReadonlySet<number>,
): Hook[] {
  const out: Hook[] = [];
  for (let s = 0; s <= hooks.length; s++) {
    for (const { hook } of inserts
      .filter((x) => x.segment === s)
      .sort((p, q) => p.along - q.along))
      out.push(hook);
    if (s < hooks.length && !removed.has(hooks[s].id)) out.push(hooks[s]);
  }
  return out;
}

/** The board with its contacts numbered in order of first appearance, rope
 * by rope, so that one position has one board. */
export function renumbered(board: HookedBoard): HookedBoard {
  const ids = new Map<number, number>();
  for (const rope of board.ropes)
    for (const { id } of rope?.hooks ?? []) if (!ids.has(id)) ids.set(id, ids.size);
  return {
    ...board,
    ropes: board.ropes.map((r) =>
      r === null
        ? null
        : { ...r, hooks: r.hooks.map((h) => ({ ...h, id: ids.get(h.id) as number })) },
    ),
  };
}

/** The board after `move`, or why it cannot be made. */
export function moveEnd(
  board: HookedBoard,
  move: EndMove,
  taut: Taut = tauten,
): HookedBoard | Refusal {
  const laid = laidWithin(board, move, taut);
  return typeof laid === "string" ? laid : swept(laid, taut(board), move.rope, taut);
}

/** The board after `move` as {@link laidEnd} lays it, or why it cannot be
 * made: whether a move is legal, short of the height orders it brings
 * about. */
export function laidWithin(
  board: HookedBoard,
  move: EndMove,
  taut: Taut = tauten,
): HookedBoard | Refusal {
  const laid = laidEnd(board, move, taut);
  return typeof laid === "string" || !windsPast(board, laid) ? laid : "wound";
}

/** How many contacts each pair of ropes holds, keyed `a * n + b`, `a < b`. */
function turnsOf(board: HookedBoard): Map<number, number> {
  const n = board.ropes.length;
  const out = new Map<number, number>();
  board.ropes.forEach((r, a) => {
    for (const { rope: b } of r?.hooks ?? [])
      if (a < b) out.set(a * n + b, (out.get(a * n + b) ?? 0) + 1);
  });
  return out;
}

/** Whether `after` winds a pair round each other more than `most` times,
 * and more than `before` did: a board loaded so may still be played, toward
 * fewer. */
export function windsPast(
  before: HookedBoard,
  after: HookedBoard,
  most = MOST_TURNS,
): boolean {
  const was = turnsOf(before);
  for (const [pair, turns] of turnsOf(after))
    if (turns > most && turns > (was.get(pair) ?? 0)) return true;
  return false;
}

/** The board after `move` as far as the shapes before it say: the moved
 * rope's contacts and height orders, but not the order of a pair the move
 * brings to cross ({@link moveEnd} finishes it). Its contacts are the move's
 * whole topology, so a search can rank the board before solving its shapes. */
export function laidEnd(
  board: HookedBoard,
  move: EndMove,
  taut: Taut = tauten,
): HookedBoard | Refusal {
  const { rope: a, end, to } = move;
  const rope = board.ropes[a];
  if (rope === null) return "off";
  if (to < 0 || to >= board.sockets.length || occupied(board)[to]) return "occupied";
  const shapes = taut(board);
  const stretch = stretchOf(board, shapes, move);
  const changes: Changes = { inserts: new Map(), removed: new Set(), over: [] };
  let last = Math.max(
    -1,
    ...board.ropes.flatMap((r) => r?.hooks.map((h) => h.id) ?? []),
  );
  const nextId = () => ++last;
  const working = { board, move, changes, nextId };
  for (const [b, line] of shapes.entries())
    if (b !== a && line !== null)
      pairChanges(working, b, pairEffect(board, move, shapes, stretch, b));
  const above = board.above.map((row) => [...row]);
  for (const [p, q] of changes.over) {
    above[p][q] = true;
    above[q][p] = false;
  }
  const ropes = board.ropes.map((r, i) => {
    if (r === null) return null;
    const hooks = rebuilt(r.hooks, changes.inserts.get(i) ?? [], changes.removed);
    const ends: [number, number] = [...r.ends];
    if (i === a) ends[end] = to;
    return { ends, hooks };
  });
  return renumbered({ sockets: board.sockets, ropes, above });
}

/** The rope of `x` and `y` that swept across the other to bring about a
 * crossing at `at`: of the two ropes' vertices, the nearest to it is a
 * socket the other swept over, or a contact whose rope swept its bend
 * across the other. */
function sweeper(x: readonly Point[], y: readonly Point[], at: Point): 0 | 1 {
  let best = Number.POSITIVE_INFINITY;
  let who: 0 | 1 = 0;
  for (const [r, line] of [x, y].entries())
    for (const [i, v] of line.entries()) {
      const d = Math.hypot(v.x - at.x, v.y - at.y);
      if (d >= best) continue;
      best = d;
      const socket = i === 0 || i === line.length - 1;
      who = (socket ? 1 - r : r) as 0 | 1;
    }
  return who;
}

/** How many contacts `board` holds after `move`, which must be one it can
 * make: what a search ranks a board by before it lays it. */
export function contactsAfter(
  board: HookedBoard,
  move: EndMove,
  taut: Taut = tauten,
): number {
  const a = move.rope;
  const shapes = taut(board);
  const stretch = stretchOf(board, shapes, move);
  let count = 0;
  for (const rope of board.ropes) count += (rope?.hooks.length ?? 0) / 2;
  for (const [b, line] of shapes.entries()) {
    if (b === a || line === null) continue;
    const { kind } = pairEffect(board, move, shapes, stretch, b);
    if (kind === "hook" || kind === "wind") count++;
    else if (kind === "unhook") count--;
  }
  return count;
}

/** `board`, laid by a move of rope `a` ({@link laidEnd}), with each pair
 * that came to cross, `a` and pairs in contact aside, ordered by which swept
 * across the other: a rope cannot pass under a pegged end, so the one that
 * swept lies over. `before` is each rope's shape before the move. */
export function swept(
  board: HookedBoard,
  before: Shapes,
  a: number,
  taut: Taut = tauten,
): HookedBoard {
  const after = taut(board);
  let above: boolean[][] | null = null;
  for (let p = 0; p < after.length; p++)
    for (let q = p + 1; q < after.length; q++) {
      const [sp, sq, bp, bq] = [after[p], after[q], before[p], before[q]];
      if (
        p === a ||
        q === a ||
        sp === null ||
        sq === null ||
        bp === null ||
        bq === null
      )
        continue;
      if (board.ropes[p]?.hooks.some((h) => h.rope === q)) continue;
      if (crossings(bp, bq).length > 0) continue;
      const met = crossings(sp, sq);
      if (met.length === 0) continue;
      const [i] = met[0];
      // A crossing at a socket may lie a rounding past the polyline's ends.
      const s = Math.max(0, Math.min(Math.floor(i), sp.length - 2));
      const t = i - s;
      const at = {
        x: sp[s].x + t * (sp[s + 1].x - sp[s].x),
        y: sp[s].y + t * (sp[s + 1].y - sp[s].y),
      };
      const [top, under] = sweeper(sp, sq, at) === 0 ? [p, q] : [q, p];
      above ??= board.above.map((row) => [...row]);
      above[top][under] = true;
      above[under][top] = false;
    }
  return above === null ? board : { ...board, above };
}
