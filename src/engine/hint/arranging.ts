/**
 * The order a plan gives its steps in, chosen over the whole plan: of the
 * orders in which every step follows from the ones before it, the one that
 * least often leaves the ground the latest steps worked on.
 *
 * Steps chosen one at a time, each continuing the last, strand work the plan
 * has to come back for. A beam over whole orders sees that a step is better
 * left until its neighbors are ready.
 */

/** A step to put in order. The facts are numbered as the caller likes. */
export interface Arranging {
  /** The places of the steps it follows from. */
  readonly needs: readonly number[];
  /** The facts it is there to make. Once other steps have left them all on the
   * board it has nothing left to say, and is passed over. */
  readonly facts: readonly number[];
  /** Every fact it leaves on the board, its own among them. */
  readonly leaves: readonly number[];
  /** None is put before one of a lower rank that could be given then. */
  readonly rank: number;
  /** Whether the player is shown nothing for it, so it is made as soon as it
   * can be and moves the plan nowhere. */
  readonly silent: boolean;
}

/** How many orders are carried on at once. */
const WIDTH = 24;

/** How many of the latest steps count as the ground at hand. */
const DEPTH = 3;

/** What leaving the last step's ground costs; what it costs more where a step
 * would have gone on with it, which a player sees no reason for; and what
 * leaving all the ground at hand does, a step back to recent work being better
 * than one to somewhere new. */
const LEAVES_LAST = 4;
const PASSES_OVER = 3;
const LEAVES_ALL = 1;

/** What breaking off the order given costs. A technique offers a little more or
 * less where other steps have gone first, so what a step leaves is known only
 * as far as the order is the one it was found in. */
const BREAKS_OFF = 1;

/** A set of small numbers, a bit each. */
type Bits = Uint32Array;
const has = (set: Bits, i: number): boolean => ((set[i >> 5] >>> (i & 31)) & 1) === 1;
function add(set: Bits, i: number): void {
  set[i >> 5] |= 1 << (i & 31);
}
function bitsOf(size: number, of: Iterable<number>): Bits {
  const out = new Uint32Array((size + 31) >> 5);
  for (const i of of) add(out, i);
  return out;
}
function within(some: Bits, all: Bits): boolean {
  for (let k = 0; k < some.length; k++) if ((some[k] & ~all[k]) !== 0) return false;
  return true;
}

/** An order as far as it has been made. */
interface Partial {
  /** The step put last, and the order before it. */
  readonly last: { readonly at: number; readonly before: Partial } | null;
  /** The steps put or passed over, and the facts on the board. */
  readonly done: Bits;
  readonly made: Bits;
  /** The steps that read what each of the latest ones shown wrote, the last
   * one's first. */
  readonly beside: readonly Bits[];
  readonly cost: number;
}

/** The steps, as the search asks after them. */
class Steps {
  private readonly n: number;
  private readonly needs: readonly Bits[];
  /** The steps with a fact each step leaves, which it may finish off. */
  private readonly finishes: readonly (readonly number[])[];
  private readonly readers: readonly Bits[];

  constructor(
    private readonly steps: readonly Arranging[],
    readers: readonly (readonly number[])[],
  ) {
    const n = steps.length;
    this.n = n;
    this.needs = steps.map((s) => bitsOf(n, s.needs));
    this.readers = readers.map((of) => bitsOf(n, of));
    const makes: number[][] = readers.map(() => []);
    for (const [i, { facts }] of steps.entries())
      for (const f of facts) makes[f].push(i);
    this.finishes = steps.map(({ leaves }) => [
      ...new Set(leaves.flatMap((f) => makes[f])),
    ]);
  }

  begin(): Partial {
    const made = bitsOf(this.readers.length, []);
    return { last: null, done: bitsOf(this.n, []), made, beside: [], cost: 0 };
  }

  /** The steps that may be put next: those that follow from what is done, of
   * the lowest rank there is, one the player is not shown before any. */
  next(done: Bits): number[] {
    let out: number[] = [];
    let lowest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.n; i++) {
      const { rank, silent } = this.steps[i];
      if (has(done, i) || rank > lowest || !within(this.needs[i], done)) continue;
      if (silent) return [i];
      if (rank < lowest) {
        lowest = rank;
        out = [];
      }
      out.push(i);
    }
    return out;
  }

  /** What an order costs with step `i` put next, of those that might be. */
  cost(p: Partial, i: number, of: readonly number[]): number {
    const { beside } = p;
    const [last] = beside;
    if (this.steps[i].silent) return p.cost;
    const from = p.last?.at ?? -1;
    const cost = p.cost + (i === (of.find((j) => j > from) ?? of[0]) ? 0 : BREAKS_OFF);
    if (last === undefined || has(last, i)) return cost;
    return (
      cost +
      LEAVES_LAST +
      (of.some((j) => has(last, j)) ? PASSES_OVER : 0) +
      (beside.some((by) => has(by, i)) ? 0 : LEAVES_ALL)
    );
  }

  /** The order `p` with step `i` put next. */
  put(p: Partial, i: number, cost: number): Partial {
    const { leaves, silent } = this.steps[i];
    const done = p.done.slice();
    const made = p.made.slice();
    const by = bitsOf(this.n, []);
    for (const f of leaves) {
      if (has(made, f)) continue;
      add(made, f);
      for (let k = 0; k < by.length; k++) by[k] |= this.readers[f][k];
    }
    add(done, i);
    for (const j of this.finishes[i])
      if (!has(done, j) && this.steps[j].facts.every((f) => has(made, f))) add(done, j);
    const beside = silent ? p.beside : [by, ...p.beside].slice(0, DEPTH);
    return { last: { at: i, before: p }, done, made, beside, cost };
  }
}

/** The order the steps came in, which is kept where none found is better. */
function asGiven(of: Steps, count: number): Partial {
  let given = of.begin();
  for (let i = 0; i < count; i++)
    if (!has(given.done, i))
      given = of.put(given, i, of.cost(given, i, of.next(given.done)));
  return given;
}

/**
 * The places of `steps` in the order a plan gives them, each fact's `readers`
 * the steps that read it. `steps` come in an order they can be made in, which is
 * kept on a tie, so the same steps are always put in the same order.
 */
export function arranged(
  steps: readonly Arranging[],
  readers: readonly (readonly number[])[],
): number[] {
  const of = new Steps(steps, readers);
  let beam: Partial[] = [of.begin()];
  // Orders end apart, as one passes over more steps than another.
  let best: Partial | null = null;
  while (beam.length > 0) {
    const next: { p: Partial; i: number; cost: number }[] = [];
    for (const p of beam) {
      const now = of.next(p.done);
      for (const i of now) next.push({ p, i, cost: of.cost(p, i, now) });
      if (now.length === 0 && (best === null || p.cost < best.cost)) best = p;
    }
    next.sort((a, b) => a.cost - b.cost);
    // Two orders of the same steps that stand on the same ground go on alike.
    const seen = new Set<string>();
    beam = [];
    for (const { p: before, i, cost } of next) {
      const p = of.put(before, i, cost);
      const at = `${p.done.join()};${p.beside.map((by) => by.join()).join(";")}`;
      if (seen.has(at)) continue;
      seen.add(at);
      beam.push(p);
      if (beam.length === WIDTH) break;
    }
  }
  const given = asGiven(of, steps.length);
  if (best === null || given.cost <= best.cost) best = given;
  const order: number[] = [];
  for (let p: Partial | null = best; p !== null && p.last !== null; p = p.last.before)
    order.push(p.last.at);
  return order.reverse();
}
