/**
 * Which firings of a hint's walk bring the player closer to the answer: those
 * that build some of it, and the notes one of them cannot be made without. A
 * note no answer-building firing needs is true, forced and of no use to the
 * player, so no plan shows it.
 *
 * What a firing needs is found by making it again, never read off what it
 * says it read: a technique's marks name what its sentence points at, which
 * leaves out what the player sees at a glance (the empty squares a Bricks clue
 * counts past), so a premise inferred from them misses notes it rests on.
 *
 * A builder walks the ladder once for what there is to say, and hands the walk
 * here; it then walks again among the firings it gets back, in its own order,
 * so each step is worded from the board the player has when it is shown and
 * follows from the one before it as any walk's does. Nothing a description
 * states turns this off.
 */

import type { CellMarks } from "../solve/cell-marks.ts";
import type { Facts } from "../solve/describe-runtime.ts";
import type { Firing } from "../solve/ladder-runtime.ts";
import { type Among, firingMaking } from "../solve/ladder-walk.ts";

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
  /** The marks, made afresh for each trial, since marks that relate edges do
   * not fork. */
  fresh(): CellMarks;
  /** What the builder does to the marks before each firing, where it is no
   * firing's (the candidate plan's obvious clean). */
  between?(m: CellMarks): void;
  /** The technique of `firing` as the ladder of marks `m`, from {@link fresh},
   * has it, where a technique reads more than the marks: the numbers a board
   * opened a square at a time has shown, which the walk's own has gone on
   * past. The firing's own where absent. */
  entryOn?(m: CellMarks, firing: F): Replayable["entry"];
  /** Whether a note writes what a later firing reads, which says only which
   * notes to try first. */
  near(note: F, of: F): boolean;
}

/** The most firings a plan's replays may ask a technique to offer again: a
 * plan ends at the last step proved by then, and the next is made from the
 * board it leaves. */
const MOST_OFFERS = 1500;

/** A firing a plan makes, as the marks before it offer it. */
interface Accepted<F extends Replayable> {
  readonly walked: WalkedFiring<F>;
  readonly made: Firing;
}

/** The replay of one walk: the firings accepted so far, in the order the plan
 * makes them. */
class Replay<F extends Replayable> {
  readonly accepted: Accepted<F>[] = [];
  private offers = MOST_OFFERS;

  constructor(private readonly on: Replaying<F>) {}

  get spent(): boolean {
    return this.offers <= 0;
  }

  /** Each of `script` as the marks the accepted firings leave offer it, made
   * in order, or `null` where the last is not offered behind the rest. One
   * before it that is not is passed over: the notes already made may have
   * left its reason a simpler one (a pair whose one square is settled). */
  offered(script: readonly WalkedFiring<F>[]): Accepted<F>[] | null {
    const target = script.at(-1);
    const m = this.on.fresh();
    for (const { made } of this.accepted) this.make(m, made);
    const out: Accepted<F>[] = [];
    for (const walked of script) {
      this.offers--;
      this.on.between?.(m);
      const { facts } = walked.firing;
      const entry = this.on.entryOn?.(m, walked.firing) ?? walked.firing.entry;
      const made = firingMaking(m, { facts, entry });
      if (made === null && walked === target) return null;
      if (made !== null && made !== "held") {
        this.make(m, made);
        out.push({ walked, made });
      }
      if (walked.leaves?.(m) === false) return null;
    }
    return out;
  }

  private make(m: CellMarks, { facts, reasons }: Firing): void {
    this.on.between?.(m);
    m.group++;
    m.applyFacts(facts, (i) => reasons[i / 3]);
  }
}

/**
 * The firings of `walk` a plan shows: each that builds the answer, and the
 * notes it cannot be made without.
 *
 * `null` where no firing builds the answer: deduction then has only notes
 * left to give, and a plan gives them all before the hint refuses.
 */
function serving<F extends Replayable>(
  walk: readonly WalkedFiring<F>[],
  on: Replaying<F>,
): readonly F[] | null {
  if (!walk.some((w) => w.is === "builds")) return null;
  const replay = new Replay(on);
  let waiting: WalkedFiring<F>[] = [];
  for (const walked of walk) {
    if (walked.is !== "builds") {
      waiting.push(walked);
      continue;
    }
    const needs = neededFor(walked, waiting, replay, on);
    // Short of trials, what is left may be a note too many, and a firing not
    // offered again says nothing of what it needs: the plan ends before
    // either, and the next is made from the board it leaves. A plan with
    // nothing else to show makes the walk as it was up to there.
    if ((replay.spent || needs === null) && replay.accepted.length > 0) break;
    replay.accepted.push(
      ...(needs ?? [...waiting, walked].map((w) => ({ walked: w, made: w.firing }))),
    );
    if (needs === null) break;
    const taken = new Set(needs.map((n) => n.walked));
    waiting = waiting.filter((w) => !taken.has(w));
  }
  return replay.accepted.map(({ walked }) => walked.firing);
}

/** The fewest of `waiting` that `target` can be made behind, and it, each as
 * offered: found by leaving each note out in turn, the latest first. `null`
 * where it is not offered behind them all, as where a line the builder carried
 * on beside the walk's firings made it. */
function neededFor<F extends Replayable>(
  target: WalkedFiring<F>,
  waiting: readonly WalkedFiring<F>[],
  replay: Replay<F>,
  { near }: Replaying<F>,
): Accepted<F>[] | null {
  const without = (left: ReadonlySet<WalkedFiring<F>>) =>
    replay.offered([...waiting.filter((w) => !left.has(w)), target]);
  const notes = waiting.filter((w) => w.is === "note");
  const alone = without(new Set(notes));
  if (alone !== null) return alone;
  // The notes its premise leads back to, which are nearly always enough.
  const led = new Set<WalkedFiring<F>>([target]);
  for (const note of [...notes].reverse())
    if ([...led].some((w) => near(note.firing, w.firing))) led.add(note);
  const left = new Set(notes.filter((n) => !led.has(n)));
  let best = without(left);
  if (best === null) {
    left.clear();
    best = without(left);
  }
  if (best === null) return null;
  for (const note of [...notes].reverse()) {
    if (left.has(note) || replay.spent) continue;
    left.add(note);
    const got = without(left);
    if (got === null) left.delete(note);
    else best = got;
  }
  return best;
}

/** One walk of a builder: the steps it makes, and every firing it took. */
export interface WalkedSteps<Step, F extends Replayable> extends Walked<F> {
  readonly steps: Step[];
}

/** One walk of a builder, by the firings it took. */
interface Walked<F extends Replayable> {
  readonly taken: readonly WalkedFiring<F>[];
}

/** How many walks choose their own order among the firings that serve. One
 * asked earlier than it was may conclude less, and another then make the rest,
 * so a walk may take a note the last did without. */
const FREE_WALKS = 2;

/**
 * The walk of a builder's `walk` a plan is made of: of the firings that bring
 * the player closer to the answer, or of every one where none builds any.
 * `walk` is run as the ladder goes, and then among the firings that serve
 * (`among`) until each it takes does: twice in an order of its own, which
 * follows the work from step to step, and then in the order the last was
 * proved in, where every one is offered as it was.
 */
export function servedPlan<F extends Replayable, W extends Walked<F>>(
  walk: (among?: Among<F>) => W,
  on: Replaying<F>,
): W {
  let plan = walk();
  for (let walked = 0; walked <= FREE_WALKS; walked++) {
    const firings = serving(plan.taken, on);
    if (firings === null) return plan;
    const serve = new Set(firings);
    // Every step it shows serves: this walk is the plan, as it was made.
    if (plan.taken.every((w) => w.is === "unshown" || serve.has(w.firing))) return plan;
    plan = walk({ firings, inOrder: walked === FREE_WALKS });
  }
  return plan;
}
