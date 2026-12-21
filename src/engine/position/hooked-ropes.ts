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
 * to its second, each contact at the middle of the four points its two ropes
 * run on to ({@link tauten}): ropes that pull like springs, at rest.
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

/** How close two points are one: a rounding of {@link tauten}'s. */
const TOUCH = 1e-6;

/** Each contact's knot: the contacts that lie at one point, by the least id
 * of them. A pair's contacts next to each other on both ropes are turns of
 * one knot. Throws on a contact not on two ropes that name each other. */
function knotsOf({ ropes }: HookedBoard): Map<number, number> {
  const held = new Map<number, { a: number; b: number; i: number }[]>();
  ropes.forEach((rope, a) => {
    rope?.hooks.forEach(({ id, rope: b }, i) => {
      held.set(id, [...(held.get(id) ?? []), { a, b, i }]);
    });
  });
  for (const [id, on] of held)
    if (on.length !== 2 || on[0].a !== on[1].b || on[0].b !== on[1].a)
      throw new Error(`hooked-ropes: contact ${id} is not one pair's`);
  const knots = new Map([...held.keys()].map((id) => [id, id]));
  for (const rope of ropes)
    rope?.hooks.forEach((h, i) => {
      const next = rope.hooks[i + 1];
      if (next === undefined || next.rope !== h.rope) return;
      const [p, q] = [h.id, next.id].map((id) =>
        (ropes[h.rope] as Rope).hooks.findIndex((x) => x.id === id),
      );
      if (Math.abs(p - q) !== 1) return;
      const [from, to] = [knots.get(next.id), knots.get(h.id)] as [number, number];
      const least = Math.min(from, to);
      for (const [id, k] of knots) if (k === from || k === to) knots.set(id, least);
    });
  return knots;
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

/** Each rope's shape, its contacts where the ropes rest if each stretch pulls
 * as a spring does, by its length: every knot at the middle of the four
 * points its two ropes run on to. One linear system, with one answer. A knot
 * so lies among what holds it, clear of the pegs, where ropes drawn as short
 * as they go pull a knot onto a peg whenever it can slide there. */
export function tauten(board: HookedBoard): Shapes {
  const knots = knotsOf(board);
  const index = new Map([...new Set(knots.values())].map((k, i) => [k, i]));
  const n = index.size;
  const at = (id: number) => index.get(knots.get(id) as number) as number;
  const pull = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const x = new Array<number>(n).fill(0);
  const y = new Array<number>(n).fill(0);
  for (const rope of board.ropes) {
    if (rope === null) continue;
    const [first, last] = rope.ends.map((s) => board.sockets[s]);
    const line = [first, ...rope.hooks.map(({ id }) => at(id)), last];
    for (let s = 0; s + 1 < line.length; s++) {
      const ends = [line[s], line[s + 1]];
      if (ends[0] === ends[1]) continue;
      for (const [p, q] of [ends, [ends[1], ends[0]]]) {
        if (typeof p !== "number") continue;
        pull[p][p]++;
        if (typeof q === "number") pull[p][q]--;
        else {
          x[p] += q.x;
          y[p] += q.y;
        }
      }
    }
  }
  const xs = solve(
    pull.map((row) => [...row]),
    x,
  );
  const ys = solve(pull, y);
  const contacts = new Map(
    [...knots.keys()].map((id) => [id, { x: xs[at(id)], y: ys[at(id)] }]),
  );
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

const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < TOUCH;

/** Which side of the line from `p` to `q` each point of `s` lies on, as
 * whether it is the left. An end on the line is taken a hair toward its
 * `lean`; a point between, on the line, as on the left. */
function sidesOf(
  s: readonly Point[],
  p: Point,
  q: Point,
  leans: readonly [Point, Point],
): boolean[] {
  const left = (v: Point) => cross(p, q, v) >= -EPS;
  const on = (v: Point) => Math.abs(cross(p, q, v)) <= EPS;
  return s.map((v, i) => {
    if (i === 0 && on(v)) return left(leans[0]);
    if (i === s.length - 1 && on(v)) return left(leans[1]);
    return left(v);
  });
}

/** The points either end of `s` runs on to. */
const inward = (s: readonly Point[]): [Point, Point] => [s[1], s[s.length - 2]];

/** Where polylines `s` and `t` cross, each as its place along both; a
 * point the two share as a vertex (a contact) is not a crossing. Nor is an
 * end of either lying on the other: the end is taken a hair back along its
 * own line, the side it comes from, so a rope whose line runs exactly
 * through another's peg passes over the peg and crosses nothing there. Where
 * `s` is no rope, `leans` says which way each of its ends is taken. */
export function crossings(
  s: readonly Point[],
  t: readonly Point[],
  leans: readonly [Point, Point] = inward(s),
): [Along, Along][] {
  const shared = s.slice(1, -1).filter((p) => t.slice(1, -1).some((q) => near(p, q)));
  const ofS = t.slice(1).map((q, j) => sidesOf(s, t[j], q, leans));
  const ofT = s.slice(1).map((q, i) => sidesOf(t, s[i], q, inward(t)));
  const out: { along: [Along, Along]; here: Point }[] = [];
  for (let i = 0; i + 1 < s.length; i++)
    for (let j = 0; j + 1 < t.length; j++) {
      if (ofS[j][i] === ofS[j][i + 1] || ofT[i][j] === ofT[i][j + 1]) continue;
      const [p, q, y, z] = [s[i], s[i + 1], t[j], t[j + 1]];
      // Of the two ends' distances from the other's line, the share before it.
      const share = (d0: number, d1: number) => (d0 === d1 ? 0 : d0 / (d0 - d1));
      const clamp = (f: number) => Math.max(0, Math.min(1, f));
      const u = clamp(share(cross(y, z, p), cross(y, z, q)));
      const v = clamp(share(cross(p, q, y), cross(p, q, z)));
      const here = { x: p.x + u * (q.x - p.x), y: p.y + u * (q.y - p.y) };
      if (shared.some((c) => near(c, here))) continue;
      // A line that only touches a bend meets both its stretches there.
      const twin = out.findIndex((o) => near(o.here, here));
      if (twin >= 0) out.splice(twin, 1);
      else out.push({ along: [i + u, j + v], here });
    }
  return out.map(({ along }) => along);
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

/** Where the stretch a move carries its end along crosses the rope drawn as
 * `line`: straight from the old socket to the new. An end on `line`, at
 * either socket, lies on the side its own rope comes from. */
function stretchCrossings(
  board: HookedBoard,
  shapes: Shapes,
  { rope: a, end, to }: EndMove,
  line: readonly Point[],
): [Along, Along][] {
  const mine = shapes[a] as readonly Point[];
  const [from, next] =
    end === 0 ? mine : [mine[mine.length - 1], mine[mine.length - 2]];
  return crossings([from, board.sockets[to]], line, [next, next]);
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
  b: number,
): PairEffect {
  const { rope: a, end } = move;
  const line = shapes[b] as Point[];
  const stretchMet = stretchCrossings(board, shapes, move, line);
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
  const changes: Changes = { inserts: new Map(), removed: new Set(), over: [] };
  let last = Math.max(
    -1,
    ...board.ropes.flatMap((r) => r?.hooks.map((h) => h.id) ?? []),
  );
  const nextId = () => ++last;
  const working = { board, move, changes, nextId };
  for (const [b, line] of shapes.entries())
    if (b !== a && line !== null)
      pairChanges(working, b, pairEffect(board, move, shapes, b));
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
  let count = 0;
  for (const rope of board.ropes) count += (rope?.hooks.length ?? 0) / 2;
  for (const [b, line] of shapes.entries()) {
    if (b === a || line === null) continue;
    const { kind } = pairEffect(board, move, shapes, b);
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
