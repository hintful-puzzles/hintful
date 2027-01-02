/**
 * The walk a candidate plan is run by ({@link CandidateWalk}): the singles,
 * the setup and the placements' cull, each next firing taken through a
 * `HintFrontier`, and every step built from a firing's legs and applied to the
 * working board. The plan orders what the walk finds (`hint/serving.ts`). See
 * docs/hints-candidates.md § "What every game does".
 */

import { valueBit } from "../../board/candidate-bits.ts";
import type { HintStep } from "../../contract/game.ts";
import {
  CELL,
  mark,
  NARRATION_LIMIT,
  type Narration,
  NOTE,
  phrase,
  type Said,
  type Sentence,
  sentence,
  so,
} from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import type { Judging } from "../../hint/move-judge.ts";
import { claimRelation, judgeRivals } from "../../hint/rival-judging.ts";
import type { Replaying, WalkedFiring } from "../../hint/serving.ts";
import { CellMarks } from "../../solve/cell-marks.ts";
import {
  describedSpace,
  type GridSpace,
  PLACE,
  STRIKE,
  valuesOf as valuesIn,
} from "../../solve/describe-runtime.ts";
import { FactGraph } from "../../solve/fact-graph.ts";
import { gridKey, HintFrontier } from "../../solve/hint-frontier.ts";
import type { Firing as LadderFiring } from "../../solve/ladder-runtime.ts";
import {
  type Along,
  Choice,
  type Traced,
  type TracedFiring,
} from "../../solve/ladder-walk.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import type { Reason } from "../candidates.ts";
import type { FillMove } from "../notes.ts";
import {
  type CandidateHighlights,
  emitObviousCleanStep,
  evidenceOf,
  impliedNotes,
  lazyPopulate,
  type Mark,
  nakedSingles,
  obviousCandidateMarks,
  type PlanJudging,
  type PlanSetUp,
  placeAllMove,
  populateThenClean,
  regionDuplicateMarks,
  valuesOf,
} from "./candidate-hint.ts";
import type { CandidatePlan, CandidateRung, Firing, Leg } from "./candidate-plan.ts";
import type { FillRegion } from "./candidate-regions.ts";
import type { Premise } from "./hint-text.ts";
import type { SingleWhy, WholeRegion } from "./latin-hint.ts";

/** The plan, by name, for its step budget and its errors. */
const NAME = "fill candidate plan";

/** A square's notes written, as a kind of fact beside a placement and a
 * strike, its value 0. */
const WRITTEN = -1;

/** A step the walk has built, and how to play it on the working board. */
interface Built {
  step: HintStep<FillMove, CandidateHighlights>;
  apply(): void;
}

/** A firing of the walk, as another walk of the same board makes it again. */
export interface CandidateTaken {
  readonly facts: readonly number[];
  readonly reasons: readonly object[];
  readonly entry: TracedFiring["firing"]["entry"];
  /** The rung it came from, `null` for a setup step. */
  readonly rung: number | null;
  /** Its legs' facts, without a placement a strike folded into. */
  readonly own: readonly number[];
  /** The cells its premise reads. */
  readonly reads: readonly number[];
  /** What its moves change on the board: each value placed and note struck, as
   * the fact about it, and each square whose notes it writes unless an earlier
   * firing has. */
  readonly writes: readonly number[];
  /** Whether it was taken before the notes were set up. */
  readonly opening: boolean;
}

/** The board's values before a firing, and the marks as of the last that made a
 * fact and after this one. */
interface Around {
  readonly was: ArrayLike<number>;
  readonly counted: CellMarks;
  readonly now: CellMarks;
  /** What was changed on the board between, as the facts about it. */
  readonly writes: readonly number[];
  /** Whether the notes were still to set up. */
  readonly opening: boolean;
}

/** What a firing made ({@link CandidateWalk}'s `madeBy`). */
interface Made {
  readonly facts: number[];
  readonly folded: number[];
  readonly brought: number[];
}

/** The walk as its firings are made again, and the firings. */
interface CandidateTrace extends Traced {
  readonly walked: readonly { firing: CandidateTaken; from: number; to: number }[];
}

/** A note-less cell a strike was folded into: the notes it now has, or the
 * value placed there. */
interface Folded {
  bits: number;
  placed: number | null;
}

/** The cells a reason says its deduction reads beyond what its words outline
 * (a Rome reach reads its group's border); none when it says nothing. */
function reasonReads(reason: Reason): readonly Point[] {
  return ("reads" in reason ? reason.reads : undefined) ?? [];
}

/** A strike as the walk says it: its words before their ending, and why. */
interface Struck extends Premise {
  readonly reason: Reason;
}

/** `premise` with each ring on cells the step strikes notes in drawn as an
 * outline on those cells instead. The step decides the notes, which its
 * strikes mark, and reasons from what can go in the cell; a ring means what a
 * step decides (`point-a-cell-reference-at-its-cell`, D1). The cell keeps a
 * mark of its own, so its reference points at the cell and not at a note. */
function struckCellsOutlined(premise: Narration, struck: readonly Mark[]): Narration {
  const cells = new Set(struck.map((m) => CELL.key(m)));
  return premise.remarked((ref) =>
    ref.role === "ring" &&
    ref.kind.name === CELL.name &&
    ref.elements.every((e) => cells.has(ref.kind.key(e)))
      ? "outline"
      : null,
  );
}

/** The cells `marks` act on, each once, in the order they first appear. */
function cellsOf(marks: readonly Mark[]): Point[] {
  const seen = new Set<string>();
  const out: Point[] = [];
  for (const m of marks) {
    const key = `${m.x},${m.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ x: m.x, y: m.y });
  }
  return out;
}

/** Whether marks `now` hold a fact `was` does not: a value placed, or a
 * candidate gone. */
function madeFact(was: CellMarks, now: CellMarks): boolean {
  for (let i = 0; i < was.grid.length; i++)
    if (
      (was.grid[i] === 0 && now.grid[i] !== 0) ||
      (was.cands[i] & ~now.cands[i]) !== 0
    )
      return true;
  return false;
}

/** A reason for each of `facts`: a replay's marks keep no record of them. */
function reasonsFor(facts: readonly number[]): object[] {
  return Array.from({ length: facts.length / 3 }, () => ({}));
}

/** Whether facts `facts` strike a value from cell `c`. */
function strikesAt(facts: readonly number[], c: number): boolean {
  for (let i = 0; i < facts.length; i += 3)
    if (facts[i] === STRIKE && facts[i + 1] === c) return true;
  return false;
}

/** Whether `facts` holds each fact of `some`. */
function holdsAll(facts: readonly number[], some: readonly number[]): boolean {
  const held = new Set<string>();
  for (let i = 0; i < facts.length; i += 3)
    held.add(`${facts[i]},${facts[i + 1]},${facts[i + 2]}`);
  for (let i = 0; i < some.length; i += 3)
    if (!held.has(`${some[i]},${some[i + 1]},${some[i + 2]}`)) return false;
  return true;
}

/** Whether facts `facts` place a value in cell `c`. */
function placesAt(facts: readonly number[], c: number): boolean {
  for (let i = 0; i < facts.length; i += 3)
    if (facts[i] === PLACE && facts[i + 1] === c) return true;
  return false;
}

export class CandidateWalk {
  private readonly setUp: PlanSetUp;
  private readonly implicit: boolean;
  /** Whether the walk judges a move: its steps are quoted one at a time,
   * never shown as a journey, so each leg's words stand alone. */
  private readonly judging: boolean;
  /** The candidates as the player reads them (`impliedNotes`), taken afresh on
   * every turn of the walk. */
  private shown: Int32Array;
  /** The singles, then the game's rungs. */
  private readonly ladder: CandidateRung[];
  /** The rung of the ladder each firing offered came from. */
  private readonly fromRung = new WeakMap<Firing, number>();
  /** The firing the walk took last, `null` while a setup step is taken. */
  private lastTaken: Firing | null = null;
  private readonly choice: Choice<CandidateTaken>;
  /** The board's cells, as the marks a judge or a replay reads take them. */
  private readonly space: GridSpace;
  /** The squares the walk began on with no notes. */
  private readonly bareAtFirst: ReadonlySet<number>;
  /** Whether a rung is asked on a replay's marks, the notes set up. */
  private replaying = false;
  /** Each firing's steps, built once whether the frontier or the take asks. */
  private readonly built = new WeakMap<Firing, Built[]>();

  constructor(
    private readonly plan: CandidatePlan,
    along: Along<CandidateTaken> | null = null,
  ) {
    this.choice = new Choice(along, (f) => f.own);
    const { w, grid, pencil, steps, reach, notes, full } = plan;
    this.bareAtFirst = new Set([...pencil.keys()].filter((c) => pencil[c] === 0));
    this.space = describedSpace([], w, grid.length / w);
    this.implicit = plan.reading === "implicit";
    this.judging = plan.judging !== undefined;
    const clean = (): boolean =>
      emitObviousCleanStep(steps, { grid, pencil, w }, reach, notes.cleanObvious);
    if (this.implicit) {
      // Nothing to pencil in, but a note the player left stale is still on
      // the board, and every strike and hidden single after the opening
      // reads the notes as written. With none stale there is nothing to set
      // up, so there is no opening: holding the strikes back behind one
      // would put off a strike the board already supports.
      let cleaned = false;
      this.setUp = {
        done: () =>
          (cleaned ||= obviousCandidateMarks(grid, pencil, w, reach).length === 0),
        step: () => {
          cleaned = true;
          return clean();
        },
      };
    } else {
      const pop = lazyPopulate(
        { grid, pencil },
        { grid, pencil },
        steps,
        notes.populate,
        full,
      );
      this.setUp = populateThenClean(pop, clean);
    }
    this.shown = this.view();
    const singles: CandidateRung = () => this.singles();
    this.ladder = [singles, ...plan.rungs];
  }

  /** The candidates as the player reads them. Under the populate reading,
   * once the notes are penciled in they are the whole candidate set, so a
   * blank cell without one is not read at all (Salad's settled empty squares
   * keep no note). */
  private view(): Int32Array {
    const { grid, pencil, reach, full } = this.plan;
    if (!this.implicit && this.setUp.done()) return pencil;
    return impliedNotes(grid, pencil, reach, full);
  }

  /** What rung `r` of the ladder offers now, of what the walk may take. */
  private offeredBy(r: number): readonly Firing[] {
    const own = (f: CandidateTaken): boolean => f.rung === r;
    if (!this.choice.asks(own)) return [];
    const offered = this.ladder[r]({
      populated: this.setUp.done(),
      shown: this.shown,
      written: this.plan.pencil,
    });
    for (const f of offered) this.fromRung.set(f, r);
    if (!this.choice.along) return offered;
    return this.choice
      .of(
        this.marksShown(),
        own,
        offered.map((f) => ({ f, facts: this.factsOf(f) })),
      )
      .map(({ f }) => f);
  }

  /** Take the firing that continues the walk's latest, or the first of the first
   * rung with one, and whether there was any. A rung is asked only once those
   * before it have nothing that continues. */
  private takeNext(frontier: HintFrontier): boolean {
    this.shown = this.view();
    const offered = this.ladder.map(
      (_, r) => () => this.offeredBy(r).map((f) => this.candidate(f)),
    );
    return frontier.takeContinuing(offered) !== null;
  }

  /** Firing `f` as the frontier weighs it: what it reads, by the evidence its
   * legs state where they do, and the cells its steps act on. */
  private candidate(f: Firing) {
    const { steps } = this.plan;
    let from = 0;
    return {
      reads: () => (this.choice.along ? [] : this.ground(f)),
      writes: () => steps.slice(from).flatMap((s) => s.highlights?.targets ?? []),
      take: () => {
        from = steps.length;
        this.take(f);
      },
    };
  }

  private ground(f: Firing): readonly Point[] {
    const out: Point[] = [];
    for (const leg of f) {
      if (leg.evidence === undefined) return this.premise(f);
      out.push(...leg.evidence, ...reasonReads(leg.reason));
      if ("strike" in leg) out.push(...leg.strike);
      else
        out.push(...(leg.reads ?? []), ...("place" in leg ? [leg.place] : leg.places));
    }
    return out;
  }

  private nameOf(rung: string | null): string | null {
    return rung === null ? null : (this.plan.judging?.name(rung) ?? null);
  }

  /** Of the firings offered, the one that makes most of the judged move's
   * facts, the earliest rung's on a tie; `null` where none makes any. */
  private aimed(aim: Judging): Firing | null {
    let best: Firing | null = null;
    let most = 0;
    this.shown = this.view();
    for (let r = 0; r < this.ladder.length; r++)
      for (const f of this.offeredBy(r)) {
        // A firing's deduction is its first leg's.
        const name = this.nameOf(f[0]?.reason.kind ?? null);
        const facts = this.factsOf(f);
        const n = aim.aim(name === null ? { facts } : { facts, entry: { name } });
        if (n > most) [best, most] = [f, n];
      }
    return best;
  }

  /** The walk, for `servedPlan`: every firing it took, a placement being some
   * of the answer and a strike a note beside it. */
  served(): { readonly taken: readonly WalkedFiring<CandidateTaken>[] } {
    const { walked } = this.run();
    return {
      // The setup is bookkeeping, taken again where a firing waits for it.
      taken: walked
        .filter(({ firing }) => firing.rung !== null)
        .map(({ firing }): WalkedFiring<CandidateTaken> => {
          let places = false;
          for (let i = 0; i < firing.facts.length; i += 3)
            places ||= firing.facts[i] === PLACE;
          return { firing, is: places ? "builds" : "note" };
        }),
    };
  }

  /** The marks a plan's firings are made again on (`hint/serving.ts`). Asked
   * before the walk moves the board. */
  replayed(): Replaying<CandidateTaken> {
    const grid = this.plan.grid.slice();
    const pencil = this.plan.pencil.slice();
    return {
      fresh: () => {
        const m = this.marksShown(grid, pencil);
        this.cleanObvious(m);
        return m;
      },
      // A placement reads its own square, and elsewhere its own value: another
      // value gone from a line is no part of why it goes where it does.
      reads: ({ reads, facts: [made, at, value] }) => {
        const read = new Set(reads);
        return (kind, c, n) =>
          read.has(c) && (made !== PLACE || kind === PLACE || c === at || n === value);
      },
      shows: ({ writes }) => writes,
      // What the board gives without its notes comes before they are set up.
      rank: ({ opening }) => (opening ? 0 : 1),
    };
  }

  /** Take the next firing, or step of the setup, and whether there was one. */
  private next(frontier: HintFrontier, judging: Judging | null): boolean {
    if (judging) {
      const chosen = this.aimed(judging);
      if (chosen) {
        return frontier.takeContinuing([() => [this.candidate(chosen)]]) !== null;
      }
      // The setup lets the rungs that read the notes offer theirs, which
      // the aim may want, so it goes before any firing the aim did not.
      if (!this.setUp.done()) {
        this.setUp.step();
        return true;
      }
    } else if (!this.setUp.done()) {
      if (this.takeNext(frontier)) return true;
      if (this.setUp.step()) return true;
    }
    return this.takeNext(frontier);
  }

  /** The name of the firing whose steps start at `from`: that of the first
   * that is no setup's. */
  private nameFrom(from: number) {
    const own = this.plan.steps.slice(from).find((s) => this.nameOf(s.rung) !== null);
    return this.nameOf(own?.rung ?? null);
  }

  run(): CandidateTrace {
    const { plan } = this;
    const w = plan.w;
    const trace = this.traceWalk();
    let judging: Judging | null = null;
    if (plan.judging) {
      judging = plan.judging.begin(this.marksShown());
      if (judging === null) return trace.traced;
      judging.traced = trace.traced;
    }
    const frontier = new HintFrontier(gridKey(w, plan.grid.length / w));
    const budget = stepBudget(NAME);
    // The marks now, and as of the last firing that made a fact.
    let now = this.marksShown();
    let counted = now;
    // The cap is a backstop for a rung that fires without progress.
    for (let guard = 0; guard < w * w * w * 4 + 4; guard++) {
      budget.tick();
      if (judging?.done(now) || this.choice.made() || !plan.grid.includes(0)) break;
      const from = plan.steps.length;
      const was = plan.grid.slice();
      const noted = plan.pencil.slice();
      this.lastTaken = null;
      const opening = !this.setUp.done();
      const took = this.choice.take(
        () => this.marksShown(),
        () => this.next(frontier, judging),
      );
      if (!took) break;
      now = this.marksShown();
      // A step that strikes nothing the player could read (penciling the
      // notes in, or cleaning out what the implied notes never held) is
      // bookkeeping: it opens no firing, and the next is quoted instead.
      if (!madeFact(counted, now)) continue;
      const known = trace.take(this.lastTaken, {
        ...{ was, counted, now, opening },
        writes: this.changedBy(this.lastTaken, was, noted),
      });
      counted = now;
      if (judging === null) continue;
      judging.took(trace.traced.graph, known, this.nameFrom(from), true);
    }
    return trace.traced;
  }

  /**
   * The walk's trace, by which a judge or a plan makes its firings again, and
   * what records each step that made a fact, answering where its facts begin
   * in the graph. They are made on marks of the trace's own, read as the judge
   * reads the board, so a placement's cull follows them.
   *
   * A firing's facts are its legs', and the placement a strike folds into
   * under the implicit reading; they rest on its premise (`premise`), the
   * cells its steps read. A setup step's are the stale notes its clean
   * struck, and say nothing of what they read. The replay makes that clean
   * before every firing (`between`): it strikes only what a placement on the
   * board rules out.
   */
  private traceWalk(): {
    traced: CandidateTrace;
    take(f: Firing | null, at: Around): number;
  } {
    const grid = this.plan.grid.slice();
    const pencil = this.plan.pencil.slice();
    const graph = new FactGraph();
    const marks = this.marksShown(grid, pencil);
    marks.graph = graph;
    const walked: { firing: CandidateTaken; from: number; to: number }[] = [];
    const traced = {
      graph,
      walked,
      fresh: () => this.marksShown(grid, pencil),
      between: (m: CellMarks) => this.cleanObvious(m),
    };
    return {
      traced,
      take: (f, at) => {
        const made = this.madeBy(f, at);
        const from = graph.facts.length;
        const premise =
          f === null ? [] : this.premise(f).map((p) => p.y * this.plan.w + p.x);
        graph.record(
          made.facts,
          f === null ? null : { cells: [...premise], edges: [] },
        );
        marks.group++;
        marks.applyFacts(made.facts, null);
        const firing = {
          ...this.takenAs(f, made),
          ...{ reads: premise, writes: at.writes, opening: at.opening },
        };
        walked.push({ firing, from, to: graph.facts.length });
        return from;
      },
    };
  }

  /** What firing `f` changed on the board since it held `grid` and `pencil`, as
   * the facts about it, and each square whose notes its steps need on the board:
   * the first firing to read one writes them, whichever that is. */
  private changedBy(
    f: Firing | null,
    grid: ArrayLike<number>,
    pencil: ArrayLike<number>,
  ): number[] {
    const out: number[] = [];
    const now = this.plan;
    for (let c = 0; c < grid.length; c++) {
      if (grid[c] !== now.grid[c]) out.push(PLACE, c, now.grid[c]);
      else for (const n of valuesIn(pencil[c] & ~now.pencil[c])) out.push(STRIKE, c, n);
    }
    if (!this.implicit || f === null) return out;
    const noted = this.stepsOf(f).flatMap(({ step: { highlights: h } }) =>
      h ? [...h.area, ...(h.reads ?? []), ...h.targets] : [],
    );
    for (const c of new Set(noted.map((p) => p.y * now.w + p.x)))
      if (now.grid[c] === 0 && this.bareAtFirst.has(c)) out.push(WRITTEN, c, 0);
    return out;
  }

  /** The facts firing `f` made, or a setup step where `null`, and what its
   * moves placed beside its own: a square its strikes leave one value
   * (`folded`), or one its placement fills with its own (`brought`). */
  private madeBy(f: Firing | null, { was, counted, now }: Around): Made {
    const made: Made = { facts: [], folded: [], brought: [] };
    const { facts, folded, brought } = made;
    if (f === null) {
      for (let c = 0; c < now.cands.length; c++) {
        if (now.grid[c] !== 0) continue;
        for (let gone = counted.cands[c] & ~now.cands[c]; gone; gone &= gone - 1)
          facts.push(STRIKE, c, 31 - Math.clz32(gone & -gone));
      }
      return made;
    }
    facts.push(...this.factsOf(f));
    const { grid: placed } = this.plan;
    for (let c = 0; c < was.length; c++) {
      if (was[c] !== 0 || placed[c] === 0 || placesAt(facts, c)) continue;
      if (strikesAt(facts, c)) folded.push(c);
      else brought.push(PLACE, c, placed[c]);
      facts.push(PLACE, c, placed[c]);
    }
    return made;
  }

  /** Firing `f`, which `made` these facts, as a replay makes it again. */
  private takenAs(
    f: Firing | null,
    { facts, folded, brought }: Made,
  ): Omit<CandidateTaken, "reads" | "writes" | "opening"> {
    const reasons = reasonsFor(facts);
    if (f === null) {
      const entry = { id: "setup", run: { firings: (): LadderFiring[] => [] } };
      return { facts, reasons, rung: null, own: facts, entry };
    }
    const own = this.factsOf(f);
    const rung = need(this.fromRung.get(f), "the rung of a firing taken");
    return {
      facts,
      reasons,
      rung,
      own,
      entry: {
        id: f[0].reason.kind,
        run: { firings: this.offerOf(rung, folded, { by: own, brought }) },
      },
    };
  }

  /**
   * What rung `r` of the ladder offers on a replay's marks `m`, each firing
   * as its facts. The walk's board and notes are set to `m` while the rung is
   * asked, and put back after. A strike that leaves one of `folded` a single
   * value places it, as the walked firing's fold did, and a firing that makes
   * all of `by` brings what the walked one's moves did (a magnet's other half).
   */
  private offerOf(
    r: number,
    folded: readonly number[],
    { by, brought }: { by: readonly number[]; brought: readonly number[] },
  ): (m: CellMarks) => LadderFiring[] {
    return (m) => {
      const { grid, pencil } = this.plan;
      const was = { grid: grid.slice(), pencil: pencil.slice(), shown: this.shown };
      try {
        for (let i = 0; i < grid.length; i++) {
          grid[i] = m.grid[i];
          pencil[i] = m.grid[i] === 0 ? m.cands[i] : 0;
        }
        this.shown = pencil.slice();
        this.replaying = true;
        const offered = this.ladder[r]({
          populated: true,
          shown: this.shown,
          written: pencil,
        });
        return offered.map((g) => {
          const facts = this.factsOf(g);
          if (folded.length > 0) facts.push(...this.foldedOn(m, facts, folded));
          if (brought.length > 0 && holdsAll(facts, by)) facts.push(...brought);
          return { facts, reasons: reasonsFor(facts) };
        });
      } finally {
        grid.set(was.grid);
        pencil.set(was.pencil);
        this.shown = was.shown;
        this.replaying = false;
      }
    };
  }

  /** The placements a firing's strikes among `facts` leave on marks `m`: each
   * of `folded` down to a single value, one placed ruling its value out of the
   * next (a cage's last two squares). */
  private foldedOn(
    m: CellMarks,
    facts: readonly number[],
    folded: readonly number[],
  ): number[] {
    const left = new Map(folded.map((c) => [c, m.grid[c] === 0 ? m.cands[c] : 0]));
    const strike = (c: number, n: number): void => {
      const had = left.get(c);
      if (had !== undefined) left.set(c, had & ~(1 << n));
    };
    for (let i = 0; i < facts.length; i += 3)
      if (facts[i] === STRIKE) strike(facts[i + 1], facts[i + 2]);
    const out: number[] = [];
    for (let at = 0; at < folded.length; ) {
      const c = folded[at];
      const had = left.get(c) ?? 0;
      if (had === 0 || (had & (had - 1)) !== 0) {
        at++;
        continue;
      }
      const n = 31 - Math.clz32(had);
      out.push(PLACE, c, n);
      left.delete(c);
      const reached = this.plan.reach(c, n);
      for (let k = 0; k < reached.length; k++) strike(reached[k], n);
      at = 0;
    }
    return out;
  }

  /** What `ask` answers with the walk's board set to `grid`, and put back
   * after: what a placement rules out may turn on the board round it (a line's
   * last empty square), which `reach` reads there. */
  private withGrid<T>(grid: ArrayLike<number>, ask: () => T): T {
    const working = this.plan.grid;
    if (grid === working) return ask();
    const was = working.slice();
    try {
      for (let i = 0; i < working.length; i++) working[i] = grid[i];
      return ask();
    } finally {
      working.set(was);
    }
  }

  /** Strike from marks `m` every value a placement on them rules out: the
   * obvious clean, made on a judge's marks. */
  private cleanObvious(m: CellMarks): void {
    this.withGrid(m.grid, () => {
      for (let c = 0; c < m.grid.length; c++) {
        const n = m.grid[c];
        if (n === 0) continue;
        const cells = this.plan.reach(c, n);
        for (let k = 0; k < cells.length; k++)
          if (m.grid[cells[k]] === 0 && m.has(cells[k], n)) m.strikeAt(cells[k], n);
      }
    });
  }

  /** The board as the player reads it, as a judge reads marks
   * ({@link PlanJudging}): the walk's, or `grid` and `pencil`. A placement's
   * cull goes into the marks' graph where they keep one. */
  private marksShown(
    grid: Uint8Array | Int8Array = this.plan.grid,
    pencil: Int32Array = this.plan.pencil,
  ): CellMarks {
    const { reach, full } = this.plan;
    const m = new CellMarks(this.space, ~0, grid.slice());
    m.cands.set(this.withGrid(grid, () => impliedNotes(grid, pencil, reach, full)));
    m.placing = [
      (marks, c) => {
        const n = marks.grid[c];
        const cells = this.withGrid(marks.grid, () => reach(c, n));
        const facts: number[] = [];
        for (let k = 0; k < cells.length; k++)
          if (cells[k] !== c && marks.grid[cells[k]] === 0 && marks.has(cells[k], n))
            facts.push(STRIKE, cells[k], n);
        marks.graph?.record(facts, { cells: [c], edges: [] });
        for (let k = 0; k < facts.length; k += 3) marks.strikeAt(facts[k + 1], n);
      },
    ];
    return m;
  }

  /** A firing's facts, as a judge reads them: each leg's placement or
   * strikes. */
  private factsOf(f: Firing): number[] {
    const w = this.plan.w;
    const facts: number[] = [];
    for (const leg of f) {
      if ("place" in leg) facts.push(PLACE, leg.place.y * w + leg.place.x, leg.place.n);
      else if ("places" in leg)
        for (const m of leg.places) facts.push(PLACE, m.y * w + m.x, m.n);
      else for (const m of leg.strike) facts.push(STRIKE, m.y * w + m.x, m.n);
    }
    return facts;
  }

  // --- the standard rungs ---------------------------------------------------

  /** The singles the board shows. Under the populate reading that is the notes
   * alone, so the note-free opening places none of the cells a populate would
   * go on to pencil in. */
  private singles(): Firing[] {
    const { plan } = this;
    if (plan.places === false) return [];
    const notes = this.implicit ? this.shown : plan.pencil;
    const marks = nakedSingles(plan.grid, notes, plan.w).filter(
      (m) => plan.placeable?.(m) ?? true,
    );
    const out = marks.map((m) =>
      this.single(m, {
        kind: plan.pencil[m.y * plan.w + m.x] === 0 ? "regionsFull" : "naked",
      }),
    );
    // A hidden single is the notes' to show, once a note-less cell reads as
    // something.
    if (this.implicit || this.replaying || this.setUp.done())
      for (const { m, region } of this.hiddenSingles())
        out.push(this.single(m, { kind: "hidden", region }));
    return out;
  }

  /** Each value the shown notes leave one blank cell of a region that holds
   * every value, where that cell is not down to it already. A cell is named
   * once, in its first such region. */
  private hiddenSingles(): { m: Mark; region: WholeRegion<FillRegion> }[] {
    const { grid, w, regionsOf } = this.plan;
    const shown = this.shown;
    const out: { m: Mark; region: WholeRegion<FillRegion> }[] = [];
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== 0) continue;
      const x = i % w;
      const y = (i / w) | 0;
      for (const n of valuesIn(shown[i])) {
        if (shown[i] === valueBit(n)) break;
        if (this.plan.placeable && !this.plan.placeable({ x, y, n })) continue;
        const region = regionsOf(x, y).find(
          (r): r is WholeRegion<FillRegion> =>
            r.holdsEvery &&
            Array.prototype.every.call(
              r.cells,
              (j: number) =>
                j === i ||
                (grid[j] !== n && (grid[j] !== 0 || !(shown[j] & valueBit(n)))),
            ),
        );
        if (region) {
          out.push({ m: { x, y, n }, region });
          break;
        }
      }
    }
    return out;
  }

  /**
   * A single's firing, with the reason the game gives it, and the placed cells
   * it rests on although the game's words mark none of them. A cell with no
   * notes reads as what its regions leave it, so its candidates are the values
   * placed around it: a single in one rests on every value its regions hold,
   * and a hidden single on the value's holders beside each note-less cell of
   * its line. Without them the plan's order cannot see that a placement continues
   * into the single it completes, and `plan-continuity.ts` counts the single
   * available before it was.
   */
  private single(m: Mark, why: SingleWhy<WholeRegion<FillRegion>>): Firing {
    const f = this.placing(m, this.plan.singleReason(m.n, why));
    const { grid, pencil, w } = this.plan;
    const i = m.y * w + m.x;
    const reads: Point[] = [];
    if (why.kind === "regionsFull") {
      for (const v of valuesIn(this.plan.full(i)))
        if (v !== m.n) this.holders(i, v, reads);
    } else if (why.kind === "hidden") {
      const { cells } = why.region;
      for (let k = 0; k < cells.length; k++) {
        const j = cells[k];
        if (j !== i && grid[j] === 0 && pencil[j] === 0) this.holders(j, m.n, reads);
      }
    }
    const evidence: readonly Point[] =
      why.kind === "hidden"
        ? Array.from(why.region.cells, (j) => ({ x: j % w, y: (j / w) | 0 }))
        : [];
    return f.map((leg) =>
      "place" in leg && leg.place.x === m.x && leg.place.y === m.y
        ? { ...leg, evidence, reads: [...(leg.reads ?? []), ...reads] }
        : leg,
    );
  }

  /** Push onto `out` the placed cells ruling `n` out of cell `i`. */
  private holders(i: number, n: number, out: Point[]): void {
    const { grid, w } = this.plan;
    const cells = this.plan.reach(i, n);
    for (let k = 0; k < cells.length; k++) {
      const j = cells[k];
      if (j !== i && grid[j] === n) out.push({ x: j % w, y: (j / w) | 0 });
    }
  }

  private placing(m: Mark, reason: Reason): Firing {
    return [{ place: m, reason }];
  }

  // --- building and taking a firing ----------------------------------------

  /** The move typing `n` at `(x, y)`. */
  private place(x: number, y: number, n: number): FillMove {
    return { type: "set", x, y, n, pencil: false, autoElim: this.plan.autoClean };
  }

  /** What a firing rests on: every step's outlined evidence, the line it names
   * (hatched, but reasoned over all the same), the cells whose candidates it
   * reads and the cells it acts on. */
  private premise(f: Firing): Point[] {
    return this.stepsOf(f).flatMap(({ step }) => {
      const h = step.highlights;
      return h ? [...h.area, ...(h.hatch ?? []), ...(h.reads ?? []), ...h.targets] : [];
    });
  }

  /** A firing's steps: a step per leg, and under the implicit reading the note
   * legs its premise needs, with a strike from a note-less cell folded into its
   * conclusion ({@link implicitSteps}). */
  private stepsOf(f: Firing): Built[] {
    let built = this.built.get(f);
    if (!built) {
      built = this.implicit
        ? this.implicitSteps(f)
        : f.map((leg, i) => this.builtLeg(leg, i > 0));
      this.built.set(f, built);
    }
    return built;
  }

  private builtLeg(leg: Leg, continues: boolean): Built {
    if ("strike" in leg) return this.struck(leg.strike, leg.reason);
    if ("places" in leg) return this.placedAll(leg, continues);
    const { x, y, n } = leg.place;
    return {
      step: this.placeStep(leg, leg.place, {
        move: this.place(x, y, n),
        targets: [{ x, y }],
        continues,
      }),
      apply: () => this.placeOnBoard(leg.place),
    };
  }

  /** The step of a placing leg, worded as placing `m`. */
  private placeStep(
    { reason, reads: read = [] }: Exclude<Leg, { strike: readonly Mark[] }>,
    m: Mark,
    made: { move: FillMove; targets: Point[]; continues: boolean },
  ): Built["step"] {
    const words = this.plan.placeWords(m, reason, made.continues && !this.judging);
    const reads = [...read, ...reasonReads(reason)];
    return {
      move: made.move,
      rung: reason.kind,
      explanation: words.text,
      words,
      highlights: {
        ...evidenceOf(words),
        ...(reads.length > 0 ? { reads } : {}),
        targets: made.targets,
        marks: [],
      },
    };
  }

  /**
   * A `places` leg's step: one move placing every value, worded as its first
   * placement is. Its move culls nothing, as auto-pencil's typed value does,
   * so it is taken only where a value placed rules itself out of no other
   * square: a step that left a cull to the player under auto-pencil would
   * leave the walk's notes ahead of theirs.
   */
  private placedAll(
    leg: Extract<Leg, { places: readonly Mark[] }>,
    continues: boolean,
  ): Built {
    const { plan } = this;
    const [first] = leg.places;
    if (first === undefined) throw new Error(`${NAME}: a step placing nothing`);
    if (leg.places.some(({ x, y, n }) => this.plan.reach(y * plan.w + x, n).length > 0))
      throw new Error(`${NAME}: a step placing values at once rules some out`);
    return {
      step: this.placeStep(leg, first, {
        move: placeAllMove(leg.places, plan.w),
        targets: leg.places.map(({ x, y }) => ({ x, y })),
        continues,
      }),
      apply: () => {
        for (const m of leg.places) this.placeOnBoard(m);
      },
    };
  }

  /**
   * Under the implicit reading, a firing's steps with the candidates it reads
   * written down first. An outlined blank cell is evidence only through what it
   * can still be, and a player following a deduction over several cells cannot
   * hold each one's candidates in their head (Map's owner playtests,
   * docs/hints-candidates.md § "A board of parts (Map)"). So each blank, note-less
   * cell a step outlines as evidence or `reads`, or strikes from, gets a note leg
   * before the firing, and a cell gets none from the step that places in it or
   * any step after. A cell a *later* leg places is still premise to the steps
   * before it: ABCD's runs journey outlines a whole line and places in several
   * of its cells, and its first step rests on every one of them. A hatched line is not
   * read this way: a hidden single says no other cell of the line can take the
   * value, which each cell shows by its own regions.
   *
   * **A strike from a note-less cell is not a strike, though: it is folded.** A
   * note leg then a strike says one thing in two steps, the first writing
   * candidates only for the second to cross them out. So a strike whose marks lie
   * in one such cell, and whose words speak of that cell alone (no `where`),
   * concludes with what it leaves instead: a placement when one value is left, a
   * note of the survivors when several are. A cell an earlier leg reads, or a
   * strike over several cells reaches, still gets its note leg, since it is read
   * before the fold could write it.
   */
  private implicitSteps(f: Firing): Built[] {
    const { grid, pencil, w } = this.plan;
    const h = grid.length / w;
    const placedAt = this.firstPlacements(f);
    /** The index of `p` when it is a blank cell with no notes, whose candidates
     * are what leg `k`'s premise would have to show: not yet placed in by then. */
    const bare = (p: Point, k: number): number | null => {
      if (p.x < 0 || p.y < 0 || p.x >= w || p.y >= h) return null;
      const i = p.y * w + p.x;
      if (grid[i] !== 0 || pencil[i] !== 0 || this.shown[i] === 0) return null;
      const at = placedAt.get(i);
      return at !== undefined && at <= k ? null : i;
    };
    const folded = new Map<number, Folded>();
    const read: number[] = [];
    const struck: number[] = [];
    const note = (into: number[], p: Point, k: number): void => {
      const i = bare(p, k);
      if (i !== null && !folded.has(i) && !into.includes(i)) into.push(i);
    };
    const own: Built[] = [];
    f.forEach((leg, k) => {
      let built: Built;
      if ("strike" in leg) {
        // A fold earlier in this firing may already have settled a cell this
        // leg strikes from.
        const marks = leg.strike.filter((m) => !this.settled(m, folded));
        if (marks.length === 0) return;
        const said = this.said(marks, leg.reason);
        const cells = cellsOf(marks);
        const alone = cells.length === 1 && said.where === undefined;
        const i = alone ? bare(cells[0], k) : null;
        if (i !== null && !folded.has(i) && !read.includes(i) && !struck.includes(i)) {
          built = this.fold(i, marks, said, folded);
        } else {
          built = this.struck(marks, leg.reason);
          for (const m of marks) note(struck, m, k);
        }
      } else built = this.builtLeg(leg, k > 0);
      for (const p of built.step.highlights?.area ?? []) note(read, p, k);
      for (const p of built.step.highlights?.reads ?? []) note(read, p, k);
      own.push(built);
    });
    const cells = [...read, ...struck.filter((i) => !read.includes(i))];
    return [...cells.map((i) => this.noteLeg(i)), ...own];
  }

  /** Each cell a leg of `f` places in, and the first leg to. */
  private firstPlacements(f: Firing): Map<number, number> {
    const placedAt = new Map<number, number>();
    f.forEach((leg, k) => {
      const marks = "place" in leg ? [leg.place] : "places" in leg ? leg.places : [];
      for (const m of marks) {
        const i = m.y * this.plan.w + m.x;
        if (!placedAt.has(i)) placedAt.set(i, k);
      }
    });
    return placedAt;
  }

  /** Whether a fold earlier in the firing has already dealt with `m`: its cell
   * was placed, or kept only values `m` is not, or the value placed beside it
   * in a region is `m`'s, which the placement's cull takes, or a placement
   * wrote it with its own (`alsoPlaces`, a tile's other end). */
  private settled({ x, y, n }: Mark, folded: ReadonlyMap<number, Folded>): boolean {
    const i = y * this.plan.w + x;
    const own = folded.get(i);
    if (own) return own.placed !== null || (own.bits & valueBit(n)) === 0;
    for (const [j, fold] of folded) {
      if (fold.placed === n && this.rulesOut(j, n, i)) return true;
      if (
        fold.placed !== null &&
        this.plan.alsoPlaces(j, fold.placed).some(([p]) => p === i) === true
      )
        return true;
    }
    return false;
  }

  /** Whether an `n` at cell `j` rules `n` out of cell `i`. */
  private rulesOut(j: number, n: number, i: number): boolean {
    const cells = this.plan.reach(j, n);
    for (let k = 0; k < cells.length; k++) if (cells[k] === i) return true;
    return false;
  }

  /** A strike from note-less cell `i`, concluded with what it leaves there: the
   * one value placed, or the several written as its notes. */
  private fold(
    i: number,
    marks: readonly Mark[],
    { premise, reason }: Struck,
    folded: Map<number, Folded>,
  ): Built {
    const { plan } = this;
    const x = i % plan.w;
    const y = (i / plan.w) | 0;
    const reads = reasonReads(reason);
    let bits = this.shown[i];
    for (const m of marks) bits &= ~valueBit(m.n);
    // The view was taken before the firing, so a value an earlier fold placed
    // in one of this cell's regions is still in it.
    for (const [j, fold] of folded)
      if (fold.placed !== null && this.rulesOut(j, fold.placed, i))
        bits &= ~valueBit(fold.placed);
    const left = valuesIn(bits);
    // What the fold concludes is said of the ringed cell, so its conclusion
    // names it: "so this cell must be 3".
    const here = mark.this("ring", CELL, [{ x, y }], plan.conclude.cell);
    const concluded = (move: Narration): Sentence =>
      this.forced({
        look: premise,
        move,
      });
    const highlightsOf = (said: Sentence): CandidateHighlights => ({
      ...(reads.length > 0 ? { reads } : {}),
      ...evidenceOf(said),
      targets: [{ x, y }],
      marks: [],
    });
    // Unreachable while the techniques are sound: a strike never takes the
    // solution's value, and a cell's implied notes always hold it.
    if (left.length === 0) throw new Error(`${NAME}: a strike empties (${x}, ${y})`);
    if (left.length === 1 && plan.places !== false) {
      const n = left[0];
      folded.set(i, { bits: 0, placed: n });
      const said = concluded(phrase`${here} ${plan.conclude.place(n)}`);
      return {
        step: {
          move: this.place(x, y, n),
          rung: reason.kind,
          explanation: said.text,
          words: said,
          highlights: highlightsOf(said),
        },
        apply: () => this.placeOnBoard({ x, y, n }),
      };
    }
    folded.set(i, { bits, placed: null });
    const said = concluded(phrase`${here} ${plan.conclude.keep(left)}`);
    return {
      step: {
        move: { type: "pencilAdd", marks: left.map((n) => ({ x, y, n })) },
        rung: reason.kind,
        explanation: said.text,
        words: said,
        highlights: highlightsOf(said),
      },
      apply: () => {
        plan.pencil[i] = bits;
      },
    };
  }

  /** A forced step's sentence: in a searching hint, its one rival lost, as
   * the firing's conclusion is what refuting the others leaves. */
  private forced(parts: Omit<Said, "relation">): Sentence {
    if (this.plan.searching !== true) return so(parts);
    const relation = claimRelation(judgeRivals([null], 0, () => "lost").claim);
    return sentence({ ...parts, relation: relation ?? { kind: "forced" } });
  }

  private noteLeg(i: number): Built {
    const { plan } = this;
    const x = i % plan.w;
    const y = (i / plan.w) | 0;
    const values = valuesIn(this.shown[i]);
    const marks = values.map((n) => ({ x, y, n }));
    const bits = this.shown[i];
    const words = plan.notes.note({ x, y }, values, bits === this.plan.full(i));
    return {
      step: {
        move: { type: "pencilAdd", marks },
        rung: "note",
        explanation: words.text,
        words,
        highlights: { area: [], targets: [{ x, y }], marks: [] },
      },
      apply: () => {
        plan.pencil[i] = bits;
      },
    };
  }

  private said(marks: readonly Mark[], reason: Reason): Struck {
    return { ...this.plan.strikeWords(marks, reason), reason };
  }

  /** A strike's step, played by clearing its marks. */
  private struck(marks: readonly Mark[], reason: Reason): Built {
    return {
      step: this.strikeStep(marks, reason),
      apply: () => this.clear(marks),
    };
  }

  /** A strike concluded as one: its premise, then the plan's words for the
   * values it crosses out. */
  private strikeStep(struck: readonly Mark[], reason: Reason): Built["step"] {
    const marks = [...struck];
    const { premise, where, pressed } = this.said(marks, reason);
    const reads = reasonReads(reason);
    // The ending names the notes it strikes, and re-renders from them when a
    // refresh finds some already gone.
    const say = (struck?: string): Sentence => {
      const { what, after } = this.plan.conclude.strike({
        where,
        ...(struck === undefined ? {} : { struck }),
        ...(pressed === undefined ? {} : { pressed }),
      });
      const notes = mark.as("strike", NOTE, marks, (live) => what(valuesOf(live)));
      return this.forced({
        look: struckCellsOutlined(premise, marks),
        move: phrase`${notes} ${after}`,
      });
    };
    const named = say();
    // The board shows which are struck where naming each takes too much room.
    const said =
      named.text.length > NARRATION_LIMIT ? say(this.plan.conclude.several) : named;
    return {
      move: { type: "pencilStrike", marks },
      rung: reason.kind,
      explanation: said.text,
      words: said,
      highlights: {
        ...(reads.length > 0 ? { reads } : {}),
        ...evidenceOf(said),
        targets: cellsOf(marks),
        marks,
      },
    };
  }

  /** Push a firing's steps, the later legs continuing the first, and play each
   * on the working board. */
  private take(f: Firing): void {
    this.lastTaken = f;
    this.stepsOf(f).forEach(({ step, apply }, i) => {
      if (i > 0) step.continuesPrevious = true;
      this.plan.steps.push(step);
      apply();
    });
  }

  private clear(marks: readonly Mark[]): void {
    const { grid, pencil, w } = this.plan;
    for (const m of marks) pencil[m.y * w + m.x] &= ~valueBit(m.n);
    if (this.plan.autoPlace !== true) return;
    for (const m of marks) {
      const i = m.y * w + m.x;
      const left = pencil[i];
      if (grid[i] === 0 && left !== 0 && (left & (left - 1)) === 0)
        this.placeOnBoard({ x: m.x, y: m.y, n: valuesIn(left)[0] });
    }
  }

  /** Write a placement to the working board and strike its value from the cells
   * it reaches: silently under auto-pencil, whose move does the same on the
   * real board, and otherwise as a leg continuing the placement's journey, so
   * the player is taught the cull they must make by hand. */
  private placeOne({ x, y, n }: Mark): void {
    const { plan } = this;
    const { grid, pencil, w } = plan;
    grid[y * w + x] = n;
    pencil[y * w + x] = 0;
    const dup = regionDuplicateMarks(
      { grid, pencil, w },
      { x, y, n },
      plan.reach(y * w + x, n),
    );
    this.clear(dup);
    if (plan.autoClean || dup.length === 0) return;
    const step = this.strikeStep(dup, { kind: "dup", n, px: x, py: y });
    step.continuesPrevious = true;
    plan.steps.push(step);
  }

  /** Write a placement, and each cell its move writes with it
   * (`alsoPlaces`), to the working board, each with its cull. */
  private placeOnBoard(m: Mark): void {
    const { grid, w } = this.plan;
    this.placeOne(m);
    for (const [p, n] of this.plan.alsoPlaces(m.y * w + m.x, m.n))
      if (grid[p] === 0) this.placeOne({ x: p % w, y: Math.floor(p / w), n });
  }
}
