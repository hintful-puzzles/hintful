/**
 * What a hint's plan is made of, and in what order: of the firings a walk
 * finds, those that build some of the answer and the notes one of them cannot
 * be made without, ordered together. A note no answer-building firing needs is
 * true, forced and of no use to the player, so no plan shows it.
 *
 * What a firing needs is found by making it again, never read off what it
 * says it read: a technique's marks name what its sentence points at, which
 * leaves out what the player sees at a glance (the empty squares a Bricks clue
 * counts past), so a premise inferred from them misses notes it rests on.
 *
 * A builder walks the ladder once for what there is to say, and hands the walk
 * here; it then walks once more along the order it gets back, so each step is
 * worded from the board the player has when it is shown. Nothing a description
 * states turns this off.
 */

import { need } from "../contract/need.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { type Facts, PLACE, STRIKE } from "../solve/describe-runtime.ts";
import type { Firing } from "../solve/ladder-runtime.ts";
import {
  type Along,
  firingMaking,
  holdsAllOf,
  shotOf,
  writtenSince,
} from "../solve/ladder-walk.ts";
import { type Arranging, arranged } from "./arranging.ts";

/** A firing a walk took, as its technique offers it again on other marks: a
 * ladder's (`Taken`), or a walk of another kind's (`TracedFiring`). */
export interface Replayable {
  readonly facts: Facts;
  readonly reasons: readonly object[];
  readonly entry: {
    readonly id: string;
    readonly run: {
      firings(m: CellMarks): readonly Firing[] | "contradiction";
    };
  };
}

/** A firing of the walk, in the order taken. */
export interface WalkedFiring<F extends Replayable> {
  readonly firing: F;
  /** What it is to the player: some of the answer, a note beside it, or
   * nothing the hint shows. */
  readonly is: "builds" | "note" | "unshown";
  /** Whether the marks it leaves hold what its steps show, where that is more
   * than its own facts (a square locked once every side of it is known). */
  leaves?(m: CellMarks): boolean;
}

/** The marks a walk began on, for its firings to be made again on. */
export interface Replaying<F extends Replayable> {
  /** The marks, made again. */
  fresh(): CellMarks;
  /** What the builder does to the marks before each firing, where it is no
   * firing's (the candidate plan's obvious clean). */
  between?(m: CellMarks): void;
  /** The technique of `firing` as the ladder of marks `m`, from {@link fresh},
   * has it, where a technique reads more than the marks: the numbers a board
   * opened a square at a time has shown, which the walk's own has gone on
   * past. The firing's own where absent, and the marks are then made once
   * and forked. */
  entryOn?(m: CellMarks, firing: F): Replayable["entry"];
  /** Whether `of` reads a fact (`kind`, `at`, `value`), as the player follows a
   * plan from step to step. It says what to try first and what a plan stays
   * beside, and never what a firing needs. */
  reads(of: F): (kind: number, at: number, value: number) => boolean;
  /** What the player saw change on the board as the walk made `f`, as the facts
   * about it, where the notes are on the board only once written. Every fact
   * counts where absent. */
  shows?(f: F): Facts;
  /** How hard a firing is: none is given before an easier one that could be
   * given then. */
  rank(firing: F): number;
}

/** A walk's firings as they are made again: what the builder says of them, and
 * what is kept between trials. */
interface Trial<F extends Replayable> extends Replaying<F> {
  /** The marks a trial begins on, its own to write. */
  begin(): CellMarks;
  /** Each firing as its technique last offered it behind no more than it needs:
   * often more than the walk had left it to make, and true wherever that much
   * is known. */
  readonly offered: Map<F, Pick<Firing, "facts" | "reasons">>;
}

function trialsOf<F extends Replayable>(on: Replaying<F>): Trial<F> {
  const offered: Trial<F>["offered"] = new Map();
  if (on.entryOn !== undefined) return { ...on, offered, begin: on.fresh };
  const began = on.fresh();
  return {
    ...on,
    offered,
    begin: () => {
      const m = began.fork();
      m.placing = began.placing;
      m.striking = began.striking;
      return m;
    },
  };
}

/** Marks `on` with the facts of `made` on them, whatever offered each. */
function marksWith<F extends Replayable>(
  on: Trial<F>,
  made: readonly WalkedFiring<F>[],
): CellMarks {
  const m = on.begin();
  for (const { firing } of made) make(m, on.offered.get(firing) ?? firing);
  return m;
}

function make(m: CellMarks, { facts, reasons }: Pick<Firing, "facts" | "reasons">) {
  m.group++;
  m.applyFacts(facts, (i) => reasons[i / 3]);
}

/** Whether marks `m` offer `walked` again, or hold what it makes. */
function offers<F extends Replayable>(
  on: Trial<F>,
  m: CellMarks,
  walked: WalkedFiring<F>,
): boolean {
  on.between?.(m);
  const { facts } = walked.firing;
  const entry = on.entryOn?.(m, walked.firing) ?? walked.firing.entry;
  const made = firingMaking(m, { facts, entry });
  if (made === null) return false;
  if (walked.leaves !== undefined) {
    if (made !== "held") make(m, made);
    if (!walked.leaves(m)) return false;
  }
  if (made !== "held") on.offered.set(walked.firing, made);
  return true;
}

/** What each firing of a walk follows from, as far as that is proved. */
interface Proved<F extends Replayable> {
  /** The firings, in the order walked. */
  readonly found: readonly WalkedFiring<F>[];
  /** For each that serves, by its place, which of those before it it needs,
   * and what those need. */
  readonly needs: ReadonlyMap<number, Uint8Array>;
  /** Whether the walk goes on to an answer-building firing that what came
   * before does not offer, as where a line the builder carried on beside the
   * walk's firings made it: nothing says what such a one needs. */
  readonly cut: boolean;
}

/** The places of the firings of a walk, by what each needs. */
class Needs<F extends Replayable> {
  private readonly found = new Map<number, Uint8Array | null>();
  /** The notes an answer-building firing needs. */
  private readonly kept: Uint8Array;

  constructor(
    private readonly walk: readonly WalkedFiring<F>[],
    private readonly left: readonly Facts[],
    private readonly on: Trial<F>,
    private readonly every: boolean,
  ) {
    this.kept = new Uint8Array(walk.length);
  }

  /**
   * What firing `i` needs of those before it, each with what it needs itself:
   * the ones its premise leads to, by what each has left on the board, or every
   * one where those are not enough. A note no answer-building firing has needed
   * yet is among them only where the firing is not offered without it, so the
   * plan shows none to spare. `null` where it is not offered behind them all.
   */
  of(i: number): Uint8Array | null {
    const known = this.found.get(i);
    if (known !== undefined) return known;
    let pool = this.nearBefore(i);
    let need = this.withTheirs(pool);
    // Offered behind `need`, as far as a trial has said.
    let proved = false;
    const leaveOut = (part: readonly number[]): void => {
      if (part.length === 0) return;
      const fewer = pool.filter((j) => !part.includes(j));
      const without = this.withTheirs(fewer);
      const same = without.every((v, j) => v === need[j]);
      if (same || this.offered(i, without)) {
        pool = fewer;
        need = without;
        proved ||= !same;
      } else if (part.length > 1) {
        // Together where that will do, and by halves where it will not.
        const half = part.length >> 1;
        leaveOut(part.slice(0, half));
        leaveOut(part.slice(half));
      }
    };
    const spare = (): number[] => pool.filter((j) => this.isSpare(j));
    const tried = spare();
    leaveOut(tried);
    if (!proved && (tried.length > 0 || this.every) && !this.offered(i, need)) {
      pool = [...Array(i).keys()].reverse();
      need = this.withTheirs(pool);
      if (!this.offered(i, need)) {
        this.found.set(i, null);
        return null;
      }
      leaveOut(spare());
    }
    this.found.set(i, need);
    return need;
  }

  /** Keep what answer-building firing `i` needs, which is `need`. */
  keep(need: Uint8Array): void {
    for (const [j, v] of need.entries()) this.kept[j] |= v;
  }

  private isSpare(j: number): boolean {
    return this.walk[j].is === "note" && this.kept[j] === 0;
  }

  /** The firings before `i` that leave something it reads, the latest first. */
  private nearBefore(i: number): number[] {
    const reads = this.on.reads(this.walk[i].firing);
    const out: number[] = [];
    for (let j = i - 1; j >= 0; j--) {
      const made = this.left[j];
      for (let k = 0; k < made.length; k += 3)
        if (reads(made[k], made[k + 1], made[k + 2])) {
          out.push(j);
          break;
        }
    }
    return out;
  }

  private withTheirs(of: readonly number[]): Uint8Array {
    const out = new Uint8Array(this.walk.length);
    for (const j of of) {
      out[j] = 1;
      // One nothing offers again rests on all before it.
      const theirs = this.of(j);
      for (let k = 0; k < j; k++) out[k] |= theirs === null ? 1 : theirs[k];
    }
    return out;
  }

  private offered(i: number, of: Uint8Array): boolean {
    const made = this.walk.filter((_, j) => of[j] === 1);
    return offers(this.on, marksWith(this.on, made), this.walk[i]);
  }
}

/** What each answer-building firing of `walk`, and each note one needs, needs
 * itself, by their places; `every` need is proved, or only which notes are. */
function proved<F extends Replayable>(
  walk: readonly WalkedFiring<F>[],
  left: readonly Facts[],
  on: Trial<F>,
  every: boolean,
): Proved<F> {
  const all = new Needs(walk, left, on, every);
  const needs = new Map<number, Uint8Array>();
  for (const [i, { is }] of walk.entries()) {
    if (is !== "builds") continue;
    const need = all.of(i);
    if (need === null) return { found: walk.slice(0, i), needs, cut: true };
    all.keep(need);
    needs.set(i, need);
    for (let j = 0; j < i; j++)
      if (need[j] === 1 && !needs.has(j))
        needs.set(j, all.of(j) ?? new Uint8Array(walk.length).fill(1, 0, j));
  }
  return { found: walk, needs: spared(walk, needs, on), cut: false };
}

/**
 * `needs` less each note the rest of the plan can do without. A firing was
 * proved behind what the walk had found by then, and one found later may settle
 * what its note was for: so each that rests on the note is asked for again
 * behind all the plan that does not, and the note goes where every one that
 * builds is offered.
 */
function spared<F extends Replayable>(
  walk: readonly WalkedFiring<F>[],
  needs: ReadonlyMap<number, Uint8Array>,
  on: Trial<F>,
): ReadonlyMap<number, Uint8Array> {
  let left = new Map([...needs].sort(([a], [b]) => a - b));
  for (const note of [...left.keys()].reverse())
    if (walk[note].is === "note" && left.has(note))
      left = withoutNote(walk, left, note, on) ?? left;
  return left;
}

/** The plan `needs` with `note` left out, and every note that then serves
 * nothing, or `null` where a firing that builds cannot be made without it. */
function withoutNote<F extends Replayable>(
  walk: readonly WalkedFiring<F>[],
  needs: ReadonlyMap<number, Uint8Array>,
  note: number,
  on: Trial<F>,
): Map<number, Uint8Array> | null {
  const out = new Map([...needs].filter(([i, n]) => i !== note && n[note] === 0));
  const offered = (i: number, of: readonly number[]): boolean =>
    offers(
      on,
      marksWith(
        on,
        of.map((j) => walk[j]),
      ),
      walk[i],
    );
  // What each was offered as holds only behind what it is then said to need.
  const were = new Map(on.offered);
  for (const [i, n] of needs) {
    if (n[note] === 0 || walk[i].is !== "builds") continue;
    const given = [...out.keys()].sort((a, b) => a - b);
    // By those of its own needs that are left, where they will do.
    const own = given.filter((j) => n[j] === 1);
    const by = [own, given].find((of) => offered(i, of));
    if (by === undefined) {
      for (const [f, was] of were) on.offered.set(f, was);
      for (const f of [...on.offered.keys()]) if (!were.has(f)) on.offered.delete(f);
      return null;
    }
    const need = new Uint8Array(walk.length);
    for (const j of by) {
      need[j] = 1;
      for (const [k, v] of out.get(j)?.entries() ?? []) need[k] |= v;
    }
    out.set(i, need);
  }
  const serving = new Set(
    [...out].flatMap(([i, n]) =>
      walk[i].is === "builds" ? [i, ...[...n.keys()].filter((j) => n[j] === 1)] : [],
    ),
  );
  return new Map([...out].filter(([i]) => serving.has(i)));
}

/** What `walked` leaves on the board the walk began on: its facts, and what
 * they set off. */
function leftBy<F extends Replayable>(
  { firing }: WalkedFiring<F>,
  on: Trial<F>,
): number[] {
  const m = on.begin();
  const shot = shotOf(m);
  make(m, firing);
  return [...firing.facts, ...writtenSince(shot, m)];
}

/** The firings `shown`, each `needing` others by their places and leaving
 * `left`, as the steps to put in order; and the steps that read each of the
 * facts they are numbered by. */
function toArrange<F extends Replayable>(
  shown: readonly WalkedFiring<F>[],
  needing: readonly (readonly number[])[],
  left: readonly Facts[],
  on: Trial<F>,
): { steps: Arranging[]; readers: number[][] } {
  const facts: number[][] = [];
  const numbers = new Map<string, number>();
  // A square's notes, by the number of each: its value leaves it none.
  const notes = new Map<number, Set<number>>();
  const numbered = (of: Facts): number[] => {
    const out: number[] = [];
    for (let k = 0; k < of.length; k += 3) {
      const key = `${of[k]},${of[k + 1]},${of[k + 2]}`;
      let f = numbers.get(key);
      if (f === undefined) {
        f = facts.push([of[k], of[k + 1], of[k + 2]]) - 1;
        numbers.set(key, f);
        if (of[k] === STRIKE)
          notes.set(of[k + 1], (notes.get(of[k + 1]) ?? new Set()).add(f));
      }
      out.push(f);
    }
    return out;
  };
  const saw =
    on.shows && new Set(shown.flatMap((w) => numbered(on.shows?.(w.firing) ?? [])));
  const own = shown.map((w) => numbered(w.firing.facts));
  const leaves = shown.map((w, i) => [
    ...numbered(left[i]),
    ...numbered(on.shows?.(w.firing) ?? []),
  ]);
  const reads = shown.map((w) => (w.is === "unshown" ? null : on.reads(w.firing)));
  const cleared = (f: number): Iterable<number> =>
    facts[f][0] === PLACE ? (notes.get(facts[f][1]) ?? []) : [];
  return {
    steps: shown.map(({ firing, is }, i) => ({
      needs: needing[i],
      facts: own[i],
      leaves: [...new Set(leaves[i].flatMap((f) => [f, ...cleared(f)]))],
      rank: on.rank(firing),
      silent: is === "unshown",
    })),
    readers: facts.map(([kind, at, value], f) =>
      saw !== undefined && !saw.has(f)
        ? []
        : [...shown.keys()].filter((i) => reads[i]?.(kind, at, value)),
    ),
  };
}

/**
 * The firings of `walk` a plan shows, in the order it shows them: each that
 * builds the answer, and the notes it cannot be made without.
 *
 * `null` where no firing builds the answer: deduction then has only notes
 * left to give, and a plan gives them all before the hint refuses.
 */
function planned<F extends Replayable>(
  walk: readonly WalkedFiring<F>[],
  on: Trial<F>,
  every: boolean,
): readonly F[] | null {
  const last = walk.findLastIndex((w) => w.is === "builds");
  if (last < 0) return null;
  const left = walk.slice(0, last + 1).map((w) => leftBy(w, on));
  const { found, needs, cut } = proved(walk.slice(0, last + 1), left, on, every);
  const at = [...needs.keys()].sort((a, b) => a - b);
  // With nothing proved to show, the walk is made as it was up to there.
  if (cut && at.length === 0)
    return walk.slice(0, found.length + 1).map((w) => w.firing);
  const shown = at.map((i) => found[i]);
  const { steps, readers } = toArrange(
    shown,
    at.map((i) =>
      [...at.keys()].filter(
        (j) => need(needs.get(i), "what a step needs")[at[j]] === 1,
      ),
    ),
    at.map((i) => left[i]),
    on,
  );
  const asked = new Set<string>();
  const follows = (i: number, from: readonly number[]): boolean => {
    const key = `${i}:${from.join()}`;
    if (asked.has(key)) return false;
    asked.add(key);
    return offers(
      on,
      marksWith(
        on,
        from.map((j) => shown[j]),
      ),
      shown[i],
    );
  };
  return ordered(steps, readers, follows).map((i) => shown[i].firing);
}

/** How many times a plan is ordered again for steps that need less than was
 * thought. */
const ROUNDS = 3;

/** The places of `proved` in the order a plan gives them, ordered again for each
 * step that `follows` from less than it was proved to need. */
function ordered(
  proved: readonly Arranging[],
  readers: readonly (readonly number[])[],
  follows: (i: number, from: readonly number[]) => boolean,
): readonly number[] {
  const steps = [...proved];
  let order = arranged(steps, readers);
  for (let round = 0; round < ROUNDS; round++) {
    let sooner = false;
    for (const { at: i, given } of passedOver(order, steps, readers)) {
      // By those of its needs given by then, or else by whatever has been.
      const own = given.filter((j) => steps[i].needs.includes(j));
      const needs = [own, given].find((from) => follows(i, from));
      if (needs === undefined) continue;
      steps[i] = { ...steps[i], needs };
      sooner = true;
    }
    if (!sooner) break;
    order = arranged(steps, readers);
  }
  return order;
}

/**
 * The steps `order` leaves the last step's ground without, though they go on
 * with it, as they still wait for something: each with the steps given by then,
 * in the order they can be made in. What a step needs is proved only as far as
 * what serves the plan asks, so one may do with these.
 */
function passedOver(
  order: readonly number[],
  steps: readonly Arranging[],
  readers: readonly (readonly number[])[],
): { at: number; given: readonly number[] }[] {
  const out: { at: number; given: readonly number[] }[] = [];
  const given = new Set<number>();
  const made = new Set<number>();
  for (const [k, i] of order.entries()) {
    given.add(i);
    const wrote = steps[i].leaves.filter((f) => !made.has(f));
    for (const f of wrote) made.add(f);
    const goesOn = new Set(wrote.flatMap((f) => readers[f]));
    if (k + 1 === order.length || goesOn.has(order[k + 1])) continue;
    for (const j of goesOn) {
      if (given.has(j) || steps[j].facts.every((f) => made.has(f))) continue;
      if (steps[j].needs.some((n) => !given.has(n)))
        out.push({ at: j, given: [...given].sort((a, b) => a - b) });
    }
  }
  return out;
}

/** One walk of a builder: the steps it makes, and every firing it took. */
export interface WalkedSteps<Step, F extends Replayable> extends Walked<F> {
  readonly steps: Step[];
}

/** One walk of a builder, by the firings it took. */
interface Walked<F extends Replayable> {
  readonly taken: readonly WalkedFiring<F>[];
  /** Whether it ended at the answer, whatever it had left to make. */
  readonly answered?: boolean;
}

/**
 * The walk of a builder's `walk` a plan is made of: of the firings that bring
 * the player closer to the answer, or of every one where none builds any.
 * `walk` is run as the ladder goes, and then along the order the plan gives
 * what serves.
 */
export function servedPlan<F extends Replayable, W extends Walked<F>>(
  walk: (along?: Along<F>) => W,
  replaying: Replaying<F>,
): W {
  const found = walk();
  const on = trialsOf(replaying);
  const firings = planned(found.taken, on, false);
  if (firings === null) return found;
  const same =
    firings.length === found.taken.length &&
    firings.every((f, i) => f === found.taken[i].firing);
  if (same) return found;
  const plan = walk(firings);
  if (plan.answered === true) return plan;
  // The plan as made is the proof that it lacks nothing. Where a step of it was
  // never offered, what each needs is proved first, and it is ordered again.
  const m = marksWith(on, plan.taken);
  on.between?.(m);
  if (firings.every((f) => holdsAllOf(m, f.facts))) return plan;
  return walk(planned(found.taken, on, true) ?? firings);
}
