/**
 * Deals a board of shaded squares and one loop: the loop first, bent until
 * its gaps lie apart and it is the only loop round them, then each gap shaded
 * or made a clue until the solver finishes the board. The loop comes first
 * because clues only say which squares are shaded: where two loops run round
 * the same gaps, no clue tells them apart (the generator's notes in
 * JoshMermel/yajilin, MIT).
 */

import { type RandomState, randomUpto } from "../../src/engine/random/index.ts";
import { type Board, type Clue, solve, type Tier, ways } from "./solve.ts";

/** The share of the squares the loop leaves out. */
const GAPS = 0.27;
/** How often a gap starts shaded, where it may be. */
const SHADE = 0.8;

export interface Dealt {
  /** Each square's lines, a bit a direction, 0 off the loop. */
  loop: Uint8Array;
  shaded: Uint8Array;
  clues: (Clue | null)[];
  /** How many loops were drawn for it. */
  loops: number;
}

const chance = (rs: RandomState, p: number) => randomUpto(rs, 1 << 20) < p * (1 << 20);
function one<T>(rs: RandomState, of: readonly T[]): T {
  const [v] = of.slice(randomUpto(rs, of.length));
  if (v === undefined) throw new Error("nothing to choose from");
  return v;
}
function shuffled<T>(rs: RandomState, of: readonly T[]): T[] {
  return of
    .map((v) => ({ v, at: randomUpto(rs, 1 << 24) }))
    .sort((a, z) => a.at - z.at)
    .map(({ v }) => v);
}

/** Swaps the four edges of the two-by-two block at `a`, where that leaves
 * one loop: a side of it pushed out or in, or a corner of it folded over. */
function toggle(b: Board, loop: Uint8Array, a: number): boolean {
  const at = [a, a + 1, a + b.n, a + b.n + 1];
  const [p, q, r, s] = at.map((c) => loop[c] ?? 0) as [number, number, number, number];
  const [top, left, right, bottom] = [p & 2, p & 4, s & 1, s & 8].map(Boolean);
  const drawn = [top, left, right, bottom].filter(Boolean).length;
  if (drawn === 0 || drawn === 4 || (drawn === 2 && top === bottom)) return false;
  const next = [p ^ 6, q ^ 12, r ^ 3, s ^ 9];
  if (next.some((m) => m !== 0 && ways(m) !== 2)) return false;
  at.forEach((c, i) => {
    loop[c] = next[i] ?? 0;
  });
  return true;
}

/** How far the loop is from the gaps wanted: too many or few, or too many
 * side by side. */
function misfit(b: Board, loop: Uint8Array): number {
  let [gaps, pairs] = [0, 0];
  for (let c = 0; c < b.count; c++) {
    if (loop[c]) continue;
    gaps++;
    for (const d of [1, 2]) if (b.to(c, d) >= 0 && !loop[b.to(c, d)]) pairs++;
  }
  return (
    Math.abs(gaps - Math.round(b.count * GAPS)) +
    1.5 * Math.max(0, pairs - b.count / 25)
  );
}

/** A loop that is the only one round its gaps, by the tier's deductions, or
 * null. */
function dealLoop(b: Board, tier: Tier, rs: RandomState): Uint8Array | null {
  const blocks = [...Array(b.count).keys()].filter(
    (c) => b.to(c, 1) >= 0 && b.to(c, 2) >= 0,
  );
  const loop = new Uint8Array(b.count);
  const start = one(rs, blocks);
  loop.set([6, 12], start);
  loop.set([3, 9], start + b.n);
  let fit = misfit(b, loop);
  const steps = 80 * b.count;
  for (let i = 0; i < steps; i++) {
    const a = one(rs, blocks);
    if (!toggle(b, loop, a)) continue;
    const now = misfit(b, loop);
    const heat = 2 * Math.exp((-3 * i) / steps);
    if (now <= fit || chance(rs, Math.exp((fit - now) / heat))) fit = now;
    else toggle(b, loop, a);
  }
  const none = Array(b.count).fill(null);
  const open = () => solve(b, none, tier, loop).left;
  let left = open();
  for (let i = 0; i < 400 && left > 0; i++) {
    const a = one(rs, blocks);
    if (!toggle(b, loop, a)) continue;
    const now = misfit(b, loop);
    const nowLeft = now > fit + 2 ? Number.POSITIVE_INFINITY : open();
    if (nowLeft <= left) [left, fit] = [nowLeft, now];
    else toggle(b, loop, a);
  }
  return left > 0 ? null : loop;
}

/** The gaps of a loop, each shaded or a clue with a way to point. */
class Gaps {
  readonly shaded: Uint8Array;
  private readonly aim: Uint8Array;

  constructor(
    private readonly b: Board,
    readonly at: readonly number[],
    private readonly tier: Tier,
    private readonly rs: RandomState,
  ) {
    this.shaded = new Uint8Array(b.count);
    this.aim = new Uint8Array(b.count);
    for (const c of shuffled(rs, at)) if (chance(rs, SHADE)) this.shade(c);
    for (const c of at) this.turn(c);
  }

  /** Shades `c` where no square beside it is. */
  shade(c: number): boolean {
    if (this.shaded[c] || this.b.around(c).some((e) => this.shaded[e])) return false;
    this.shaded[c] = 1;
    return true;
  }

  private counted(c: number, d: number): number {
    return this.b.ray(c, d).filter((e) => this.shaded[e]).length;
  }

  /** Points `c` a random way, mostly one with a shaded square in it. */
  turn(c: number): void {
    const wide = [0, 1, 2, 3].filter((d) => this.b.ray(c, d).length > 1);
    const some = wide.filter((d) => this.counted(c, d) > 0);
    this.aim[c] = one(this.rs, some.length && chance(this.rs, 0.85) ? some : wide);
  }

  clues(): (Clue | null)[] {
    const out: (Clue | null)[] = Array(this.b.count).fill(null);
    for (const c of this.at) {
      const d = this.aim[c] ?? 0;
      if (!this.shaded[c]) out[c] = { d, k: this.counted(c, d) };
    }
    return out;
  }

  left(): number {
    return solve(this.b, this.clues(), this.tier).left;
  }

  /** Changes one gap at a time, keeping what leaves no more undecided. */
  climb(): boolean {
    let left = this.left();
    for (let i = 0; i < 80 && left > 0; i++) {
      const c = one(this.rs, this.at);
      const [shaded, aim] = [this.shaded[c] ?? 0, this.aim[c] ?? 0];
      if (shaded) this.shaded[c] = 0;
      else if (!chance(this.rs, 0.4) || !this.shade(c)) this.turn(c);
      const now = this.left();
      if (now <= left) left = now;
      else [this.shaded[c], this.aim[c]] = [shaded, aim];
    }
    return left === 0;
  }

  /** Shades every clue the board can do without, then turns each clue of 0
   * to one that counts something where the board is still finished. */
  thin(): void {
    for (const c of shuffled(this.rs, this.at))
      if (this.shade(c) && this.left() > 0) this.shaded[c] = 0;
    for (const c of shuffled(this.rs, this.at)) {
      const was = this.aim[c] ?? 0;
      if (this.shaded[c] || this.counted(c, was) > 0) continue;
      const better = shuffled(this.rs, [0, 1, 2, 3]).find((d) => {
        this.aim[c] = d;
        return this.counted(c, d) > 0 && this.left() === 0;
      });
      this.aim[c] = better ?? was;
    }
  }
}

export function deal(b: Board, tier: Tier, rs: RandomState): Dealt {
  for (let loops = 1; ; loops++) {
    const loop = dealLoop(b, tier, rs);
    if (loop === null) continue;
    const off = [...loop.keys()].filter((c) => !loop[c]);
    const gaps = new Gaps(b, off, tier, rs);
    if (!gaps.climb()) continue;
    gaps.thin();
    return { loop, shaded: gaps.shaded, clues: gaps.clues(), loops };
  }
}
