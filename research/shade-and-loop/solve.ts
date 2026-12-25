/**
 * A solver for boards of shaded squares and one loop, by the deductions a
 * person makes. Squares are numbered in reading order, and directions are 0
 * up, 1 right, 2 down, 3 left; a mask holds a bit a direction.
 */

export interface Clue {
  /** The way its arrow points. */
  d: number;
  /** How many shaded squares lie that way. */
  k: number;
}
export type Clues = readonly (Clue | null)[];

const OPEN = 0;
export const SHADED = 1;
export const LOOP = 2;
const CLUE = 3;
const DIRS = [0, 1, 2, 3] as const;

export const back = (d: number): number => (d + 2) % 4;
export const ways = (mask: number): number =>
  DIRS.filter((d) => mask & (1 << d)).length;

/** The board's geometry: each square's neighbor each way, or -1. */
export class Board {
  readonly count: number;
  private readonly beside: Int16Array;

  constructor(readonly n: number) {
    this.count = n * n;
    this.beside = new Int16Array(this.count * 4);
    for (let c = 0; c < this.count; c++) {
      const [x, y] = [c % n, Math.floor(c / n)];
      this.beside.set(
        [
          y > 0 ? c - n : -1,
          x < n - 1 ? c + 1 : -1,
          y < n - 1 ? c + n : -1,
          x > 0 ? c - 1 : -1,
        ],
        c * 4,
      );
    }
  }

  to(c: number, d: number): number {
    return this.beside[c * 4 + d] ?? -1;
  }

  around(c: number): number[] {
    return DIRS.map((d) => this.to(c, d)).filter((e) => e >= 0);
  }

  /** The squares from `c` to the board's edge, `c` left out. */
  ray(c: number, d: number): number[] {
    const out: number[] = [];
    for (let e = this.to(c, d); e >= 0; e = this.to(e, d)) out.push(e);
    return out;
  }
}

/** Thrown where the marks can't all hold. */
class Broken extends Error {}
/** Thrown where a what-if runs past the marks it may make. */
class TooFar extends Error {}

/** What is known of a board, and each deduction that adds to it. */
class Position {
  readonly cell: Uint8Array;
  readonly line: Uint8Array;
  readonly none: Uint8Array;
  marks = 0;

  constructor(
    readonly b: Board,
    readonly clues: Clues,
    from?: Position,
    private readonly most = Number.POSITIVE_INFINITY,
  ) {
    this.cell = from?.cell.slice() ?? new Uint8Array(b.count);
    this.line = from?.line.slice() ?? new Uint8Array(b.count);
    this.none = from?.none.slice() ?? new Uint8Array(b.count);
    if (from !== undefined) return;
    for (let c = 0; c < b.count; c++) {
      if (clues[c]) this.cell[c] = CLUE;
      for (const d of DIRS) if (b.to(c, d) < 0) this.none[c] = this.shut(c) | (1 << d);
    }
  }

  at(c: number): number {
    return this.cell[c] ?? OPEN;
  }
  drawn(c: number): number {
    return this.line[c] ?? 0;
  }
  shut(c: number): number {
    return this.none[c] ?? 0;
  }
  undecided(c: number, d: number): boolean {
    return this.b.to(c, d) >= 0 && !((this.drawn(c) | this.shut(c)) & (1 << d));
  }

  private spend(): void {
    if (++this.marks > this.most) throw new TooFar();
  }

  setCell(c: number, v: number): void {
    if (this.at(c) === v) return;
    if (this.at(c) !== OPEN) throw new Broken();
    this.cell[c] = v;
    this.spend();
  }

  setEdge(c: number, d: number, on: boolean): void {
    const [mine, other] = on ? [this.line, this.none] : [this.none, this.line];
    const e = this.b.to(c, d);
    if ((other[c] ?? 0) & (1 << d)) throw new Broken();
    if ((mine[c] ?? 0) & (1 << d)) return;
    mine[c] = (mine[c] ?? 0) | (1 << d);
    mine[e] = (mine[e] ?? 0) | (1 << back(d));
    this.spend();
  }

  /** Settles the square's sides not yet decided. */
  private settleSides(c: number, on: boolean): void {
    for (const d of DIRS) if (this.undecided(c, d)) this.setEdge(c, d, on);
  }

  /** A shaded square or a clue has no line, and the squares beside a shaded
   * one are on the loop. */
  private offLoop(c: number): void {
    if (this.drawn(c) !== 0) throw new Broken();
    this.settleSides(c, false);
    if (this.at(c) !== SHADED) return;
    for (const e of this.b.around(c)) if (this.at(e) !== CLUE) this.setCell(e, LOOP);
  }

  /** A square's own ways: one with fewer than two is shaded, and one on the
   * loop has just two lines. */
  square(c: number): void {
    if (this.at(c) === CLUE || this.at(c) === SHADED) {
      this.offLoop(c);
      return;
    }
    const lines = ways(this.drawn(c));
    const open = 4 - ways(this.shut(c));
    if (lines > 2) throw new Broken();
    if (lines > 0) this.setCell(c, LOOP);
    if (open < 2) this.setCell(c, SHADED);
    else if (lines === 2) this.settleSides(c, false);
    else if (open === 2 && this.at(c) === LOOP) this.settleSides(c, true);
  }

  /** What every way of laying a clue's shaded squares agrees on, no two of
   * them side by side. */
  count(clue: Clue, ray: readonly number[]): void {
    const shade = new Uint8Array(ray.length);
    const leave = new Uint8Array(ray.length);
    const memo = new Map<number, boolean>();
    const lay = (i: number, left: number, beside: number): boolean => {
      if (left < 0) return false;
      if (i === ray.length) return left === 0;
      const key = i * 128 + left * 2 + beside;
      const had = memo.get(key);
      if (had !== undefined) return had;
      const v = this.at(ray[i] ?? 0);
      const without = v !== SHADED && lay(i + 1, left, 0);
      const withIt = (v === SHADED || v === OPEN) && !beside && lay(i + 1, left - 1, 1);
      if (without) leave[i] = 1;
      if (withIt) shade[i] = 1;
      memo.set(key, without || withIt);
      return without || withIt;
    };
    if (!lay(0, clue.k, 0)) throw new Broken();
    ray.forEach((c, i) => {
      if (this.at(c) === OPEN && shade[i] !== leave[i])
        this.setCell(c, shade[i] ? SHADED : LOOP);
    });
  }

  /** The stretch of loop each square is in, by the stretch's first square. */
  private stretches(): Map<number, number[]> {
    const all = new Map<number, number[]>();
    const seen = new Set<number>();
    for (let c = 0; c < this.b.count; c++) {
      if (this.drawn(c) === 0 || seen.has(c)) continue;
      const run = [c];
      seen.add(c);
      for (const at of run)
        for (const d of DIRS) {
          const e = this.b.to(at, d);
          if (this.drawn(at) & (1 << d) && !seen.has(e)) {
            seen.add(e);
            run.push(e);
          }
        }
      all.set(c, run);
    }
    return all;
  }

  /** An edge that would close a loop with a loop square still off it. */
  closing(): void {
    const total = this.cell.reduce((a, v) => a + (v === LOOP ? 1 : 0), 0);
    for (const run of this.stretches().values()) {
      if (run.length === total) continue;
      const ends = run.filter((c) => ways(this.drawn(c)) === 1);
      const [a, z] = ends;
      if (a === undefined || z === undefined) throw new Broken();
      for (const d of DIRS)
        if (this.b.to(a, d) === z && this.undecided(a, d)) this.setEdge(a, d, false);
    }
  }

  /** The squares the loop could run through with square `skip` or the edge
   * `cut` out of it, every known loop square on it, or null where none is
   * left: a loop passes no square twice, so it lies in one block of the open
   * edges, a part no single square cuts. */
  block(skip: number, cut?: { c: number; d: number }): Set<number> | null {
    const loop = new Set<number>();
    for (let c = 0; c < this.b.count; c++) if (this.at(c) === LOOP) loop.add(c);
    const [root] = loop;
    if (root === undefined) return null;
    const num = new Map<number, number>();
    const stack: number[] = [];
    let found: Set<number> | null = null;
    const isCut = (c: number, d: number) =>
      cut !== undefined &&
      ((c === cut.c && d === cut.d) ||
        (this.b.to(c, d) === cut.c && back(d) === cut.d));
    const take = (c: number, upTo: number): void => {
      const block = new Set([c, ...stack.splice(stack.indexOf(upTo))]);
      if (block.size < 3 || ![...loop].every((l) => block.has(l))) return;
      found = found === null ? block : new Set([...found, ...block]);
    };
    /** The lowest number reached from `c` without going back by `from`. */
    const walk = (c: number, from: number): number => {
      const mine = num.size + 1;
      let low = mine;
      num.set(c, mine);
      stack.push(c);
      for (const d of DIRS) {
        const e = this.b.to(c, d);
        if (this.shut(c) & (1 << d) || e === skip || e === from || isCut(c, d))
          continue;
        const had = num.get(e);
        const reached = had ?? walk(e, c);
        low = Math.min(low, reached);
        if (had === undefined && reached >= mine) take(c, e);
      }
      return low;
    };
    walk(root, -1);
    return found;
  }

  /** An area with two ways in, which the loop needs both of: a square or an
   * edge without which no block holds the whole loop. */
  twoWaysIn(): void {
    if (!this.cell.includes(LOOP)) return;
    const { count } = this.b;
    const all = this.block(-1);
    if (all === null) throw new Broken();
    for (let c = 0; c < count; c++)
      if (this.at(c) === OPEN && !all.has(c)) this.setCell(c, SHADED);
    for (let c = 0; c < count; c++)
      if (this.at(c) === OPEN && this.block(c) === null) {
        this.setCell(c, LOOP);
        return;
      }
    for (let c = 0; c < count; c++)
      for (const d of [1, 2])
        if (this.undecided(c, d) && this.block(-1, { c, d }) === null) {
          this.setEdge(c, d, true);
          return;
        }
  }

  /** Runs the rules until none adds a mark, each only where those before it
   * are done. */
  settle(areas: boolean): void {
    const rules = [
      () => {
        for (let c = 0; c < this.b.count; c++) this.square(c);
      },
      () =>
        this.clues.forEach((clue, c) => {
          if (clue) this.count(clue, this.b.ray(c, clue.d));
        }),
      () => this.closing(),
      ...(areas ? [() => this.twoWaysIn()] : []),
    ];
    for (let i = 0; i < rules.length; ) {
      const before = this.marks;
      rules[i]?.();
      i = this.marks > before ? 0 : i + 1;
    }
  }

  /** Whether a mark breaks the first three rules within `most` marks. */
  private breaks(most: number, mark: (p: Position) => void): boolean {
    const p = new Position(this.b, this.clues, this, most);
    try {
      mark(p);
      p.settle(false);
      return false;
    } catch (e) {
      if (e instanceof TooFar) return false;
      if (e instanceof Broken) return true;
      throw e;
    }
  }

  /** One mark whose opposite breaks within `most` marks: whether there was
   * one. */
  whatIf(most: number): boolean {
    for (let c = 0; c < this.b.count; c++) {
      if (this.at(c) !== OPEN) continue;
      for (const v of [SHADED, LOOP])
        if (this.breaks(most, (p) => p.setCell(c, v))) {
          this.setCell(c, SHADED + LOOP - v);
          return true;
        }
    }
    for (let c = 0; c < this.b.count; c++)
      for (const d of [1, 2]) {
        if (!this.undecided(c, d)) continue;
        for (const on of [true, false])
          if (this.breaks(most, (p) => p.setEdge(c, d, on))) {
            this.setEdge(c, d, !on);
            return true;
          }
      }
    return false;
  }

  /** How many squares and edges are not decided. */
  left(): number {
    let left = 0;
    for (let c = 0; c < this.b.count; c++) {
      if (this.at(c) === OPEN) left++;
      for (const d of [1, 2]) if (this.undecided(c, d)) left++;
    }
    return left;
  }
}

/** The marks a what-if may make: shading one square makes about eight. */
const SHORT = 12;

/** 0: a square's ways, the counts, and no loop closed early. 1: and an area
 * with two ways in. 2: and a what-if of a dozen marks. */
export type Tier = 0 | 1 | 2;

/** What `tier`'s deductions leave undecided, and how many what-ifs they
 * took. With `loop`, every square is known from the start. */
export function solve(
  b: Board,
  clues: Clues,
  tier: Tier,
  loop?: Uint8Array,
): { left: number; tries: number; line: Uint8Array } {
  const p = new Position(b, clues);
  loop?.forEach((mask, c) => {
    p.cell[c] = mask ? LOOP : CLUE;
  });
  let tries = 0;
  p.settle(tier > 0);
  while (tier === 2 && p.whatIf(SHORT)) {
    tries++;
    p.settle(true);
  }
  return { left: p.left(), tries, line: p.line };
}
