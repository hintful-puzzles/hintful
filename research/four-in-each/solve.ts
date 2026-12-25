/**
 * A solver that reads the marked squares alone, in rungs, and never keeps which
 * places of a piece it has ruled out: a player has no mark for that.
 */

export const SHADED = 1;
export const CLEAR = 2;
/** What a run of the solver may use, each rung with those before it. */
export const RUNGS = ["places", "joined", "ahead", "beside", "all"] as const;
export type Tier = 0 | 1 | 2 | 3 | 4;

export interface Place {
  id: number;
  cells: number[];
  /** Which of I, L, S and T it is, turned and mirrored alike. */
  shape: number;
  /** The squares beside it along a side. */
  rim: number[];
}

const SHAPES: [number, number][][] = [
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ],
];

export class Board {
  readonly count: number;
  readonly near: number[][] = [];
  /** The 2x2 squares each square is in. */
  readonly blocks: number[][][] = [];
  readonly places: Place[] = [];
  readonly placesAt: Place[][] = [];
  constructor(readonly n: number) {
    this.count = n * n;
    const at = (x: number, y: number) =>
      x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    for (let c = 0; c < this.count; c++) {
      const [x, y] = [c % n, Math.floor(c / n)];
      this.near.push(
        [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)].filter((d) => d >= 0),
      );
      this.blocks.push([]);
      this.placesAt.push([]);
    }
    for (let y = 0; y + 1 < n; y++)
      for (let x = 0; x + 1 < n; x++) {
        const block = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)];
        for (const c of block) this.blocks[c]?.push(block);
      }
    const seen = new Set<string>();
    SHAPES.forEach((base, shape) => {
      let lie = base;
      for (let turn = 0; turn < 8; turn++) {
        lie = lie.map(([x, y]) => (turn === 4 ? [-x, y] : [-y, x]));
        for (let c = 0; c < this.count; c++) {
          const [cx, cy] = [c % n, Math.floor(c / n)];
          const cells = lie.map(([x, y]) => at(cx + x, cy + y)).sort((a, z) => a - z);
          if ((cells[0] ?? -1) < 0 || seen.has(cells.join())) continue;
          seen.add(cells.join());
          const rim = [...new Set(cells.flatMap((d) => this.near[d] ?? []))];
          const place = {
            id: this.places.length,
            cells,
            shape,
            rim: rim.filter((d) => !cells.includes(d)),
          };
          this.places.push(place);
          for (const d of cells) this.placesAt[d]?.push(place);
        }
      }
    });
  }
}

/** The regions of a board, each square's by number. */
export interface Regions {
  of: Int8Array;
  count: number;
}

/** Every place of a piece in each region, the marks unread. */
export function placesIn(b: Board, regions: Regions): Place[][] {
  const out: Place[][] = Array.from({ length: regions.count }, () => []);
  for (const p of b.places) {
    const r = regions.of[p.cells[0] ?? 0] ?? 0;
    if (p.cells.every((c) => regions.of[c] === r)) out[r]?.push(p);
  }
  return out;
}

export interface Solved {
  value: Uint8Array;
  left: number;
  /** The places left in all the regions, a finer count of how far it got. */
  room: number;
  /** How many steps each rung took. */
  used: number[];
  /** For each step of the last two rungs, how many places it had to rule out. */
  dropped: number[];
  /** How many places each step of the first rung looked at. */
  forShaded: number[];
  forClear: number[];
  wrong: boolean;
}

class Solving {
  readonly value: Uint8Array;
  readonly used = [0, 0, 0, 0, 0];
  readonly dropped: number[] = [];
  readonly forShaded: number[] = [];
  readonly forClear: number[] = [];
  readonly cellsOf: number[][];
  readonly besideOf: number[][];
  readonly open: Place[][] = [];
  readonly finished: (Place | null)[];
  readonly stale: Uint8Array;

  readonly inPlace: Uint8Array;

  constructor(
    readonly b: Board,
    readonly regions: Regions,
    readonly mostDropped: number,
    readonly all: Place[][],
    readonly quick: boolean,
  ) {
    this.value = new Uint8Array(b.count);
    this.inPlace = new Uint8Array(b.count);
    this.part = new Int16Array(b.count);
    this.stale = new Uint8Array(regions.count).fill(1);
    this.finished = all.map(() => null);
    this.cellsOf = Array.from({ length: regions.count }, () => []);
    for (let c = 0; c < b.count; c++) this.cellsOf[regions.of[c] ?? 0]?.push(c);
    this.besideOf = this.cellsOf.map((cells, r) =>
      [
        ...new Set(
          cells.flatMap((c) => (b.near[c] ?? []).map((d) => regions.of[d] ?? 0)),
        ),
      ].filter((g) => g !== r),
    );
  }

  /** Whether pieces laid at these squares would shade a whole 2x2. */
  readonly closes = (cells: number[]): boolean => {
    for (const c of cells) this.inPlace[c] = 1;
    const shut = (d: number) => this.inPlace[d] === 1 || this.value[d] === SHADED;
    const closed = cells.some((c) =>
      (this.b.blocks[c] ?? []).some((k) => k.every(shut)),
    );
    for (const c of cells) this.inPlace[c] = 0;
    return closed;
  };

  /** Whether p, laid, breaks no rule the marks alone can show. */
  readonly lies = (p: Place, r: number, need: number): boolean => {
    let has = 0;
    for (const c of p.cells) {
      if (this.value[c] === CLEAR) return false;
      if (this.value[c] === SHADED) has++;
    }
    if (has !== need) return false;
    if (this.closes(p.cells)) return false;
    let out = this.regions.count === 1;
    for (const c of p.rim) {
      const g = this.regions.of[c] ?? 0;
      if (g === r) continue;
      if (this.value[c] !== CLEAR) out = true;
      const f = this.finished[g];
      if (f && f.shape === p.shape && f.cells.includes(c)) return false;
    }
    return out;
  };
  /** How many squares of region r are shaded. */
  readonly has = (r: number): number =>
    (this.cellsOf[r] ?? []).filter((c) => this.value[c] === SHADED).length;

  /** Reads again the regions a mark since the last reading could bear on. */
  readonly read = (): boolean => {
    this.all.forEach((ps, r) => {
      if (!this.stale[r] || this.finished[r] || this.has(r) !== 4) return;
      const whole = (p: Place) => p.cells.every((c) => this.value[c] === SHADED);
      this.finished[r] = ps.find(whole) ?? null;
      for (const g of this.besideOf[r] ?? []) this.stale[g] = 1;
    });
    for (let r = 0; r < this.regions.count; r++) {
      if (!this.stale[r]) continue;
      this.stale[r] = 0;
      const need = this.has(r);
      const was = this.open[r] ?? this.all[r] ?? [];
      this.open[r] = was.filter((p) => this.lies(p, r, need));
      if (!this.open[r]?.length) return false;
    }
    return true;
  };

  /** Whether p and q, in two regions, can both be laid. */
  readonly agree = (p: Place, q: Place): boolean => {
    if (p.shape === q.shape && p.rim.some((c) => q.cells.includes(c))) return false;
    return !this.closes([...p.cells, ...q.cells]);
  };

  readonly part: Int16Array;
  /** The parts the squares not clear fall into, `out` taken as clear too, that
   * hold a place for every region. */
  readonly whole = (out: (c: number) => boolean): number[] => {
    this.part.fill(-1);
    let parts = 0;
    for (let s = 0; s < this.b.count; s++) {
      if (this.part[s] !== -1 || this.value[s] === CLEAR || out(s)) continue;
      const queue = [s];
      this.part[s] = parts;
      for (const c of queue)
        for (const d of this.b.near[c] ?? [])
          if (this.part[d] === -1 && this.value[d] !== CLEAR && !out(d)) {
            this.part[d] = parts;
            queue.push(d);
          }
      parts++;
    }
    const good: number[] = [];
    for (let k = 0; k < parts; k++)
      if (
        this.open.every((ps) =>
          ps.some((p) => p.cells.every((c) => this.part[c] === k)),
        )
      )
        good.push(k);
    return good;
  };

  readonly set = (c: number, v: number, rung: number): boolean => {
    if (this.value[c]) return false;
    this.value[c] = v;
    this.stale[this.regions.of[c] ?? 0] = 1;
    for (const block of this.b.blocks[c] ?? [])
      for (const d of block) this.stale[this.regions.of[d] ?? 0] = 1;
    this.used[rung] = (this.used[rung] ?? 0) + 1;
    return true;
  };

  /** All that the places left say, in no order, for a dealer in a hurry. */
  readonly everything = (): boolean => {
    let any = false;
    this.open.forEach((ps, r) => {
      for (const c of this.cellsOf[r] ?? []) {
        if (this.value[c]) continue;
        let n = 0;
        for (const p of ps) if (p.cells.includes(c)) n++;
        if (n === 0) any = this.set(c, CLEAR, 0) || any;
        else if (n === ps.length) any = this.set(c, SHADED, 0) || any;
      }
    });
    return any;
  };
  /** What the places left of one region say of its squares, the step that has
   * the fewest places to look at taken first: those of the region for a shaded
   * square, and those through a clear one that only a rule forbids. */
  readonly places = (): boolean => {
    if (this.quick) return this.everything();
    let best: { cells: number[]; v: number; n: number } | null = null;
    this.open.forEach((ps, r) => {
      const sure: number[] = [];
      const cells = this.cellsOf[r] ?? [];
      const need = cells.filter((c) => this.value[c] === SHADED).length;
      const room = (this.all[r] ?? []).filter(
        (p) =>
          p.cells.every((c) => this.value[c] !== CLEAR) &&
          p.cells.filter((c) => this.value[c] === SHADED).length === need,
      );
      for (const c of cells) {
        if (this.value[c]) continue;
        const n = ps.filter((p) => p.cells.includes(c)).length;
        if (n === ps.length) sure.push(c);
        if (n > 0) continue;
        const looked = room.filter((p) => p.cells.includes(c)).length;
        if (!best || looked < best.n) best = { cells: [c], v: CLEAR, n: looked };
      }
      if (sure.length && (!best || ps.length < best.n))
        best = { cells: sure, v: SHADED, n: ps.length };
    });
    const found = best as { cells: number[]; v: number; n: number } | null;
    if (!found) return false;
    (found.v === SHADED ? this.forShaded : this.forClear).push(found.n);
    for (const c of found.cells) this.set(c, found.v, 0);
    return true;
  };
  /** A square without which the shaded squares could not all join. */
  readonly joined = (): boolean => {
    const good = this.whole(() => false);
    if (good.length === 1) {
      let any = false;
      for (let c = 0; c < this.b.count; c++)
        if (!this.value[c] && this.part[c] !== good[0])
          any = this.set(c, CLEAR, 1) || any;
      if (any) return true;
    }
    for (let x = 0; x < this.b.count; x++)
      if (!this.value[x] && this.whole((c) => c === x).length === 0)
        return this.set(x, SHADED, 1);
    return false;
  };
  /** A square that, shaded, would leave a region beside it no place. */
  readonly ahead = (): boolean => {
    for (let x = 0; x < this.b.count; x++) {
      if (this.value[x]) continue;
      const r = this.regions.of[x] ?? 0;
      this.value[x] = SHADED;
      const bad = (this.besideOf[r] ?? []).some((g) => {
        const need = (this.cellsOf[g] ?? []).filter(
          (c) => this.value[c] === SHADED,
        ).length;
        return !(this.open[g] ?? []).some((q) => this.lies(q, g, need));
      });
      this.value[x] = 0;
      if (bad) return this.set(x, CLEAR, 2);
    }
    return false;
  };
  /** The places of region r that leave each neighbor one, and the rest joined. */
  readonly kept = (r: number): Place[] =>
    (this.open[r] ?? []).filter(
      (p) =>
        (this.besideOf[r] ?? []).every((g) =>
          (this.open[g] ?? []).some((q) => this.agree(p, q)),
        ) &&
        this.whole((c) => this.regions.of[c] === r && !p.cells.includes(c)).length > 0,
    );
  /** The step that rules out the fewest of region r's places. */
  readonly leastOf = (r: number): { c: number; v: number; n: number } | null => {
    const ps = this.open[r] ?? [];
    const kept = this.kept(r);
    if (kept.length === ps.length || kept.length === 0) return null;
    const over = (list: Place[], c: number) =>
      list.filter((p) => p.cells.includes(c)).length;
    const steps = (this.cellsOf[r] ?? []).flatMap((c) => {
      if (this.value[c]) return [];
      const [n, was] = [over(kept, c), over(ps, c)];
      if (n === 0) return [{ c, v: CLEAR, n: was }];
      return n === kept.length ? [{ c, v: SHADED, n: ps.length - was }] : [];
    });
    return steps.sort((a, z) => a.n - z.n)[0] ?? null;
  };
  /** The places of a region that leave a neighbor none, or cut the shaded
   * squares apart, ruled out: what the rest say of its squares. */
  readonly beside = (most: number, rung: number): boolean => {
    const steps = this.open.flatMap((_, r) => this.leastOf(r) ?? []);
    const best = steps.sort((a, z) => a.n - z.n)[0];
    if (!best || best.n > most) return false;
    this.dropped.push(best.n);
    return this.set(best.c, best.v, rung);
  };
}

export function solve(
  b: Board,
  regions: Regions,
  tier: Tier,
  mostDropped: number,
  all = placesIn(b, regions),
  quick = false,
): Solved {
  const s = new Solving(b, regions, mostDropped, all, quick);
  const rungs = [
    s.places,
    s.joined,
    s.ahead,
    () => s.beside(mostDropped, 3),
    () => s.beside(Number.POSITIVE_INFINITY, 4),
  ].slice(0, tier + 1);
  let sound = s.read();
  while (sound && rungs.some((rung) => rung())) sound = s.read();
  return {
    value: s.value,
    room: s.open.reduce((n, ps) => n + ps.length, 0),
    left: s.value.filter((v) => v === 0).length,
    used: s.used,
    dropped: s.dropped,
    forShaded: s.forShaded,
    forClear: s.forClear,
    wrong: !sound,
  };
}
