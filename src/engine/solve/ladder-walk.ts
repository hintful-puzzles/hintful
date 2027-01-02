/**
 * A hint's walk over a compiled ladder, one firing a call: which firing it
 * takes, the graph of the facts it made, and the walk as a check replays it
 * (`docs/hints.md` § "Recording the deduction").
 */

import type { CellMarks } from "./cell-marks.ts";
import type { DeductionTechnique } from "./deduction-fixpoint.ts";
import { singleFirings } from "./deduction-fixpoint.ts";
import {
  MARK,
  PLACE,
  RELATE,
  type Reads,
  STRIKE,
  STRIKE_EDGE,
} from "./describe-runtime.ts";
import { FactGraph, readsOf } from "./fact-graph.ts";
import {
  admits,
  type Caps,
  compiledTechniques,
  type Firing,
  type LadderEntry,
} from "./ladder-runtime.ts";
import { stepBudget } from "./step-budget.ts";

/** A firing a walk took, with the ladder entry that made it. */
export interface Taken<S extends CellMarks = CellMarks> extends Firing {
  entry: LadderEntry<S>;
}

/** A hint's walk over a ladder, one firing a call ({@link ladderWalk}). */
export interface LadderWalk<S extends CellMarks = CellMarks> {
  /** The firing taken and made, `null` once none is left, or
   * `"contradiction"` where a technique finds the marks inconsistent. */
  next(): Taken<S> | null | "contradiction";
  /** The facts the firings taken so far made, each with its firing and
   * parents, and what any of them rests on. */
  readonly graph: FactGraph;
  /** Each firing taken, in order, with the graph's facts it made. */
  readonly taken: readonly Walked<S>[];
  /**
   * The walk as a check replays it (`move-judge.ts`), on marks `fresh`
   * makes as the walk began. From then on the walk keeps what its builder
   * writes to the marks beside the firings, as the firing before's: Pearl's
   * step draws the line a pearl carries on, Map's settle colors what the
   * steps' legs colored.
   */
  trace(fresh: () => S): Traced;
}

/** A firing a walk took, and the graph's facts it made: its own, in order
 * from `from`, then those its placements made (`ladder-runtime.ts`'s `placingRung`), then
 * what its builder wrote beside it ({@link LadderWalk.trace}), up to `to`. */
export interface Walked<S extends CellMarks = CellMarks> {
  readonly firing: Taken<S>;
  readonly from: number;
  readonly to: number;
}

/**
 * What a judging walk kept of how it reached the move: the facts it made and
 * what each rests on, the firings it took, and the marks it began on, made
 * again, on which a chain's firings are replayed. The graph says what a
 * chain rests on only as far as its firings say what they read, too widely
 * where a formula reads a whole line, and too narrowly where it leaves out
 * what the player sees (Loopy's lines), so the replay is what decides: the
 * start named is a firing the chain's firings cannot reach the move without,
 * the earliest the search finds. What a builder writes to the marks beside
 * the firings (Pearl's line carried on through a pearl) is kept as the
 * firing's before it (`adopt`), and made again with it.
 */
export interface Traced {
  readonly graph: FactGraph;
  /** The firings the walk took, with the graph's facts each made. */
  readonly walked: readonly TracedFiring[];
  /** The marks the walk began on, made again. */
  fresh(): CellMarks;
  /** What the builder does to the marks before each firing, where it is no
   * firing's (the candidate plan's obvious clean). */
  between?(m: CellMarks): void;
  /** Keep what the builder wrote to the walk's marks since its last firing
   * as that firing's facts (`LadderWalk.trace`), asked before the judge
   * reads the marks. */
  adopt?(): void;
}

/**
 * A firing a judging walk took, as a replay makes it again: its facts, the
 * graph's facts it made (its own from `from`, then its placements' culls, up
 * to `to`), and its technique, by `id`, which offers what it would fire on
 * other marks. A ladder walk's `taken` are these as they are; a walk of
 * another kind says what its technique offers (`candidate-walk.ts`).
 */
export interface TracedFiring {
  readonly firing: Firing & {
    readonly entry: {
      readonly id: string;
      readonly run: {
        firings(m: CellMarks): readonly Firing[] | "contradiction";
      };
    };
  };
  readonly from: number;
  readonly to: number;
}

/** The squares facts `facts` write on marks `m`: a square's own, and an
 * edge's mark or value as its two squares. */
export function cellsOfFacts(m: CellMarks, facts: readonly number[]): number[] {
  const out: number[] = [];
  const ends = m.sp.edgeEnds;
  for (let i = 0; i < facts.length; i += 3) {
    const at = facts[i + 1];
    if (facts[i] === MARK) out.push(at);
    else if (facts[i] === STRIKE_EDGE && m.markOn === "cell") out.push(at);
    else if (facts[i] === STRIKE_EDGE && m.markOn === "angle")
      out.push(m.sp.angleCell[at]);
    else if (facts[i] === STRIKE_EDGE && m.markOn === "face")
      out.push(...m.sp.faceCells[at]);
    else if (facts[i] === RELATE) {
      const f = facts[i + 2] >> 2;
      out.push(ends[2 * at], ends[2 * at + 1], ends[2 * f], ends[2 * f + 1]);
    } else if (facts[i] === STRIKE_EDGE || m.onEdges)
      out.push(ends[2 * at], ends[2 * at + 1]);
    else out.push(at);
  }
  return out;
}

/** Records what the builder wrote to the marks since `shot` as the last
 * firing's: facts the graph has not got already (a placement's cull), which
 * say nothing of what they read. Gives the marks as they are now. */
function adoptWritten<S extends CellMarks>(
  m: S,
  graph: FactGraph,
  walked: Walked<S>[],
  shot: Shot,
): Shot {
  const last = walked.at(-1);
  if (last === undefined) return shot;
  const kept = new Set(
    graph.facts.slice(last.from).map((g) => `${g.kind},${g.about.at},${g.value}`),
  );
  const facts = writtenSince(shot, m);
  const left: number[] = [];
  for (let i = 0; i < facts.length; i += 3)
    if (!kept.has(`${facts[i]},${facts[i + 1]},${facts[i + 2]}`))
      left.push(facts[i], facts[i + 1], facts[i + 2]);
  if (left.length > 0) graph.record(left, null);
  if (graph.facts.length !== last.to)
    walked[walked.length - 1] = { ...last, to: graph.facts.length };
  return shotOf(m);
}

/** Whether marks `m` hold a firing's fact: its value placed, its candidate or
 * edge mark gone, its mark made. */
function holdsFact(m: CellMarks, kind: number, at: number, value: number): boolean {
  if (kind === PLACE) return m.grid[at] === value;
  if (kind === STRIKE) return !m.has(at, value);
  if (kind === STRIKE_EDGE) return ((m.edgeCand(at) >> value) & 1) === 0;
  if (kind === MARK) return m.markOf(at) === value;
  return m.pairOf(at, value >> 2) === (value & 3);
}

/** Whether marks `m` hold each of `facts`. */
export function holdsAllOf(m: CellMarks, facts: readonly number[]): boolean {
  for (let i = 0; i < facts.length; i += 3)
    if (!holdsFact(m, facts[i], facts[i + 1], facts[i + 2])) return false;
  return true;
}

/** A firing's facts, and the technique that offers it on other marks. */
interface Offering<S extends CellMarks> {
  readonly facts: readonly number[];
  readonly entry: {
    readonly run: { firings(m: S): readonly Firing[] | "contradiction" };
  };
}

/** Of `offered`, the firing that makes each of `facts` marks `m` do not hold,
 * the one that makes least beside them: `"held"` where they hold them all, and
 * `null` where none does. */
function makingOf<F extends { readonly facts: readonly number[] }>(
  m: CellMarks,
  facts: readonly number[],
  offered: () => readonly F[],
): F | "held" | null {
  const want: string[] = [];
  for (let i = 0; i < facts.length; i += 3)
    if (!holdsFact(m, facts[i], facts[i + 1], facts[i + 2]))
      want.push(`${facts[i]},${facts[i + 1]},${facts[i + 2]}`);
  if (want.length === 0) return "held";
  let best: F | null = null;
  for (const f of offered()) {
    if (best !== null && f.facts.length >= best.facts.length) continue;
    const makes = new Set<string>();
    for (let i = 0; i < f.facts.length; i += 3)
      makes.add(`${f.facts[i]},${f.facts[i + 1]},${f.facts[i + 2]}`);
    if (want.every((w) => makes.has(w))) best = f;
  }
  return best;
}

/** The firing a walked one's technique offers on marks `m` that makes its
 * facts ({@link makingOf}). */
export const firingMaking = <S extends CellMarks>(
  m: S,
  { facts, entry }: Offering<S>,
): Firing | "held" | null =>
  makingOf(m, facts, () => {
    const offered = entry.run.firings(m);
    return offered === "contradiction" ? [] : offered;
  });

/** The firings of an earlier walk from the same board, in the order another is
 * to make them, each as the marks then offer it. */
export type Along<F> = readonly F[];

/** What a walk may take: anything, or the next firing it goes `along`, a
 * firing's facts read by `factsOf`. */
export class Choice<F> {
  /** What is still to make, `null` for a walk that goes its own way. */
  private readonly left: F[] | null;
  /** The one firing that may be taken now. */
  private now: F | null = null;

  constructor(
    along: Along<F> | null,
    private readonly factsOf: (f: F) => readonly number[],
  ) {
    this.left = along === null ? null : [...along];
  }

  /** Whether the walk makes the firings of an earlier one. */
  get along(): boolean {
    return this.left !== null;
  }

  /** Whether anything a technique offers may be taken, `own` saying which
   * firings are its: one that has none is not worth asking. */
  asks(own: (f: F) => boolean): boolean {
    return this.left === null || (this.now !== null && own(this.now));
  }

  /** Of what the technique that `own` says a firing is of offers on marks `m`,
   * what may be taken. */
  of<O extends { readonly facts: readonly number[] }>(
    m: CellMarks,
    own: (f: F) => boolean,
    offered: readonly O[],
  ): readonly O[] {
    if (this.left === null) return offered;
    if (this.now === null || !own(this.now)) return [];
    const made = makingOf(m, this.factsOf(this.now), () => offered);
    return made === null || made === "held" ? [] : [made];
  }

  /** Whether all there is to make has been made. */
  made(): boolean {
    return this.left?.length === 0;
  }

  /** Take one firing with `take`, which answers whether it took any, on the
   * marks `m` reads. One the marks do not offer yet waits, as where another
   * has taken a part of what it says, and is asked for again after the next. */
  take(m: () => CellMarks, take: () => boolean): boolean {
    const { left } = this;
    if (left === null) return take();
    const marks = m();
    for (let i = 0; i < left.length; ) {
      if (holdsAllOf(marks, this.factsOf(left[i]))) {
        left.splice(i, 1);
        continue;
      }
      this.now = left[i];
      if (take()) return true;
      i++;
    }
    return false;
  }
}

/** What a game says of its walk ({@link ladderWalk}). */
interface WalkRoles<S extends CellMarks> {
  readonly writes?: (firing: Taken<S>) => readonly number[];
  /**
   * What a firing rests on where the game knows a narrower answer than the
   * formula's reads: a firing that reads a whole set of marks (every edge a
   * path may cross) but cites one path through it (Slant's `same`). Asked
   * on the marks as they stand before the firing's facts are made;
   * `null` keeps what the formula read. One `Reads` for each fact of the
   * firing, in order, where the facts rest on different things.
   */
  readonly citing?: (firing: Taken<S>) => Reads | null | readonly (Reads | null)[];
  /**
   * The firings to take before any other, on whichever rung and at
   * whichever tier they are offered, ranked (0 for none, the highest
   * first): a check walks to the facts of the move it judges, and takes
   * the firing that makes the most of them the moment one is on offer.
   */
  readonly aim?: (firing: Taken<S>) => number;
  /**
   * The firings to make, in the order a plan gives them (`hint/serving.ts`).
   */
  readonly along?: Along<Taken<S>>;
}

/** Ladder entry `entry` as the walk's driver asks it on marks `m`: each firing
 * `choice` allows, with what it reads and writes, made by `take`. */
function asTechnique<S extends CellMarks>(
  m: S,
  entry: LadderEntry<S>,
  choice: Choice<Taken<S>>,
  {
    reads,
    roles,
    take,
  }: {
    readonly reads: (firing: Taken<S>) => readonly number[];
    readonly roles: WalkRoles<S>;
    readonly take: (f: Taken<S>) => void;
  },
): DeductionTechnique {
  const { firings } = entry.run;
  const candidate = (f: Taken<S>) => {
    // The frontier asks once a step of its depth, and the marks stand still
    // until it takes one.
    let read: readonly number[] | null = null;
    return {
      aimed: roles.aim?.(f) ?? 0,
      reads: () => {
        read ??= reads(f);
        return read;
      },
      writes: () => roles.writes?.(f) ?? cellsOfFacts(m, f.facts),
      take: () => take(f),
    };
  };
  return {
    id: entry.id,
    tier: entry.tier,
    prerequisite: entry.asked === "first",
    fallback: entry.asked === "last",
    run: () => entry.run(m),
    available: () => {
      const own = (f: Taken<S>): boolean => f.entry.id === entry.id;
      if (!choice.asks(own)) return [];
      const got = firings(m);
      if (got === "contradiction") return got;
      return choice.of(m, own, got).map((firing) => candidate({ ...firing, entry }));
    },
  };
}

/**
 * A hint's walk over a compiled ladder at `caps`, one firing a call: of every
 * firing the ladder could make, the one that continues from what the walk's
 * latest firings wrote (`hint-frontier.ts`, the owner's rule), the ladder's
 * order breaking ties, and never one of a higher tier than the first firing
 * the ladder's order would take, so a hint never teaches harder reasoning
 * than the board needs where it stands. `reads` says which cells a firing's
 * premise reads. Each firing is made on `m` as a group of its own, recorded
 * where `m` has a recorder. The walk is `singleFirings`' continuing driver
 * over the compiled firings, so it is the one every ladder hint is. `roles`
 * names the techniques it takes as `DeductionTechnique`'s `prerequisite`
 * and `fallback` (Tracks: a square's own sides come first; Galaxies: a mirrored
 * line only where nothing else follows). What the walk keys continuity on is
 * the game's: a cell by default, each fact's, or whatever `writes` names,
 * in the elements `reads` names too (Path's numbers, whose line a player
 * follows).
 */
export function ladderWalk<S extends CellMarks>(
  m: S,
  entries: readonly LadderEntry<S>[],
  caps: Caps,
  reads: (firing: Taken<S>) => readonly number[],
  roles: WalkRoles<S> = {},
): LadderWalk<S> {
  let taken: Taken<S> | null = null;
  const choice = new Choice(roles.along ?? null, (f) => f.facts);
  // A graph the caller set keeps what it recorded before the walk: the
  // strikes a given diagonal made as the marks were seeded.
  const graph = m.graph ?? new FactGraph();
  m.graph = graph;
  const walked: Walked<S>[] = [];
  // The marks as the last firing left them, kept once a check traces the
  // walk.
  let shot: Shot | null = null;
  const adopt = (): void => {
    if (shot !== null) shot = adoptWritten(m, graph, walked, shot);
  };
  /** Make `f` on the marks, and record it. */
  const take = (f: Taken<S>): void => {
    // What the builder wrote since the last firing is that one's.
    adopt();
    const from = graph.facts.length;
    if (shot !== null) shot = shotOf(m);
    graph.record(f.facts, roles.citing?.(f) ?? readsOf(f));
    m.group++;
    m.applyFacts(f.facts, (i) => f.reasons[i / 3]);
    walked.push({ firing: f, from, to: graph.facts.length });
    // And what the firing's strikes set off beside its facts
    // (`CellMarks.striking`), which records none, is this one's.
    adopt();
    taken = f;
  };
  const techniques = entries
    .filter((e) => admits(e, caps))
    .map((entry) => asTechnique(m, entry, choice, { reads, roles, take }));
  const driver = singleFirings({
    techniques: compiledTechniques(techniques),
    budget: m.budget ?? stepBudget("ladder walk"),
    continuing: true,
    aimed: roles.aim !== undefined,
  });
  const fire = (): boolean => driver.next() !== null;
  return {
    graph,
    taken: walked,
    next() {
      taken = null;
      choice.take(() => m, fire);
      return driver.impossible() ? "contradiction" : taken;
    },
    trace(fresh) {
      shot = shotOf(m);
      return { graph, walked, fresh, adopt };
    },
  };
}

/** Marks as they stood, for what is written to them after. */
interface Shot {
  readonly grid: Uint8Array | Int8Array | Int16Array;
  readonly cands: Int32Array;
  readonly edgeCands: Int32Array;
  readonly marked: Int32Array;
}

export const shotOf = (m: CellMarks): Shot => ({
  grid: m.grid.slice(),
  cands: m.cands.slice(),
  edgeCands: m.edgeCands.slice(),
  marked: m.marked.slice(),
});

/** The facts marks `m` hold that they did not at `shot`: a value placed (and
 * not the strikes its cell's other values took with it), a candidate or an
 * edge's mark struck, a cell marked. */
export function writtenSince(shot: Shot, m: CellMarks): number[] {
  const out: number[] = [];
  for (let c = 0; c < m.grid.length; c++) {
    if (m.grid[c] !== 0) {
      if (shot.grid[c] === 0) out.push(PLACE, c, m.grid[c]);
      continue;
    }
    for (let gone = shot.cands[c] & ~m.cands[c]; gone !== 0; gone &= gone - 1)
      out.push(STRIKE, c, 31 - Math.clz32(gone & -gone));
  }
  for (let e = 0; e < m.edgeCands.length; e++)
    for (let gone = shot.edgeCands[e] & ~m.edgeCands[e]; gone !== 0; gone &= gone - 1)
      out.push(STRIKE_EDGE, e, 31 - Math.clz32(gone & -gone));
  for (let c = 0; c < m.marked.length; c++)
    if (shot.marked[c] === -1 && m.marked[c] !== -1) out.push(MARK, c, m.marked[c]);
  return out;
}
