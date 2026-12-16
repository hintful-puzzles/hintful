/**
 * The hint of a board of numbers that keeps notes (`play.notes`): the shared
 * candidate walk (`engine/hint/candidate-plan.ts`), built from the compiled
 * module, so a born game writes none of what a hand-written one's
 * `buildSteps` does (`docs/hints-candidates.md` § "What every game does").
 * The walk reads the player's notes where the mistake check vouches for them,
 * its rungs are the ladder's techniques run on those notes, and its steps
 * set and strike notes as the player does.
 *
 * Its regions are the space's units, its rows and columns, its diagonals and
 * the blocks of the partition among them, and the parts of each dealt
 * partition the rules hold distinct (`distinctParts`), a region holding every
 * value its cells' domains hold where they hold as many as it has cells (a
 * `zoning` area of N squares holds 1 to N). Its singles are the walk's own, so the
 * techniques placed as `one.cell` and `one.place` are none of its rungs. The
 * library's strikes are worded by the library (`hint-text.ts`'s Latin words),
 * a firing one leg over the cells with notes written and a leg each over
 * those without (`byWrittenCell`), and so are the description's own, unless
 * their words are one cell's or one value's; where a placed value rules itself out of
 * more than its row and column, the description words how far
 * (`WALK_STEPS`).
 */

import type { Game, HintStep } from "../contract/game.ts";
import { CELL, type Narration, type Sentence } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import {
  type CandidateHighlights,
  type CandidatePlanPrefs,
  type CandidatePrefsUi,
  candidateHint,
  keepCandidateHintTrack,
  type Mark,
  NOTES_RUNGS,
  refreshCandidateHintStep,
  valuesOf,
} from "../hint/candidate-hint.ts";
import { candidateJudge, type RungNames } from "../hint/candidate-judge.ts";
import {
  type Firing,
  type NotesLadder,
  type PlanRung,
  runCandidatePlan,
  strikesOf,
  techniqueRung,
} from "../hint/candidate-plan.ts";
import { candidateConclusions, type LatinVocab } from "../hint/hint-text.ts";
import type { GenericLatinReason } from "../hint/latin-hint.ts";
import {
  byCell,
  byWrittenCell,
  LIBRARY_STRIKES,
  latinStrikeRungs,
} from "../hint/latin-notes.ts";
import { type Clauses, statedParts, statedSentence } from "../hint/stated.ts";
import type { StepTable, StepType } from "../hint/step-voice.ts";
import { CellMarks } from "../solve/cell-marks.ts";
import { type GridSpace, PLACE } from "../solve/describe-runtime.ts";
import type { Firing as LadderFiring, Said } from "../solve/ladder-runtime.ts";
import {
  type FillBoard,
  type LadderedFillModule,
  listOf,
  notesDealtFull,
  spaceOf,
  writesRows,
} from "./board.ts";
import { type FillRegion, regionsOf } from "./candidate-regions.ts";
import {
  lastWords,
  noteWords,
  partWords,
  placeWords,
  singleReason,
  strikeWords,
  vocabOf,
  walkWords,
} from "./candidate-words.ts";
import { pressTrack } from "./cycles.ts";
import { wholeWrites } from "./edit.ts";
import { emptyOf } from "./glyphs.ts";
import {
  type FillMove,
  fillCandidateMoves,
  isCandidateMove,
  reachOf,
} from "./notes.ts";
import { recordPoint } from "./record-list.ts";
import { slotPoint } from "./slots.ts";
import { capsOf, ladderOf } from "./solving.ts";
import { marginPoint, marginSidesOf } from "./value-margin.ts";
import { walkRungsOf, walkStepsOf } from "./walk-steps.ts";

/** What a step of the candidate walk marks: the shared highlights. */
export type CandidateFillHint = CandidateHighlights;

/** What the walk reads of a compiled module beside its ladder. */
export interface CandidateFillModule<C> extends LadderedFillModule<C> {
  /** What a player calls each rung, which Check & save names a move by. */
  readonly NAMES?: Readonly<Record<string, string>>;
  readonly WORDS?: {
    readonly cell?: string;
    readonly value?: string;
    /** How a wing's ends share a unit with the cell it strikes. */
    readonly alongside?: string;
    /** The verb a square takes a value by, where it is not "be". */
    readonly be?: string;
    /** What a struck value is called where its word is no numeral. */
    readonly note?: string;
  };
  /** Every kind of step the description's own techniques say: an id, or
   * `id.arm` where an arm splits its steps. */
  readonly SAYS_KINDS?: readonly string[];
  /** The words each of the description's own techniques states, by kind. */
  readonly STATED?: Readonly<
    Record<
      string,
      { readonly step?: readonly Clauses[]; readonly fact?: readonly Clauses[] }
    >
  >;
  /** The description's `steps`, among them the walk's it words. Their terms
   * are each step's own, which no one type over every step admits. */
  readonly STEPS?: StepTable<Readonly<Record<string, UntypedStep>>>;
  /** The dealt partitions whose parts hold no value twice. */
  readonly distinctParts?: readonly string[];
  /** The kinds drawn off the grid, where a step that names one of their
   * clues marks it: at slots, and at lines one a value. */
  readonly slotClues?: readonly (keyof C)[];
  readonly valueMargins?: readonly (keyof C)[];
}

/** A step of the description's whose terms and marks are not known here. */
interface UntypedStep extends StepType {
  readonly terms: never;
  readonly marks: never;
}

/** Whether a placed value on a board of `units` rules itself out of its row
 * and column alone, which the walk says in its own words; elsewhere the
 * description words how far (`WALK_STEPS`). */
const rowsAndCols = (units: readonly string[]): boolean =>
  units.length > 0 && units.every((u) => u === "rows" || u === "cols" || u === "lines");

/** The kinds of rule whose firings are the walk's own singles. */
const WALKS: ReadonlySet<string> = new Set(["one.cell", "one.place"]);

/** A firing's strikes a leg a value, from every cell it strikes it in. */
function byValue(marks: readonly Mark[]): Mark[][] {
  const out = new Map<number, Mark[]>();
  for (const m of marks) out.set(m.n, [...(out.get(m.n) ?? []), m]);
  return [...out.values()];
}

/** Why a technique of the description's own struck or placed: its rung, the
 * technique's id or the arm that held, and what it states: a strike's look,
 * or a placement's sentence, a journey's later leg saying its `again`; and
 * the cells whose notes it reasons from that its words do not outline, its
 * `reads` mark (`zoning`'s starved area), which the walk notes first. */
interface OwnReason {
  readonly kind: string;
  readonly premise?: Narration;
  /** Why the strike's sentence runs long, as its wording says (`long:`). */
  readonly long?: string;
  readonly say?: (later: boolean) => Sentence;
  readonly reads?: readonly Point[];
}

/** Why a step of the walk is forced: the library's reasons, or the
 * description's own. */
export type Reason = GenericLatinReason | OwnReason;

/** What a firing of a technique that states its words says: its terms and
 * marks, which wording held where it has several, and what each fact has of
 * its own where it words each. */
interface StatedSays {
  /** The arm that held, where the technique's steps are split by one. */
  readonly arm?: string;
  readonly terms: Readonly<Record<string, unknown>>;
  readonly marks?: Readonly<Record<string, readonly number[]>>;
  readonly wording?: number;
  readonly facts?: readonly {
    /** Which of the fact's wordings held, where it has several. */
    readonly wording?: number;
    readonly terms: Readonly<Record<string, unknown>>;
  }[];
}

/** The candidate walk's hint hooks, which `fillGame` takes for a board that
 * keeps notes. */
export type CandidateFillHooks<C, Ui> = Pick<
  NonNullable<
    Game<
      unknown,
      FillBoard<C>,
      FillMove,
      Ui,
      unknown,
      unknown,
      CandidateFillHint
    >["hint"]
  >,
  "plan" | "judgeMove" | "keepTrack" | "refreshStep" | "rungs"
>;

/** A stated clause's `{unit}`: the board's unit holding every cell of
 * `cells`, by its noun, a row and a column before a box (`box`, the
 * partition's name) and a diagonal. */
function unitName(sp: GridSpace, box: string, cells: readonly number[]): string {
  const holds = (lines: readonly number[]): boolean =>
    lines.some((L) => cells.every((c) => sp.lineCells[L].includes(c)));
  if (holds(sp.rows)) return "row";
  if (holds(sp.cols)) return "column";
  if (holds(sp.boxes)) return box;
  if (holds(sp.diagonals)) return "diagonal";
  throw new Error("stated clause: {unit} names cells no one unit holds");
}

/** What the candidate walk of a module's boards reads beside its boards. */
export interface CandidateCx<C> {
  readonly module: CandidateFillModule<C>;
  readonly tierOf: (board: FillBoard<C>) => number;
  /** The description's own techniques that are steps, by id. */
  readonly own: readonly string[];
  readonly dealtFull: boolean;
  /** The steps the description words for the walk, where it words them all. */
  readonly walkSteps: NonNullable<CandidateFillModule<C>["STEPS"]> | null;
  readonly isOwn: (r: Reason) => r is OwnReason;
}

/**
 * The candidate walk of `module`'s boards. `tierOf` is a board's tier, past
 * which the hint teaches nothing, as the ladder that graded it ran nothing
 * past it; `uiOf` is the `Ui` a fresh game starts with, whose reading a hint
 * asked for with none is walked under.
 */
export function candidateFill<C, Ui extends CandidatePrefsUi>(
  module: CandidateFillModule<C>,
  tierOf: (board: FillBoard<C>) => number,
  uiOf: (board: FillBoard<C>) => Ui,
): CandidateFillHooks<C, Ui> {
  const { cx, ownKinds, libraryKinds, walkRungs } = candidateCx(module, tierOf);
  const buildSteps = (board: FillBoard<C>, prefs: CandidatePlanPrefs) =>
    candidateSteps(cx, board, prefs);
  const names = (module.NAMES ?? {}) as RungNames<string>;
  return {
    plan: (board, _aux, ui) => candidateHint(board, ui ?? uiOf(board), buildSteps),
    judgeMove: (before, after, ui) =>
      candidateJudge(before, after, ui ?? uiOf(before), buildSteps, names),
    keepTrack: (m, step, board) => {
      // A press placing a value round its cycle, on a board of cycles.
      const target = step.move;
      const pressed =
        isCandidateMove(m) || !isCandidateMove(target) || target.type !== "set"
          ? null
          : pressTrack(module, board, m, target);
      return (
        pressed ??
        keepCandidateHintTrack(
          m,
          step,
          board.pencil ?? [],
          board.w,
          fillCandidateMoves(board.w),
        )
      );
    },
    refreshStep: (step, board) =>
      refreshCandidateHintStep(
        step,
        board.values,
        board.pencil ?? [],
        board.w,
        fillCandidateMoves(board.w),
      ),
    rungs: [
      // Full notes are never unnoted, and their walk sets nothing up.
      ...(cx.dealtFull ? [] : NOTES_RUNGS),
      ...walkRungs,
      ...libraryKinds,
      ...ownKinds,
    ],
  };
}

/** The context of `module`'s walk, and the rungs its steps are named by;
 * refusing a module whose walk or steps it cannot word. */
function candidateCx<C>(
  module: CandidateFillModule<C>,
  tierOf: (board: FillBoard<C>) => number,
) {
  // The description's own techniques, beside the library's, each worded by
  // what it states (`ownLegs`). A step's rung is the arm that held where
  // arms split it, each named for one of its rungs, else its one rung (Keen's
  // `cageEasy` is a `cage`), else its id: what the names say a step by.
  // A technique concluding a truth alone (Crossing's run that reads no
  // number) can only find the marks inconsistent, places and strikes
  // nothing, and so is never a step.
  const own = module.ladder
    .filter(
      (e) =>
        !e.id.startsWith("latin.") &&
        !WALKS.has(module.techniques[e.id]?.kind ?? "") &&
        module.techniques[e.id]?.check !== true,
    )
    .map((e) => e.id);
  const steps = module.STEPS;
  // Notes dealt full are never set up, and the walk has no step about a cell
  // with none.
  const dealtFull = notesDealtFull(module);
  const walkSteps = Object.keys(walkStepsOf(dealtFull)).every(
    (id) => steps !== undefined && Object.hasOwn(steps, id),
  )
    ? (steps ?? {})
    : null;
  if (
    walkSteps === null &&
    (!rowsAndCols(module.units) || (module.distinctParts?.length ?? 0) > 0)
  )
    throw new Error(
      "a board of notes in more than rows and columns words the walk's steps (`WALK_STEPS`)",
    );
  const kindsOf = (id: string): string[] => {
    const arms = (module.SAYS_KINDS ?? [])
      .filter((k) => k.startsWith(`${id}.`))
      .map((k) => k.slice(id.length + 1));
    return arms.length > 0 ? arms : [module.techniques[id]?.rung ?? id];
  };
  const ownKinds = [...new Set(own.flatMap(kindsOf))];
  // The rungs of the library's strikes the ladder places.
  const libraryKinds = [
    ...new Set(
      module.ladder.flatMap((e) => {
        const kind = LIBRARY_STRIKES[e.id];
        return kind === undefined ? [] : [kind];
      }),
    ),
  ];
  const walkRungs = walkRungsOf(module);
  // Check & save names a move by its rung, and a judged move by the rung that
  // makes it: every one but the walk's setup, which deduces nothing.
  for (const kind of new Set([...ownKinds, ...walkRungs, ...libraryKinds]))
    if (module.NAMES !== undefined && !Object.hasOwn(module.NAMES, kind))
      throw new Error(`a step of ${kind}, which the description names nothing`);
  const ownSet = new Set(ownKinds);
  const cx: CandidateCx<C> = {
    module,
    tierOf,
    own,
    dealtFull,
    walkSteps,
    isOwn: (r: Reason): r is OwnReason => ownSet.has(r.kind),
  };
  return { cx, ownKinds, libraryKinds, walkRungs };
}

/** A firing of one of the description's own techniques, on a board, as its
 * legs are worded. */
type OwnFiring<C> = ReturnType<typeof ownFiring<C>>;
/**
 * A firing of the description's own technique `id` as legs, as the walk makes
 * moves: a placement each, the later legs of the journey saying their
 * `again`; or the strikes, those from cells whose notes are `written` as one
 * leg and each other cell's its own, as the library's are (`byWrittenCell`);
 * a cell each where its words are one cell's (`byCell`), or a value each
 * where the technique says so (`byValue`, Towers' heights). Each is worded by
 * what the technique states, of the fact its first move is where it words
 * each fact, else of its step: a strike by its look, the walk saying what the
 * leg strikes. A look may name the leg's cells (`{ring}`) and the values it
 * strikes (`{struck}`).
 */
function ownLegs<C>(
  module: CandidateFillModule<C>,
  id: string,
  f: LadderFiring,
  on: { readonly sp: GridSpace; readonly board: FillBoard<C> },
  written: ArrayLike<number>,
): Firing<FillMove, CandidateFillHint, Reason> {
  const o = ownFiring(module, id, f, on);
  const places = placingLegs(o);
  if (places.length > 0) {
    for (let k = 0; k < f.facts.length; k += 3)
      if (f.facts[k] !== PLACE) throw new Error(`${o.kind} both places and strikes`);
    if (o.split?.whole !== true) return places;
    // One step placing them all, its words its first fact's with every square
    // ringed.
    const all = places.map((leg) => leg.place);
    const { clauses, context } = o.wordsOf(0, all);
    return [
      {
        places: all,
        reason: {
          kind: o.kind,
          say: (later) => statedSentence(clauses, { ...context, later }),
        },
        ...(o.reads === undefined ? {} : { reads: o.reads }),
      },
    ];
  }
  return strikeLegs(o, written);
}

/** Firing `f` of technique `id` on `board`: the rung its steps are named by,
 * the cells its `reads` mark, and `wordsOf`, the clauses fact `k` is worded
 * by and what they are rendered against with the leg's cells `ring`. */
function ownFiring<C>(
  module: CandidateFillModule<C>,
  id: string,
  f: LadderFiring,
  { sp, board }: { readonly sp: GridSpace; readonly board: FillBoard<C> },
) {
  const { w } = sp;
  const vocab = vocabOf(module, board);
  const { says } = f.reasons[0] as Said<unknown, StatedSays>;
  const kind = says.arm ?? module.techniques[id]?.rung ?? id;
  const stated = module.STATED?.[says.arm === undefined ? id : `${id}.${says.arm}`];
  const at = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const { marks, termAt } = ownMarks(module, id, says, { sp, board });
  const wordsOf = (k: number, ring: readonly Point[]) => {
    const fact = says.facts?.[k];
    const clauses =
      fact === undefined
        ? stated?.step?.[says.wording ?? 0]
        : stated?.fact?.[fact.wording ?? 0];
    if (clauses === undefined) throw new Error(`${kind} states no words`);
    return {
      clauses,
      context: {
        kind: CELL,
        at,
        termAt,
        ring: ring.map(({ x, y }) => ({ x, y })),
        marks,
        terms: { ...says.terms, ...fact?.terms },
        value: vocab.value,
        noun: vocab.cell,
        valueNoun: vocab.noun,
        ...(vocab.be === undefined ? {} : { be: vocab.be }),
        unit: (els: readonly Point[]) =>
          unitName(
            sp,
            module.boxes?.name ?? "area",
            els.map((p) => p.y * w + p.x),
          ),
      },
    };
  };
  return {
    module,
    board,
    f,
    w,
    kind,
    split: module.techniques[id],
    at,
    reads: marks["reads"] as readonly Point[] | undefined,
    wordsOf,
  };
}

/** The points a firing of technique `id` marks, by role, and where each of
 * its terms that names a slot or a clue is drawn. */
function ownMarks<C>(
  module: CandidateFillModule<C>,
  id: string,
  says: StatedSays,
  { sp, board }: { readonly sp: GridSpace; readonly board: FillBoard<C> },
) {
  const { w, h } = sp;
  const at = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const clueRoles = module.techniques[id]?.clueMarks ?? {};
  // A clue is marked where it is drawn: a slot's a step beyond its line's
  // end, a line's one a value in the margin before its start, a clue at the
  // board's beneath the grid, and any other's at its cell.
  const clueSquare = (clueKind: string, k: number): Point => {
    if (module.deal?.universes[clueKind] === "board") return recordPoint(h, k);
    const place = listOf(board.dealt, clueKind as keyof C).at[k];
    if (module.valueMargins?.includes(clueKind as keyof C) === true) {
      const p = marginPoint(w, h, marginSidesOf(module, board), place);
      if (p === null) throw new Error(`hint: a ${clueKind} clue drawn nowhere marked`);
      return p;
    }
    if (module.slotClues?.includes(clueKind as keyof C) === true)
      return slotPoint(w, h, place);
    return at(place);
  };
  const marks = Object.fromEntries(
    Object.entries(says.marks ?? {}).map(([role, els]) => {
      const kind = clueRoles[role];
      return [role, els.map(kind === undefined ? at : (k) => clueSquare(kind, k))];
    }),
  );
  const termAt = Object.fromEntries([
    ...(module.techniques[id]?.slotTerms ?? []).map((name) => [
      name,
      (s: number) => slotPoint(w, h, s),
    ]),
    ...Object.entries(module.techniques[id]?.clueTerms ?? {}).map(
      ([name, clueKind]) => [name, (k: number) => clueSquare(clueKind, k)],
    ),
  ]);
  return { marks, termAt };
}

/** A leg for each cell the firing places, worded by its fact. */
function placingLegs<C>(o: OwnFiring<C>) {
  const { f, kind, reads } = o;
  const placed = new Set<number>();
  const legs: Extract<
    Firing<FillMove, CandidateFillHint, Reason>[number],
    { place: Mark }
  >[] = [];
  for (let k = 0; k < f.facts.length; k += 3) {
    if (f.facts[k] !== PLACE) continue;
    // A row's fact and a column's may both place one cell.
    const c = f.facts[k + 1];
    if (placed.has(c)) continue;
    placed.add(c);
    // A part played whole has its other squares written by this one, so a
    // later fact placing one of them is no leg of its own.
    for (const [p] of wholeWrites(o.module, o.board, c, f.facts[k + 2])) placed.add(p);
    const place = { ...o.at(c), n: f.facts[k + 2] };
    const { clauses, context } = o.wordsOf(k / 3, [place]);
    legs.push({
      place,
      reason: {
        kind,
        say: (later) => statedSentence(clauses, { ...context, later }),
      },
      ...(reads === undefined ? {} : { reads }),
    });
  }
  return legs;
}

/** The legs of a firing that strikes, each worded by its look. */
function strikeLegs<C>(
  o: OwnFiring<C>,
  written: ArrayLike<number>,
): Firing<FillMove, CandidateFillHint, Reason> {
  const { kind, reads, split, w } = o;
  const strikes = strikesOf(o.f, w);
  const legs =
    split?.byValue === true
      ? byValue(strikes)
      : split?.byCell === true
        ? byCell(strikes)
        : byWrittenCell(strikes, written, w);
  return legs.map((strike) => {
    const { clauses, context } = o.wordsOf(strikes.indexOf(strike[0]), strike);
    const { look } = statedParts(clauses, { ...context, struck: valuesOf(strike) });
    if (look === undefined) throw new Error(`${kind} states no look to strike by`);
    return {
      strike,
      reason: {
        kind,
        premise: look,
        ...(clauses.long === undefined ? {} : { long: clauses.long }),
        ...(reads === undefined ? {} : { reads }),
      },
    };
  });
}

/** The ladder the walk of `board` runs, and the notes it walks from. */
function notesLadder<C>(
  { module, tierOf }: CandidateCx<C>,
  board: FillBoard<C>,
  {
    sp,
    grid,
    repeat,
  }: { readonly sp: GridSpace; readonly grid: Uint8Array; readonly repeat: Repeat<C> },
): NotesLadder {
  let domain = 0;
  for (const c of sp.cells) domain |= module.domainOf(sp, board.dealt, c);
  const ladder = ladderOf(module, board);
  return {
    ladder,
    caps: capsOf(module, tierOf(board)),
    marks: () => {
      const m = new CellMarks(sp, domain, grid.slice(), repeat);
      m.placing = ladder.placing;
      m.striking = ladder.striking;
      return m;
    },
    enc: { values: 31 - Math.clz32(domain) },
  };
}

/** The words the walk of a board says its steps in: the board's vocabulary,
 * and those the description states. */
export interface WalkVoice<C> {
  readonly vocab: LatinVocab;
  readonly words: ReturnType<typeof walkWords<C>>;
  readonly last: ReturnType<typeof lastWords<C>>;
  readonly partSingle: ReturnType<typeof partWords<C>>;
  /** The partitions whose parts hold no value twice. */
  readonly parts: ReadonlySet<string>;
}

/** The steps of the candidate walk of `board`. */
function candidateSteps<C>(
  cx: CandidateCx<C>,
  board: FillBoard<C>,
  { autoClean, reading, judging }: CandidatePlanPrefs,
): HintStep<FillMove, CandidateFillHint, string>[] {
  const { module } = cx;
  const sp = spaceOf(module, board);
  const w = board.w;
  const grid = Uint8Array.from(board.values);
  // A placed cell's notes are nothing the walk reads.
  const pencil = Int32Array.from(board.pencil ?? grid, (p, c) => (grid[c] ? 0 : p));
  const repeat = module.repeatOf?.(sp, board.dealt) ?? null;
  const on = notesLadder(cx, board, { sp, grid, repeat });
  const empty = emptyOf(module, sp, board.dealt);
  const out: HintStep<FillMove, CandidateFillHint, PlanRung<Reason>>[] = [];
  const regions = regionsOf(module, board, sp);
  const voice: WalkVoice<C> = {
    vocab: vocabOf(module, board),
    words: walkWords(cx, board),
    last: lastWords(module, board),
    partSingle: partWords(module, board),
    parts: new Set(module.distinctParts ?? []),
  };
  runCandidatePlan<FillMove, CandidateFillHint, Reason, FillRegion>({
    w,
    steps: out,
    grid,
    pencil,
    enc: { values: on.enc.values, all: (c) => module.domainOf(sp, board.dealt, c) },
    moves: fillCandidateMoves(w),
    reach: reachOf(module, board, grid),
    alsoPlaces: (c, n) => wholeWrites(module, board, c, n),
    // The empty square is placed by the description's techniques, which say
    // why a square is empty; a single would call it a value.
    ...(empty === null ? {} : { placeable: (m: Mark) => m.n !== empty }),
    ...(writesRows(module) ? { places: false as const, searching: true as const } : {}),
    // Full notes strike a placed value as it is placed, as auto-pencil does
    // (`notes.ts`'s `settleFullNotes`).
    autoClean: autoClean || module.play?.fullNotes === true,
    // And place a square's last value as it is left one.
    ...(module.play?.fullNotes === true ? { autoPlace: true } : {}),
    reading,
    ...(judging === undefined ? {} : { judging }),
    label: "fill candidate plan",
    regionsOf: (x, y) => regions[y * w + x],
    singleReason: (n, why) => singleReason(n, why, w),
    placeWords: (m, reason, continues) =>
      placeWords(cx, voice, w, { m, reason, continues }),
    strikeWords: (marks, reason) =>
      strikeWords(cx, voice, { w, pencil, repeat }, { marks, reason }),
    conclude: candidateConclusions({
      value: voice.vocab.value,
      cell: voice.vocab.cell,
      ...(voice.vocab.article === undefined ? {} : { article: voice.vocab.article }),
      ...(voice.vocab.be === undefined ? {} : { be: voice.vocab.be }),
      ...(module.WORDS?.note === undefined ? {} : { note: module.WORDS.note }),
    }),
    notes: noteWords(voice),
    // The description's own techniques first: it states them for its clues,
    // which a player reads before a set or a wing. One that places reading no
    // notes is offered before they are set up.
    rungs: [
      // A technique a variation adds is in the ladder of a board with it on.
      ...cx.own
        .filter((id) => on.ladder.entries.some((e) => e.id === id))
        .map((id) =>
          techniqueRung<FillMove, CandidateFillHint, Reason>(
            on,
            id,
            (f, _shown, written) => ownLegs(module, id, f, { sp, board }, written),
            { leads: module.techniques[id]?.leads === true },
          ),
        ),
      ...latinStrikeRungs<FillMove, CandidateFillHint, Reason, CellMarks>(
        on,
        w,
        (marks, written) => byWrittenCell(marks, written, w),
      ),
    ],
  });
  return out;
}

/** The value a unit may hold more than once, where the board has one. */
export type Repeat<C> = ReturnType<
  NonNullable<CandidateFillModule<C>["repeatOf"]>
> | null;

export type PlanOf = Parameters<
  typeof runCandidatePlan<FillMove, CandidateFillHint, Reason, FillRegion>
>[0];
