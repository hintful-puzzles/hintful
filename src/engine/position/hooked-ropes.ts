/**
 * Ropes between sockets, caught on each other at contacts: the board, the
 * move that takes one end to another socket, and ropes coming off. Only a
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

/** Why a move cannot be made: the socket is taken or not one, or the rope is
 * off. */
export type Refusal = "occupied" | "off";

/** Each rope's shape, `null` for a rope that is off. */
export type Shapes = readonly (readonly Point[] | null)[];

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

/** One of {@link tauten}'s steps: every contact moved to where the ropes'
 * lengths, each segment weighted by its inverse length as it stands,
 * smoothed by `smooth`, are least. Returns how far the furthest moved. */
function reweighted(
  board: HookedBoard,
  contacts: Map<number, Point>,
  ids: readonly number[],
  smooth: number,
): number {
  const n = ids.length;
  const index = new Map(ids.map((id, i) => [id, i]));
  const m = ids.map(() => new Array<number>(n).fill(0));
  const rx = new Array<number>(n).fill(0);
  const ry = new Array<number>(n).fill(0);
  board.ropes.forEach((rope, a) => {
    if (rope === null) return;
    const line = lineOf(board, contacts, a);
    const at = [-1, ...rope.hooks.map(({ id }) => index.get(id) as number), -1];
    for (let s = 0; s + 1 < line.length; s++) {
      const [p, q] = [line[s], line[s + 1]];
      const w = 1 / Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + smooth ** 2);
      for (const [i, j, other] of [
        [at[s], at[s + 1], q],
        [at[s + 1], at[s], p],
      ] as const) {
        if (i === -1) continue;
        m[i][i] += w;
        if (j !== -1) m[i][j] -= w;
        else {
          rx[i] += w * other.x;
          ry[i] += w * other.y;
        }
      }
    }
  });
  const xs = solve(
    m.map((row) => [...row]),
    rx,
  );
  const ys = solve(m, ry);
  let moved = 0;
  ids.forEach((id, i) => {
    const c = contacts.get(id) as Point;
    moved = Math.max(moved, Math.hypot(xs[i] - c.x, ys[i] - c.y));
    contacts.set(id, { x: xs[i], y: ys[i] });
  });
  return moved;
}

/** Each rope's shape, its contacts placed where the ropes through them are
 * shortest in all. The total length is convex in the contacts, and every
 * contact moves at once (Weiszfeld's step for all of them together): two
 * contacts the shortest shape puts together, as a coil's, then move as one,
 * where moving one at a time would hold each on the other. The steps are
 * fixed and start from a fixed place, so the shape is the same every run. */
export function tauten(board: HookedBoard): Shapes {
  const contacts = startContacts(board);
  const ids = [...contacts.keys()].sort((p, q) => p - q);
  if (ids.length > 0)
    for (const smooth of SMOOTHINGS)
      for (let round = 0; round < 200; round++)
        if (reweighted(board, contacts, ids, smooth) < smooth * 1e-4) break;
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

/** Where polylines `s` and `t` cross, each as its place along both; a
 * point the two share as a vertex (a contact) is not a crossing. */
export function crossings(s: readonly Point[], t: readonly Point[]): [Along, Along][] {
  const out: [Along, Along][] = [];
  const shared = s.slice(1, -1).filter((p) => t.slice(1, -1).some((q) => near(p, q)));
  for (let i = 0; i + 1 < s.length; i++) {
    for (let j = 0; j + 1 < t.length; j++) {
      const m = meet(s[i], s[i + 1], t[j], t[j + 1]);
      if (m === null) continue;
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

/** Whether rope `a` comes off: on, with no contact, and above every rope its
 * shape crosses. Such a rope is straight. */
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
 * does: a rope with no contact bends no other, so the order is immaterial. */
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

/** Of the stretch's crossings with another rope, each as its place along
 * the stretch and along that rope, the place along that rope nearest to
 * `along`. */
function nearestOf(stretchMet: readonly [Along, Along][], along: number): number {
  return stretchMet.reduce(
    (best, [, y]) => (Math.abs(y - along) < Math.abs(best - along) ? y : best),
    stretchMet[0][1],
  );
}

/** A move being worked out: the board as it stood, the move, each rope's
 * shape before it, the stretch laid from the old socket to the new over
 * everything, the changes so far, and the next contact's id. */
interface Working {
  readonly board: HookedBoard;
  readonly move: EndMove;
  readonly shapes: Shapes;
  readonly stretch: readonly Point[];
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

/** The table's last two rows: the moved rope is caught on `b` at the
 * contacts `mine` (indices into its own), and the stretch crosses `b`
 * where `stretchMet` says, an odd number of times. */
function caughtChanges(
  working: Working,
  b: number,
  mine: readonly number[],
  stretchMet: readonly [Along, Along][],
): void {
  const { board, move, changes } = working;
  const { rope: a, end } = move;
  const ra = board.ropes[a] as Rope;
  // The contact nearest the moving end, and the leg from it to that end.
  const i = end === 1 ? mine[mine.length - 1] : mine[0];
  const { id, overLeg } = ra.hooks[i];
  if (overLeg === end) {
    // The leg lay over B, and is laid over it again: it slides off.
    changes.removed.add(id);
    if (mine.length === 1) changes.over.push([b, a]);
    return;
  }
  // The leg lay under B, and is laid back over it: wound round again,
  // beside the contact it was wound at, on both ropes.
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

/** The table, for the moved rope and one other rope `b`. */
function pairChanges(working: Working, b: number): void {
  const { board, move, shapes, stretch, changes } = working;
  const { rope: a, end } = move;
  const line = shapes[b] as Point[];
  const stretchMet = crossings(stretch, line);
  const laidOver = stretchMet.length % 2 === 1;
  const mine = (board.ropes[a] as Rope).hooks.flatMap((h, i) =>
    h.rope === b ? [i] : [],
  );
  if (mine.length > 0) {
    if (laidOver) caughtChanges(working, b, mine, stretchMet);
    return;
  }
  const met = crossings(shapes[a] as Point[], line);
  const crossed = met.length % 2 === 1;
  if (crossed && !laidOver) return;
  if (!crossed || board.above[a][b]) {
    changes.over.push([a, b]);
    return;
  }
  // A passed under B and is laid back over it: caught where it crossed, at
  // its crossing nearest the moving end, between the contacts it had there.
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
function renumbered(board: HookedBoard): HookedBoard {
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

/** The board after `move`, with nothing yet taken off, or why it cannot be
 * made. */
export function moveEnd(board: HookedBoard, move: EndMove): HookedBoard | Refusal {
  const { rope: a, end, to } = move;
  const rope = board.ropes[a];
  if (rope === null) return "off";
  if (to < 0 || to >= board.sockets.length || occupied(board)[to]) return "occupied";
  const shapes = tauten(board);
  const stretch = [board.sockets[rope.ends[end]], board.sockets[to]];
  const changes: Changes = { inserts: new Map(), removed: new Set(), over: [] };
  let last = Math.max(
    -1,
    ...board.ropes.flatMap((r) => r?.hooks.map((h) => h.id) ?? []),
  );
  const nextId = () => ++last;
  const working = { board, move, shapes, stretch, changes, nextId };
  for (const [b, line] of shapes.entries())
    if (b !== a && line !== null) pairChanges(working, b);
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
  return swept(renumbered({ sockets: board.sockets, ropes, above }), shapes, a);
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

/** `board` after a move with each pair that came to cross, the moved rope
 * `a` and pairs in contact aside, ordered by which swept across the other:
 * a rope cannot pass under a pegged end, so the one that swept lies over.
 * `before` is each rope's shape before the move. */
function swept(board: HookedBoard, before: Shapes, a: number): HookedBoard {
  const after = tauten(board);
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
