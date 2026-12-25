/**
 * Deals a board: the pieces first, then a region grown round each, then clear
 * squares moved between regions while the solver gets further. Where it gets no
 * further, the part it left undecided is laid again and the rest kept. The order, and
 * that only clear squares move, is that of sen-ltd/lits (MIT).
 */

import { shuffle } from "../../src/engine/board/shuffle.ts";
import { type RandomState, randomUpto } from "../../src/engine/random/index.ts";
import {
  type Board,
  type Place,
  placesIn,
  type Regions,
  type Solved,
  solve,
  type Tier,
} from "./solve.ts";

export interface Dealt {
  regions: Regions;
  pieces: Place[];
  shaded: Uint8Array;
  solved: Solved;
  /** Boards begun, and regions tried. */
  begun: number;
  tried: number;
}

/** Pieces laid beside those kept until no more fit, all joined, none by its
 * like, no 2x2. */
function lay(
  b: Board,
  rs: RandomState,
  kept: Place[],
  taken: (c: number) => boolean,
): Place[] {
  const shaded = new Uint8Array(b.count);
  const owner = new Int16Array(b.count).fill(-1);
  const pieces: Place[] = [];
  const add = (p: Place) => {
    for (const c of p.cells) {
      shaded[c] = 1;
      owner[c] = pieces.length;
    }
    pieces.push(p);
  };
  kept.forEach(add);
  const fits = (p: Place) => {
    if (p.cells.some((c) => shaded[c] || taken(c))) return false;
    const touched = p.rim.filter((c) => shaded[c]);
    if (touched.some((c) => pieces[owner[c] ?? 0]?.shape === p.shape)) return false;
    return !p.cells.some((c) =>
      (b.blocks[c] ?? []).some((k) => k.every((d) => shaded[d] || p.cells.includes(d))),
    );
  };
  // What does not fit now never will.
  let order = b.places.filter(fits);
  for (;;) {
    shuffle(order, rs);
    const joins = (p: Place) => !pieces.length || p.rim.some((c) => shaded[c]);
    // One of each shape is looked for in turn, or the straight ones, which fit
    // in the fewest places, are seldom laid.
    const want = randomUpto(rs, 4);
    const p = order.find((q) => q.shape === want && joins(q)) ?? order.find(joins);
    if (!p) return pieces;
    add(p);
    order = order.filter(fits);
  }
}

/** Whether the pieces all join. */
function joined(b: Board, pieces: Place[]): boolean {
  const on = new Set(pieces.flatMap((p) => p.cells));
  const queue = [pieces[0]?.cells[0] ?? 0];
  const seen = new Set(queue);
  for (const c of queue)
    for (const d of b.near[c] ?? [])
      if (on.has(d) && !seen.has(d)) {
        seen.add(d);
        queue.push(d);
      }
  return seen.size === on.size;
}

const LARGEST = 11;
/** How much worse a move may leave the board, how long it is mended, in moves a
 * square, and how many layings the densest is taken of. */
const HEAT = 2;
const PATIENCE = 0.7;
const LAYINGS = 20;
/** How many times the undecided part is laid again before the whole is. */
const AGAIN = 12;

/** A board part dealt: the pieces, and each square's region or -1. */
interface Laid {
  pieces: Place[];
  of: Int8Array;
}

/** The densest of some layings beside the regions kept. */
function layDense(b: Board, rs: RandomState, keep: Laid): Laid | null {
  let pieces: Place[] | null = null;
  for (let i = 0; i < LAYINGS; i++) {
    const other = lay(b, rs, keep.pieces, (c) => (keep.of[c] ?? -1) >= 0);
    if (other.length > (pieces?.length ?? 0) && joined(b, other)) pieces = other;
  }
  const of = keep.of.slice();
  pieces?.forEach((p, r) => {
    for (const c of p.cells) of[c] = r;
  });
  return pieces && { pieces, of };
}

/** Gives every square left a region, each time the one that gives a piece the
 * fewest new places. */
function grow(b: Board, rs: RandomState, { of }: Laid): void {
  while (of.includes(-1)) {
    const edge: [number, number][] = [];
    for (let c = 0; c < b.count; c++)
      if (of[c] === -1)
        for (const d of b.near[c] ?? []) if (of[d] !== -1) edge.push([c, of[d] ?? 0]);
    const adds = edge.map(([c, r]) => {
      const more = (b.placesAt[c] ?? []).filter((p) =>
        p.cells.every((d) => d === c || of[d] === r),
      );
      return more.length + of.filter((g) => g === r).length / 4;
    });
    const least = Math.min(...adds);
    const pick = edge.filter((_, k) => adds[k] === least);
    const [c, r] = pick[randomUpto(rs, pick.length)] ?? [0, 0];
    of[c] = r;
  }
}

/** Whether region r stays in one piece without c. */
function holds(b: Board, { pieces, of }: Laid, c: number, r: number): boolean {
  const queue = [pieces[r]?.cells[0] ?? 0];
  const seen = new Set(queue);
  for (const e of queue)
    for (const d of b.near[e] ?? [])
      if (d !== c && of[d] === r && !seen.has(d)) {
        seen.add(d);
        queue.push(d);
      }
  return seen.size === of.filter((g) => g === r).length - 1;
}

/** The clear squares in or beside what is undecided, each with a region it
 * could move to. */
function movesOf(
  b: Board,
  { pieces, of }: Laid,
  value: Uint8Array,
): [number, number][] {
  const size = pieces.map((_, r) => of.filter((g) => g === r).length);
  const shaded = new Set(pieces.flatMap((p) => p.cells));
  const moves: [number, number][] = [];
  for (let c = 0; c < b.count; c++) {
    if (shaded.has(c)) continue;
    const near = b.near[c] ?? [];
    if (value[c] !== 0 && near.every((d) => value[d] !== 0)) continue;
    for (const g of new Set(near.map((d) => of[d] ?? 0)))
      if (g !== of[c] && (size[g] ?? 0) < LARGEST) moves.push([c, g]);
  }
  return moves;
}

/** Moves clear squares between regions while the solver gets further. */
function mend(
  b: Board,
  rs: RandomState,
  laid: Laid,
  reach: () => Solved,
): { at: Solved; tried: number } {
  const score = (s: Solved) => s.left * 3 + s.room;
  let at = reach();
  let best = score(at);
  let tried = 0;
  for (let since = 0; at.left > 0 && since < PATIENCE * b.count; since++) {
    const moves = movesOf(b, laid, at.value);
    if (moves.length === 0) break;
    const [c, g] = moves[randomUpto(rs, moves.length)] ?? [0, 0];
    const r = laid.of[c] ?? 0;
    if (!holds(b, laid, c, r)) continue;
    laid.of[c] = g;
    tried++;
    const next = reach();
    const worse = Math.floor(HEAT * -Math.log((randomUpto(rs, 1000) + 1) / 1001));
    if (score(next) > score(at) + worse) {
      laid.of[c] = r;
      continue;
    }
    if (score(next) < best) {
      best = score(next);
      since = -1;
    }
    at = next;
  }
  return { at, tried };
}

/** The regions wholly decided, with the squares they have. */
function decided({ pieces, of }: Laid, value: Uint8Array): Laid {
  const number = new Map<number, number>();
  pieces.forEach((_, r) => {
    if (!of.some((g, c) => g === r && value[c] === 0)) number.set(r, number.size);
  });
  return {
    pieces: pieces.filter((_, r) => number.has(r)),
    of: of.map((g) => number.get(g) ?? -1),
  };
}

/** A board the tier finishes and, where it `means` the tier, no lower one does. */
export function deal(
  b: Board,
  tier: Tier,
  mostDropped: number,
  means: boolean,
  rs: RandomState,
): Dealt {
  const nothing: Laid = { pieces: [], of: new Int8Array(b.count).fill(-1) };
  let keep = nothing;
  let tried = 0;
  let again = 0;
  for (let begun = 1; ; begun++) {
    const laid = layDense(b, rs, keep);
    keep = nothing;
    if (!laid) continue;
    grow(b, rs, laid);
    const regions = { of: laid.of, count: laid.pieces.length };
    const reach = (t: Tier) =>
      solve(b, regions, t, mostDropped, placesIn(b, regions), true);
    const mended = mend(b, rs, laid, () => reach(tier));
    tried += mended.tried;
    if (mended.at.left > 0 && again < AGAIN) {
      again++;
      keep = decided(laid, mended.at.value);
      continue;
    }
    again = 0;
    if (mended.at.left > 0) continue;
    if (means && tier > 0 && reach((tier - 1) as Tier).left === 0) continue;
    const { pieces } = laid;
    const shaded = new Uint8Array(b.count);
    for (const p of pieces) for (const c of p.cells) shaded[c] = 1;
    const solved = solve(b, regions, tier, mostDropped);
    return { regions, pieces, shaded, solved, begun, tried };
  }
}
