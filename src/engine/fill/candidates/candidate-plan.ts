/**
 * The candidate-elimination hint *plan*: what every pencil-notes game's
 * `buildSteps` hands the walk, and the call that walks it.
 *
 * A game hands {@link runCandidatePlan} what is its own — its regions, its
 * words for a placement and a strike, and its rungs, which run its ladder's
 * techniques on the notes ({@link techniqueRung}) — and the walk does the
 * rest: the naked and hidden singles, populate and the obvious clean, the
 * row/column cull after each placement, the journey flags, and each next
 * firing taken through a `HintFrontier`. See docs/hints-candidates.md
 * § "What every game does".
 *
 * **A firing is data.** A rung returns firings as lists of legs (a placement
 * or a strike), and the walk turns each leg into the step the player is shown. The frontier reads a firing's premise off
 * those same steps (`area ∪ hatch ∪ reads ∪ targets`), so what the plan
 * continues from can never differ from what the steps carry.
 */

import type { HintStep } from "../../contract/game.ts";
import type { Sentence } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { servedPlan } from "../../hint/serving.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { STRIKE } from "../../solve/describe-runtime.ts";
import {
  admits,
  type Caps,
  type Ladder,
  type Firing as LadderFiring,
  techniqueFirings,
} from "../../solve/ladder-runtime.ts";
import type { Among } from "../../solve/ladder-walk.ts";
import type { Reason } from "../candidates.ts";
import type { FillMove } from "../notes.ts";
import type {
  CandidateHighlights,
  CandidateReading,
  FullNotes,
  Mark,
  PlanJudging,
  Reach,
} from "./candidate-hint.ts";
import type { FillRegion } from "./candidate-regions.ts";
import { type CandidateTaken, CandidateWalk } from "./candidate-walk.ts";
import type { Conclusions, Premise } from "./hint-text.ts";
import type { SingleWhy, WholeRegion } from "./latin-hint.ts";

/** One leg of a firing: one step the player is shown. A `place` leg's
 * `reads` is premise the walk knows and the game's words do not.
 * A `places` leg places several values as one step, one move making them all
 * (a number written whole along its run), and is worded as one placement:
 * its words are its first mark's. */
export type Leg =
  | { place: Mark; reason: Reason; reads?: readonly Point[] }
  | { places: readonly Mark[]; reason: Reason; reads?: readonly Point[] }
  | { strike: readonly Mark[]; reason: Reason };

/** One firing: its legs in order, read and played as one journey. */
export type Firing = readonly Leg[];

/** What a rung is told each time it is asked. */
export interface RungContext {
  /** Every earlier rung came up empty this time: where a technique the solver
   * reaches only once those before it are spent may fire
   * ({@link techniqueRung}). */
  nothingEarlier: boolean;
  /** Whether the notes have been set up: penciled in and cleaned under the
   * `populate` reading, cleaned under the `implicit` one. */
  populated: boolean;
  /** Every blank cell's candidates as the player reads them: its notes, and
   * under the implicit reading (or before a populate) what its regions leave a
   * cell with none (`impliedNotes`). */
  shown: ArrayLike<number>;
  /** Every blank cell's notes as written on the walk's board: 0 where none
   * are, whatever `shown` reads there. */
  written: ArrayLike<number>;
  /** Whether a firing continues the plan's latest steps, as the frontier
   * judges it: what a rung that waits its turn may still offer early. */
  continues: (f: Firing) => boolean;
}

/** One rung of a plan's ladder: the firings of one kind it could take now. */
export type CandidateRung = (ctx: RungContext) => readonly Firing[];

/** A game's ladder, as a plan that deduces from the notes runs its
 * techniques: on fresh marks over the working grid, each blank cell's
 * candidates the notes the walk shows. */
export interface NotesLadder {
  ladder: Ladder<CellMarks>;
  /** Marks over the walk's working grid; their candidates are set here. */
  marks: () => CellMarks;
  /** The board's caps: a technique the solver would not run at them offers
   * nothing, so a board's hint teaches no technique past its tier (Keen's
   * `cageEasy` runs only at Easy), however well it would continue the work in
   * hand ({@link techniqueRung}). */
  caps: Caps;
}

/**
 * A rung offering every firing technique `id` of the game's ladder makes on
 * the notes the walk shows, each as the legs `legs` makes of it. The mistake check vouches for the notes
 * (docs/hints-candidates.md § "Deduce from the notes when the mistake check
 * vouches for them"), so a step is the solver's technique by construction.
 *
 * It reads the notes, so it waits for the setup (`populated`). Any technique
 * but the ladder's first waits for every earlier rung to come up empty, as
 * the solver reaches it only once those before it are spent: by tier alone,
 * Abcd's `runs`, as easy as its single, would crowd the singles out.
 *
 * While it waits it still offers a firing that continues the plan's latest
 * steps (`continues`), beside the singles, whatever its tier: the frontier
 * still takes a continuing single first, so all it gives up is a single
 * elsewhere. Waiting outright, a plan leaves the work in hand for a single
 * elsewhere and comes back: a seventh of Adjacent's jumps passed over a bar
 * step that continued, and an eighth of Towers' over a clue's strike, at
 * its singles' tier.
 * A technique past the board's `caps` offers nothing.
 *
 * A technique that `leads` places, and is the game's signature step, so it
 * waits for neither: it is offered from the note-free opening on, beside the
 * singles, wherever the board supports it (docs/hints-candidates.md
 * § "Placements lead when the deductions are placements"; Group's
 * associativity and identity).
 */
export function techniqueRung(
  on: NotesLadder,
  id: string,
  legs: (f: LadderFiring, written: ArrayLike<number>) => Firing,
  { leads = false }: { leads?: boolean } = {},
): CandidateRung {
  const entries = on.ladder.entries;
  const at = entries.findIndex((e) => e.id === id);
  if (at < 0) throw new Error(`no technique ${id} in the ladder`);
  if (!admits(entries[at], on.caps)) return () => [];
  const last = at > 0 && !leads;
  return ({ populated, nothingEarlier, shown, written, continues }) => {
    if (!populated && !leads) return [];
    const waits = last && !nothingEarlier;
    const m = on.marks();
    for (let i = 0; i < m.cands.length; i++)
      m.cands[i] = m.grid[i] ? 1 << m.grid[i] : shown[i];
    const out: Firing[] = [];
    for (const f of techniqueFirings(on.ladder, id, m)) {
      const legged = legs(f, written);
      if (!waits || continues(legged)) out.push(legged);
    }
    return out;
  };
}

/** A firing's facts as the marks it strikes, on a board `w` cells wide, for a
 * technique that only strikes. */
export function strikesOf(f: LadderFiring, w: number): Mark[] {
  const out: Mark[] = [];
  for (let k = 0; k < f.facts.length; k += 3) {
    if (f.facts[k] !== STRIKE) throw new Error("a firing that does more than strike");
    const c = f.facts[k + 1];
    out.push({ x: c % w, y: (c / w) | 0, n: f.facts[k + 2] });
  }
  return out;
}

/** A candidate-elimination game's plan, as {@link runCandidatePlan} walks it.
 *
 * What a step says is all its game gives of it: the walk adds the move, the
 * `targets` (the cells the move acts on) and the `marks`, so none of those can
 * disagree with the move, and it reads the `area` and `hatch` off the words:
 * the cells they outline, and the line or region they stripe
 * (`hint-words.ts`). A step cannot draw evidence its sentence does not name.
 *
 * The cells whose candidates a step rests on beyond the ones it outlines are
 * its reason's `reads`: a cage deduction stripes its cage, since the sentence
 * names the cage, yet what it concludes depends on what every cell of it can
 * still be. The walk treats them as premise: the frontier continues from them,
 * and under the implicit reading their notes go on the board first. They ride
 * on the step's highlights (`CandidateHighlights.reads`) as data; nothing
 * draws them. */
export interface CandidatePlan {
  /** The board's row stride; its height is read off `grid`. */
  w: number;
  /** The steps the plan pushes to. */
  steps: HintStep<FillMove, CandidateHighlights>[];
  /** The working board, advanced as the plan is built: 0 = empty. */
  grid: Uint8Array | Int8Array;
  /** The working notes, value `n` at bit `n`. */
  pencil: Int32Array;
  /** Every note a blank cell could carry. */
  full: FullNotes;
  /** The auto-pencil preference: a placement's cull is silent rather than taught. */
  autoClean: boolean;
  /** A strike that leaves an empty cell one value places it, unsaid, as the
   * board does when its notes are kept full (`engine/fill/notes.ts`'s
   * `settleFullNotes`): no later step places what is already placed. */
  autoPlace?: boolean;
  /** `false` where the player never places a value (a board of written rows,
   * whose notes are all the walk writes): no single is offered, and a strike
   * leaving a cell one value is a strike. */
  places?: false;
  /** Set where the hint also searches (a board of written rows, which ends
   * by suggesting one): a forced step then says its rivals are lost. */
  searching?: true;
  /** Where the walk judges a move rather than writes a hint
   * (`candidate-hint.ts`'s `CandidatePlanPrefs`). */
  judging?: PlanJudging;
  /** How a blank cell with no notes reads ({@link CandidateReading}). Under
   * `implicit` there is no populate: a firing first writes the notes of every
   * blank, note-less cell it strikes or outlines as evidence, one leg each, and
   * a single needs no notes at all. */
  reading: CandidateReading;
  /** A cell's regions, in narration preference order. A hidden single is
   * read in the ones that hold every value. */
  regionsOf: (x: number, y: number) => readonly FillRegion[];
  /** The other cells a value placed at cell `c` writes with it, each with
   * its value: a part played whole (Magnets' tile), whose move writes them
   * too. Each is placed on the working board as the move places it, its own
   * cull taught after the placement's. */
  alsoPlaces: (c: number, n: number) => readonly (readonly [number, number])[];
  /** The cells a value rules itself out of, by the value (a Seismic 3 reaches
   * three cells along its row and column). The placement cull, the obvious
   * clean and a note-less cell's implied candidates all read it. */
  reach: Reach;
  /** The reason a single the board shows narrates as. */
  singleReason: (n: number, why: SingleWhy<WholeRegion<FillRegion>>) => Reason;
  /** A placement's words; `continues` is true on a journey's later legs. */
  placeWords: (m: Mark, reason: Reason, continues: boolean) => Sentence;
  /** What a strike says before its ending, which is the plan's `conclude` and
   * never the game's to write: a technique's, or a placement's cull. */
  strikeWords: (marks: readonly Mark[], reason: Reason) => Premise;
  /** How a strike's sentence ends, by the move its step makes. Under the
   * implicit reading a strike from one cell with no notes is not a strike at
   * all: its step writes the values left, or places the one left. */
  conclude: Conclusions;
  /** The words of the setup: pencil everything in, then clear the obvious;
   * and of a note leg under the implicit reading, which writes `values` into
   * the note-less `cell` (`every` when its regions rule nothing out yet). */
  notes: {
    populate: string;
    /** Words over the notes the clean strikes, which it rings. */
    cleanObvious: (marks: readonly Mark[]) => Sentence;
    note: (cell: Point, values: number[], every: boolean) => Sentence;
  };
  /** The game's rungs, tried after the singles, in the note-free opening too. */
  rungs: readonly CandidateRung[];
  /** Whether a single the notes show, naked or hidden, is one the plan places:
   * the empty square of a board whose lines hold it more than once is the
   * game's own techniques' to place. Default: all of them. */
  placeable?: (m: Mark) => boolean;
}

/**
 * Walk a candidate plan: from the working board, take the note-free firings
 * while the notes are being set up, then every rung, until the board is
 * finished or nothing fires. The ladder is the singles, then the game's
 * rungs; which firing is taken is the `HintFrontier`'s choice, so a plan continues from its latest
 * steps where it can and otherwise follows the ladder. Of what it finds, the plan
 * is the placements and the strikes they rest on (`hint/serving.ts`).
 */
export function runCandidatePlan(plan: CandidatePlan): void {
  if (plan.judging !== undefined) {
    new CandidateWalk(plan).run();
    return;
  }
  const { steps, grid, pencil } = plan;
  // The rungs read the working board where it stands, so each walk is
  // from the same arrays, put back as they were.
  const began = { grid: grid.slice(), pencil: pencil.slice() };
  const on = new CandidateWalk(plan).replayed();
  const served = servedPlan((among?: Among<CandidateTaken>) => {
    steps.length = 0;
    grid.set(began.grid);
    pencil.set(began.pencil);
    const { taken } = new CandidateWalk(plan, among).served();
    return { taken, steps: steps.slice() };
  }, on);
  steps.splice(0, steps.length, ...served.steps);
}
