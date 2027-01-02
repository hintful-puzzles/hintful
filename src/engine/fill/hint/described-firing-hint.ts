/**
 * A described game's hint where a step is a firing: one step decides every
 * square the firing does, and the player makes them one at a time, so the step
 * shrinks in place to what is left (`hint-track.ts`).
 *
 * What a firing's placing techniques decide on their own (the water a boat
 * drags along) is read off the marks across the firing; the step shows and
 * makes it with the firing's squares, and says nothing of it.
 *
 * A game supplies what only it knows: its state as the description's marks, a
 * fact as the target its highlights hold and the move that makes some of them,
 * and the words: its module's `STATED`, the clauses its description states.
 * Nothing here is about a puzzle.
 *
 * A fact is a placement of a value on an element of the answer: a square, or
 * where the spec's `elements` says, another element named by a point (an edge
 * by its half-grid point). A board whose step is made from what its facts did
 * to its spans' counts is built in `fill/spans/hint.ts`.
 */

import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
  MoveVerdict,
  RulesOut,
} from "../../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../../contract/hint-refusal.ts";
import { changedCells, trackTargets } from "../../contract/hint-track.ts";
import {
  CELL,
  type MarkKind,
  type Noun,
  type Sentence,
} from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import {
  type Claim,
  type Judging,
  judgeWalked,
  type MovedFact,
} from "../../hint/move-judge.ts";
import { claimRelation, judgeRivals } from "../../hint/rival-judging.ts";
import { servedPlan, type WalkedFiring, type WalkedSteps } from "../../hint/serving.ts";
import { type Clauses, type StatedKinds, statedSentence } from "../../hint/stated.ts";
import type { PairIndex } from "../../render/piece.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { MARK, PLACE, STRIKE_EDGE } from "../../solve/describe-runtime.ts";
import { type Caps, type LadderEntry, TIERS } from "../../solve/ladder-runtime.ts";
import {
  type Along,
  cellsOfFacts,
  ladderWalk,
  type Taken,
} from "../../solve/ladder-walk.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import type { FillBoard } from "../board.ts";
import type { FillMove } from "../notes.ts";
import { carrier } from "./carried.ts";
import { DEFAULT_PLAN, premiseOf, spokenOf, techniqueOf } from "./described-hint.ts";
import { type DescribedRulesOut, describedRulesOut } from "./described-rules-out.ts";
import { type Ties, tieWalk } from "./tie-steps.ts";

/** The hint, by name, for its step budget and its errors. */
const NAME = "fill hint";

/** A forced step's relation in a searching hint: its one rival, lost. */
const forced = claimRelation(judgeRivals([null], 0, () => "lost").claim);

/** A square a step decides, and the value it asks; or, as a `mark`, the
 * element it asks the square's mark to name. On an answer on the edges, the
 * point is the edge's half-grid point (`edge-target.ts`). */
export interface FillTarget extends Point {
  readonly value: number;
  readonly mark?: true;
  /** The edit's field an extra's mark is written in, on the side the point is
   * on (`ExtraPart.asks`). */
  readonly field?: string;
}

/** What a step's highlights hold: the squares it decides, each with the value
 * it asks, and the squares drawn apart from the outline. */
export interface FiringFillHint {
  targets: FillTarget[];
  strand: Point[];
}

/** What a firing says, as the compiled module types it for a technique: its
 * terms and the cells it marks by role, and the arm that held where it has
 * arms. */
interface SaysOf {
  arm?: string;
  /** The wording that held, where the technique states several. */
  wording?: number;
  terms: object;
  marks: SaidMarks;
  /** What each square the firing decides has of its own (`says.fact`), by
   * fact, in the order of the firing's facts. */
  facts?: readonly { terms: object; marks: SaidMarks; wording?: number }[];
}

interface SaidMarks {
  outline?: readonly number[];
  stripes?: readonly number[];
  strand?: readonly number[];
  reads?: readonly number[];
}

type Step = HintStep<FillMove, FiringFillHint, string>;

/** What the fill walk tells the hint of a board. */
export interface FiringHintSpec {
  /** What to walk: the state as the description's marks, and the ladder with
   * no technique above tier `cap`; `null` where the marks clash. Where marks
   * are read at a glance (`glance.ts`), the walk brings them up to what the
   * board shows before each firing (`settle`, false where the board
   * contradicts itself), goes on from what a firing `writes` beside its cells, and
   * names a firing by its technique's `name`. Where `reads` is given, it
   * says what a firing reads in place of its premise's cells, in the
   * elements `writes` names (the numbers of the lines a player follows). */
  walk(
    state: FillBoard,
    cap: number,
  ): {
    marks: CellMarks;
    entries: readonly LadderEntry[];
    settle?(marks: CellMarks): boolean;
    writes?(taken: Taken): readonly number[];
    reads?(taken: Taken): readonly number[];
    name?(technique: string): string;
    /** The board as the walk has it, where its firings read squares the
     * player's has yet to show (a square the plan has opened): what a step's
     * words say a square shows is read of it. */
    shown?(): FillBoard;
  } | null;
  /** Where a firing that decides several things is several steps, the groups
   * of its targets, in the order made: each later one continues the first and
   * is said as a later leg. A board opened a square at a time marks and opens
   * in moves of their own. */
  split?(targets: readonly FillTarget[], state: FillBoard): FillTarget[][];
  /** Whether the marks already are the answer: a plan ends there, though the
   * ladder may still have a mark to make (a link Tents' answer does not
   * need). */
  done?(state: FillBoard, marks: CellMarks): boolean;
  /** The walk begins at the lowest tier that solves the board and goes up a
   * tier only where one has nothing to say, so a hint teaches what the board
   * needs and does not move as the player plays. Without it every tier is
   * open. */
  tiers?: { lowest(state: FillBoard): number; count: number };
  /** The caps the ladder runs at for tier `cap`, where the game grades on
   * scales besides its tiers; the tiers alone at `cap` where left out. */
  caps?(cap: number): Caps;
  /** The techniques whose step is made for each square the firing decides
   * (`says.shown: each`): the compiled module's `SAYS_EACH`. */
  each?: readonly string[];
  /** The terms of each technique's firing that are words the board spells,
   * the compiled module's `SAYS_SPELLS`: a step's reference, which the game's
   * reference aid marks, is them, by the aid's lowercase keys. */
  spells?: Readonly<Record<string, readonly string[]>>;
  /** Of those, the techniques whose steps after the first continue it
   * (`continuesPrevious`), and are said as a later leg (`later`): the compiled
   * module's `SAYS_LEGS`. */
  legs?: readonly string[];
  /** Whether the squares a firing's placing techniques decide are shown and
   * made with it. `false` where they are what the board already shows: a bulb
   * lights its lines, and a player does not cross each. Default `true`. */
  consequences?: boolean;
  /** Set where the hint also searches (a probed board's): a forced step then
   * says its rivals are lost, as the firing's conclusion is what refuting
   * every other value leaves. */
  searching?: true;
  /** What the rules carry on from the lines a firing draws (`carried.ts`):
   * the value that is a line, and by each carrying technique's id what a step
   * that carries its lines adds to its move, in the order said. */
  carries?: {
    line: number;
    clauses: Readonly<Record<string, string>>;
  };
  /** Where a decided fact is a relation between two things a step rings
   * apart (a link, by the arrow it leaves and the square it reaches): each
   * sort's kind, and the points of each a step's targets ring, which a
   * sentence names `{ring <sort>: …}`. */
  ringSorts?: {
    readonly kinds: Readonly<Record<string, MarkKind<Point>>>;
    of(
      targets: readonly FillTarget[],
      state: FillBoard,
    ): Readonly<Record<string, readonly Point[]>>;
  };
  /** The description's `rulesOut`, the compiled module's `RULES_OUT`: the
   * game then has `Game.rulesOut` from the hooks, built from the same walk
   * (`described-rules-out.ts`). */
  rulesOut?: DescribedRulesOut;
  /** Where the answer's elements are not the board's squares (an answer on
   * the edges): the point a target names element `e` by, the element at a
   * target's point, and the kind and noun its ring is drawn and said on,
   * keyed by that point. The marks the step reasons from stay squares. */
  elements?: AnswerElements;
  /** Where a role marks elements of several sorts, each a set by its sort's
   * name (`outline: { center: … }`), the point each sort's element is drawn
   * at and the kind it is drawn on, by the sort's name; a role of one set
   * marks squares. */
  sorts?: Readonly<Record<string, MarkedSort>>;
  /** Whether making `target` makes some of the answer, and not a note beside
   * it: a value an open element does not read as already. A plan shows a step
   * that makes none only where a later one that does rests on it
   * (`hint/serving.ts`). */
  builds(state: FillBoard, target: FillTarget): boolean;
  /** Whether the values `grid` decide a fact they hold no mark for, as the
   * board reads them, for Check & save's verdict: an open edge inside a
   * region the walls close off, which no technique opens. */
  holds?(state: FillBoard, grid: CellMarks["grid"], fact: MovedFact): boolean;
  /** Whether placing `fact` on the values `grid`, by a firing that leaves
   * the values `after`, tells the player nothing the board does not show: an
   * open edge inside a region the walls close off, or an edge ruled out beside a value the firing lays alone. A
   * firing that decides only such facts is no step, though its facts are the
   * ladder's. */
  unseen?(
    state: FillBoard,
    grid: CellMarks["grid"],
    fact: MovedFact,
    after: CellMarks["grid"],
  ): boolean;
  /** Whether element `e`, changed by a move that left `after`, was only
   * cleared by it, so the change is not the player's to judge a step by. */
  cleared?(after: FillBoard, e: number): boolean;
  /** Whether element `e`, changed by `move`, was changed by the board and not
   * by the player: a link it makes itself, or the one a new link takes the
   * place of. */
  byBoard?(before: FillBoard, after: FillBoard, e: number, move: FillMove): boolean;
  /** What a firing decided on the values `before`, as the targets the player
   * makes of it, where those are marks beside the elements it decides. */
  recast?(
    state: FillBoard,
    before: CellMarks["grid"],
    decided: readonly FillTarget[],
  ): FillTarget[];
  /** What a move that made the facts `moved` may be read as claiming
   * ({@link judgeWalked}). */
  claims?(
    before: FillBoard,
    after: FillBoard,
    moved: readonly MovedFact[],
  ): readonly Claim[];
  /** How many elements the answer has. */
  size(state: FillBoard): number;
  /** The value an element holds as the description reads it, 0 for none. */
  valueAt(state: FillBoard, e: number): number;
  /** The state after a move. */
  execute(state: FillBoard, move: FillMove): FillBoard;
  /** The move that makes these targets (`state` for a game whose move names a
   * cell by its place in a board of a width). */
  move(targets: readonly FillTarget[], state: FillBoard): FillMove;
  /** Where a firing's `MARK` facts are steps too (a link the player draws), how
   * the board holds them: a mark fact as a target, made beside the firing's
   * squares, the element a cell's mark names (`-1` none), and a mark target as
   * its `{ring mark}` reference draws it. A firing that only marks is then a
   * step of its own. */
  marks?: {
    target(at: Point, element: number): FillTarget;
    isMark(target: FillTarget): boolean;
    markAt(state: FillBoard, cell: number): number;
    ring: {
      kind: MarkKind<unknown>;
      of(target: FillTarget, state: FillBoard): unknown;
    };
  };
  /** Where the player marks squares beside the elements (`play.squares`): the
   * element and value a firing's strike of `value` from square `square`'s mark
   * decides, on the values `grid` it leaves, or `null` where it decides
   * nothing the board does not already show. */
  struck?(
    state: FillBoard,
    grid: CellMarks["grid"],
    square: number,
    value: number,
  ): { readonly element: number; readonly value: number } | null;
  /** Where a firing may tie two squares (`play.tie`): the tie is a step of
   * its own, shown only before a step that cites it (`tie-steps.ts`). Its
   * sentence marks the tie it asks as `{ring mark}`, and a sentence that
   * cites ties marks their sides by their sort, `edge`. */
  ties?: Ties;
  /** Each kind of step's words as the description states them: the compiled
   * module's `STATED`. */
  stated?: StatedKinds;
  /** What a square shows, for a stated clause's `{each}` and `{shown}`: its
   * number, or its name where the board draws more than one. */
  shows?(state: FillBoard, at: Point): number | string;
  /** The member of the two-state pair a number term names, for a stated
   * clause's `{piece term}`. */
  piece?(n: number): PairIndex;
  /** A number term as the board draws it; its numeral where absent. */
  value?(n: number, state: FillBoard): string;
}

/** How the elements of one sort a role marks are drawn
 * (`FiringHintParts.sorts`): at a point, on a kind. */
export interface MarkedSort {
  at(state: FillBoard, element: number): Point;
  readonly kind: MarkKind<Point>;
}

/** Role `role`'s elements `r`, as a step states them: a set of squares,
 * added to `squares`; or sets by sort's name, each drawn by its sort
 * (`sortOf`) and added to `bySort` under the role and the sort. `where`
 * names the step for a sort no part of the game can draw. */
function addRole(
  { squares, bySort }: { squares: Set<number>; bySort: Map<string, Point[]> },
  role: string,
  r: unknown,
  sortOf: (sort: string) => MarkedSort | null,
  state: FillBoard,
  where: string,
): void {
  if (r === undefined) return;
  if (Array.isArray(r)) {
    for (const c of r as readonly number[]) squares.add(c);
    return;
  }
  for (const [sort, es] of Object.entries(
    r as Readonly<Record<string, readonly number[]>>,
  )) {
    const drawn = sortOf(sort);
    if (drawn === null)
      throw new Error(`${where} ${role} ${sort}, a sort it cannot draw`);
    const key = `${role} ${sort}`;
    bySort.set(key, [...(bySort.get(key) ?? []), ...es.map((e) => drawn.at(state, e))]);
  }
}

/** The cells `after` holds a value in that `before` held none in. */
function placedSince(before: ArrayLike<number>, after: ArrayLike<number>): number[] {
  const cells: number[] = [];
  for (let c = 0; c < after.length; c++)
    if (before[c] === 0 && after[c] !== 0) cells.push(c);
  return cells;
}

/** The squares role `role` marks across `marks`, the firing's own and each of
 * the step's squares'; what it marks of other sorts is added to `bySort`. */
function squaresOfRole(
  role: "outline" | "stripes" | "strand",
  marks: ReadonlyArray<SaidMarks | null>,
  bySort: Map<string, Point[]>,
  sortOf: (sort: string) => MarkedSort | null,
  state: FillBoard,
  where: string,
): number[] {
  const out = new Set<number>();
  const into = { squares: out, bySort };
  for (const m of marks) addRole(into, role, m?.[role], sortOf, state, where);
  return [...out];
}

/**
 * The clauses a step's sentence is stated in, at wording `at`: a kind states
 * its step, or what each square it decides has of its own (a fact), which only
 * a step for `squares` one square can speak. `where` names the step.
 */
function clausesOf(
  stated: {
    readonly step?: readonly Clauses[];
    readonly fact?: readonly Clauses[];
  } | null,
  at: { readonly step: number; readonly fact: number },
  squares: number,
  where: string,
): Clauses {
  if (stated?.fact !== undefined && squares !== 1)
    throw new Error(`${where} states its facts, so its step is for one square (each)`);
  const clauses = stated?.step?.[at.step] ?? stated?.fact?.[at.fact];
  if (clauses === undefined) throw new Error(`${where} is not stated`);
  return clauses;
}

/** Role `role` as a step's words take it: its `squares`, or where it marks
 * sorts besides (`bySort`), a set of each by the sort's name, the squares
 * as `cell`. */
function roleBySort(
  bySort: ReadonlyMap<string, readonly Point[]>,
  role: string,
  squares: readonly Point[],
): readonly Point[] | Readonly<Record<string, readonly Point[]>> {
  const sorted = [...bySort].filter(([k]) => k.startsWith(`${role} `));
  if (sorted.length === 0) return squares;
  return Object.fromEntries([
    ...(squares.length === 0 ? [] : [["cell", squares] as const]),
    ...sorted.map(([k, ps]) => [k.slice(role.length + 1), ps] as const),
  ]);
}

/** An answer's elements by the points its targets name them by, where they
 * are not the board's squares (`FiringHintSpec.elements`). */
interface AnswerElements {
  point(state: FillBoard, e: number): Point;
  index(state: FillBoard, at: Point): number;
  readonly ringKind: MarkKind<FillTarget>;
  /** What a ring's `{noun}` calls the elements a step rings. */
  ringNoun(state: FillBoard, rung: readonly Point[]): Noun;
}

/** The part of a game's hint (`Game.hint`) its description builds: the game
 * spreads it and adds what only it knows, its marks and its targets. */
export interface FiringHintParts {
  plan(state: FillBoard): HintResult<FillMove, FiringFillHint, string>;
  /** What Check & save says of the last move. */
  judgeMove(before: FillBoard, after: FillBoard): MoveVerdict | null;
  /** Judges a move against a step of any kind: the kind is no part of it. */
  keepTrack(m: FillMove, step: Step, state: FillBoard): HintTrackVerdict;
  /** A step the player has already made some of (undo and redo move the board
   * under a shown step) is shown for what is left, or `null` where nothing is. */
  refreshStep(step: Step, state: FillBoard): Step | null;
}

/** What a game takes from its description: its hint's part, and what a
 * placement rules out where the spec has the description's. */
export interface DescribedFiringHint {
  hint: FiringHintParts;
  rulesOut?: RulesOut<FillBoard, FillMove>;
}

/** A line of squares by its noun, for a stated clause's `{unit}`. */
const lineName = (els: readonly Point[]): string =>
  els[0]?.y === els[1]?.y ? "row" : "column";

/** A target as the bare point it names. */
const bare = (t: Point): Point => ({ x: t.x, y: t.y });

/** The ladder's walk of `state` at tier `cap`, aimed at the judged move's
 * facts and traced where `judging` is given; `null` where the description
 * cannot walk the state. */
function ladderWalkOf(
  spec: Pick<FiringHintSpec, "walk" | "caps">,
  state: FillBoard,
  cap: number,
  { judging, along }: { judging: Judging | null; along?: Along<Taken> },
) {
  const walked = spec.walk(state, cap);
  if (walked === null) return null;
  const { marks: m, entries, writes } = walked;
  m.budget = stepBudget(NAME);
  const caps = spec.caps?.(cap) ?? { [TIERS]: cap };
  const read = walked.reads ?? ((f: Taken): number[] => premiseOf(m, f));
  const walk = ladderWalk(m, entries, caps, read, {
    ...(writes === undefined ? {} : { writes }),
    ...(judging ? { aim: judging.aim } : {}),
    ...(along === undefined ? {} : { along }),
  });
  if (judging)
    judging.traced = walk.trace(() => {
      const again = spec.walk(state, cap)?.marks ?? m;
      again.budget = stepBudget(NAME);
      return again;
    });
  return { walked, walk, caps };
}

/** A firing the walk took, with the board as it found it. */
interface Taking {
  readonly f: Taken;
  readonly before: CellMarks["grid"];
  readonly markedBefore: ArrayLike<number> | null;
  readonly carry: (() => ReadonlyMap<string, readonly number[]>) | null;
}

/** What each square a firing decides has of its own, by square. */
type Own = Map<number, { terms: object; marks: SaidMarks; wording?: number }>;

/** The walk of one board, as `FiringHintSpec.walk` gives it. */
type Walked = NonNullable<ReturnType<FiringHintSpec["walk"]>>;

/** What every part of a firing hint reads off its spec: the spec, and what
 * is derived from it once. */
interface FiringCx {
  readonly spec: FiringHintSpec;
  readonly stated: NonNullable<FiringHintSpec["stated"]>;
  readonly isMark: (t: FillTarget) => boolean;
  readonly isTie: (t: FillTarget) => boolean;
  /** Whether making a target makes some of the answer: a mark or a tie is a
   * note beside it. */
  readonly builds: (state: FillBoard, t: FillTarget) => boolean;
  /** The kind each sort a role may mark is drawn on, for the words. */
  readonly sortKinds: { readonly kinds: Readonly<Record<string, MarkKind<Point>>> };
}

/** A walk of the ladder from one state, as its firings' steps read it. */
interface Walking {
  readonly state: FillBoard;
  readonly walked: Walked;
  readonly m: CellMarks;
  readonly pointOf: (c: number) => Point;
  readonly elementAt: (e: number) => Point;
  readonly index: (t: Point) => number;
  /** The squares a step reasons from are kept apart from the elements it
   * decides only where those are squares too. */
  readonly squaresOf: (es: Iterable<number>) => Set<number>;
  readonly tieSteps: ReturnType<typeof tieWalk> | null;
  readonly judging: Judging | null;
}

/** A firing that says something, and what its steps share. */
interface Firing {
  readonly at: Walking;
  readonly f: Taken;
  readonly before: CellMarks["grid"];
  readonly says: SaysOf;
  readonly technique: string;
  readonly kind: string;
  readonly own: Own;
  readonly tied: number | null;
  /** The squares its placing techniques went on to decide. */
  readonly followed: readonly FillTarget[];
  readonly followedCells: Set<number>;
  /** The lines each carried clause runs along. */
  readonly carried: ReadonlyMap<string, readonly number[]>;
  /** Whether it makes a step for each square it decides. */
  readonly each: boolean;
  /** Whether its steps after its first continue it. */
  readonly continued: boolean;
}

/** One step's squares and marks: those it decides and sets, and the squares
 * its technique outlines, hatches and draws apart. */
interface StepLook {
  readonly leg: number;
  readonly cells: readonly FillTarget[];
  readonly squares: readonly number[];
  readonly outline: readonly number[];
  readonly stripes: readonly number[];
  readonly strand: readonly number[];
  readonly bySort: Map<string, Point[]>;
  /** A step for one square reads that square's own terms, whether the fact or
   * the step states the clauses (Clusters' `own`). */
  readonly ownFact: ReturnType<Own["get"]>;
}

/** The hooks of a game whose hint is its ladder's firings, a step each. */
export function describedFiringHint(spec: FiringHintSpec): DescribedFiringHint {
  const cx = firingCx(spec);
  const { rulesOut } = spec;
  const described: FiringHintParts = {
    plan: (state) => hintOf(cx, state),
    judgeMove: (before, after) => judgeMoveOf(cx, before, after),
    keepTrack: (m, step, state) => keepTrackOf(cx, m, step, state),
    refreshStep: (step, state) => refreshStepOf(cx, step, state),
  };
  return {
    hint: described,
    ...(rulesOut === undefined ? {} : { rulesOut: describedRulesOut(rulesOut, spec) }),
  };
}

/** The context of `spec`'s hint. */
function firingCx(spec: FiringHintSpec): FiringCx {
  const { marks, ties } = spec;
  const isMark = (t: FillTarget): boolean => marks?.isMark(t) === true;
  const isTie = (t: FillTarget): boolean => ties?.isTie(t) === true;
  return {
    spec,
    stated: spec.stated ?? {},
    isMark,
    isTie,
    builds: (state, t) => !isMark(t) && !isTie(t) && spec.builds(state, t),
    sortKinds: {
      kinds: {
        ...Object.fromEntries(
          Object.entries(spec.sorts ?? {}).map(([k, v]) => [k, v.kind]),
        ),
        ...spec.ringSorts?.kinds,
      },
    },
  };
}

/** The element a target names: a square by its point, unless the answer's
 * elements are named otherwise. A mark is a square's. */
function elementOf(
  spec: Pick<FiringHintSpec, "elements">,
  t: Point,
  state: FillBoard,
): number {
  return spec.elements?.index(state, t) ?? t.y * state.w + t.x;
}

// What a step asks is followed by slot: an element's value at its index, a
// square's mark past every element, and then each edge's tie.

/** The first tie's slot. */
function tieSlot({ spec }: FiringCx, state: FillBoard): number {
  return spec.size(state) * (spec.marks ? 2 : 1);
}

/** How many slots a step's asks are followed in. */
function slots(cx: FiringCx, state: FillBoard): number {
  return tieSlot(cx, state) + (cx.spec.ties?.edges(state) ?? 0);
}

/** The slot a target asks for. */
function slotOf(cx: FiringCx, t: FillTarget, state: FillBoard): number {
  const { spec } = cx;
  return cx.isMark(t)
    ? t.y * state.w + t.x + spec.size(state)
    : spec.ties && cx.isTie(t)
      ? tieSlot(cx, state) + spec.ties.edgeAt(state, t)
      : elementOf(spec, t, state);
}

/** What slot `s` of `state` holds. */
function slotValue(cx: FiringCx, state: FillBoard, s: number): number {
  const { spec } = cx;
  const n = spec.size(state);
  if (s < n) return spec.valueAt(state, s);
  const tie = s - tieSlot(cx, state);
  if (tie >= 0) return spec.ties?.held(state, tie) ? 1 : 0;
  return spec.marks?.markAt(state, s - n) ?? -1;
}

/** Whether placing a value on the values `before` of `state` changes nothing
 * the board draws (`unseen`), or `null` where the game says none does. */
function unseenOn(
  { unseen }: Pick<FiringHintSpec, "unseen">,
  state: FillBoard,
  before: CellMarks["grid"],
  after: CellMarks["grid"],
): ((c: number, n: number) => boolean) | null {
  return unseen === undefined
    ? null
    : (c, n) => unseen(state, before, { kind: PLACE, at: c, value: n }, after);
}

/** Whether the board a firing leaves, `after`, shows the value its placements
 * brought element `c`, so that no step asks for it: the inside of a region the
 * firing's last wall closes off. */
function shownBy(
  spec: Pick<FiringHintSpec, "unseen">,
  state: FillBoard,
  after: CellMarks["grid"],
  c: number,
): boolean {
  const without = after.slice();
  without[c] = 0;
  return unseenOn(spec, state, without, after)?.(c, after[c]) === true;
}

/** The targets of each step a firing makes: one a target where it says each,
 * else one for all, and none where it decides nothing to show. */
function stepGroups(
  { split }: Pick<FiringHintSpec, "split">,
  decided: FillTarget[],
  followed: readonly FillTarget[],
  each: boolean,
  state: FillBoard,
): FillTarget[][] {
  return each
    ? decided.map((t) => [t])
    : decided.length + followed.length === 0
      ? []
      : (split?.(decided, state) ?? [decided]);
}

/** Whether a firing's steps after its first continue it. */
function continues(
  spec: Pick<FiringHintSpec, "legs" | "split">,
  technique: string,
): boolean {
  return spec.legs?.includes(technique) === true || spec.split !== undefined;
}

/** A ring of the answer's own elements keeps the value it asks, which its
 * mark draws inside it. */
function ringed(elements: unknown, t: Point): Point {
  return elements === undefined ? bare(t) : t;
}

/** What a step ringing `asked` rings each by. Squares asked to be of two values
 * wear rings the board draws apart, by the value each asks
 * (`HintPass.askedPieces`), which its element then carries. */
function ringOf(
  { elements }: Pick<FiringHintSpec, "elements">,
  asked: readonly FillTarget[],
): (t: Point) => Point {
  const both = new Set(asked.map((t) => t.value)).size > 1;
  return (t) => (both ? t : ringed(elements, t));
}

/** What a walk of `state` reads as it goes: the board's points and elements,
 * the ties' own walk, and what a firing carries. */
function walkingAt(
  { spec }: FiringCx,
  walked: Walked,
  caps: Parameters<typeof ladderWalk>[2],
  at: { readonly state: FillBoard; readonly judging: Judging | null },
) {
  const { state, judging } = at;
  const { elements, ties } = spec;
  const { marks: m, entries } = walked;
  const { w } = state;
  const pointOf = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const tieSteps = ties && tieWalk(ties, state, m);
  const carrying =
    spec.carries === undefined
      ? undefined
      : carrier(m, entries, caps, Object.keys(spec.carries.clauses), spec.carries.line);
  const walking: Walking = {
    state,
    walked,
    m,
    pointOf,
    elementAt: (e) => elements?.point(state, e) ?? pointOf(e),
    index: (t) => elementOf(spec, t, state),
    squaresOf: (es) => new Set(elements === undefined ? es : []),
    tieSteps: tieSteps ?? null,
    judging,
  };
  return { at: walking, tieSteps, carrying };
}

/** Whether a walk that has made `fired` firings of its plan goes on: to the
 * facts judged, through all there is to choose `among`, or to the plan's length
 * and past it to the first step that builds some of the answer, as what it has
 * found by then serves nothing. */
function goesOn(
  { spec }: FiringCx,
  { state, m, fired }: { state: FillBoard; m: CellMarks; fired: number },
  {
    taken,
    judging,
    along,
  }: {
    taken: readonly WalkedFiring<Taken>[];
    judging?: Judging;
    along?: Along<Taken>;
  },
): boolean {
  if (judging) return !judging.done(m);
  if (along !== undefined) return true;
  const short = fired < DEFAULT_PLAN || !taken.some((t) => t.is === "builds");
  return short && !spec.done?.(state, m);
}

/** What a firing that `made` these steps is to the player. */
function shownAs(
  cx: FiringCx,
  state: FillBoard,
  made: readonly Step[],
): WalkedFiring<Taken>["is"] {
  if (made.length === 0) return "unshown";
  const builds = made.some((s) =>
    s.highlights?.targets.some((t) => cx.builds(state, t)),
  );
  return builds ? "builds" : "note";
}

/** The steps of the firings the ladder makes from `state` at tier `cap`.
 * Judging a move, the walk is aimed at its facts and runs until `judging`
 * says they are made, past the plan's length. */
function stepsAt(
  cx: FiringCx,
  state: FillBoard,
  cap: number,
  { judging, along }: { judging?: Judging; along?: Along<Taken> } = {},
): WalkedSteps<Step, Taken> {
  const { spec } = cx;
  const started = ladderWalkOf(spec, state, cap, { judging: judging ?? null, along });
  if (started === null) return { steps: [], taken: [] };
  const { walked, walk, caps } = started;
  const { marks: m, settle } = walked;
  const { at, tieSteps, carrying } = walkingAt(cx, walked, caps, {
    state,
    judging: judging ?? null,
  });
  const steps: Step[] = [];
  const taken: WalkedFiring<Taken>[] = [];
  const going = { taken, judging, along };
  for (let fired = 0; goesOn(cx, { state, m, fired }, going); ) {
    if (settle?.(m) === false) break;
    // What the board shows may hold a fact before the next firing does.
    if (judging?.done(m)) break;
    const before = m.grid.slice();
    tieSteps?.before();
    const markedBefore = spec.marks === undefined ? null : m.marked.slice();
    const known = walk.graph.facts.length;
    const firstStep = steps.length;
    const carry = carrying?.() ?? null;
    const f = walk.next();
    if (f === null || f === "contradiction") break;
    if (silent(f, walk.graph, known, judging)) {
      taken.push({ firing: f, is: "unshown" });
      continue;
    }
    const taking = { f, before, markedBefore, carry };
    const { technique, tied, made } = firingSteps(cx, at, taking, steps);
    taken.push({ firing: f, is: shownAs(cx, state, made) });
    // The plan's length is its steps: a firing that asks for nothing, all it
    // decides being what the board already shows, is none of it, and nor is
    // a tie.
    if (tied === null && steps.length > firstStep) fired++;
    judging?.took(
      walk.graph,
      known,
      walked.name?.(technique) ?? f.entry.name,
      steps.length > firstStep || tied !== null,
    );
  }
  return { steps: tieSteps?.plan(steps) ?? steps, taken };
}

/** The plan from `state` at tier `cap`: the walk's steps that bring the player
 * closer to the answer, each said of the board the ones before it leave. */
function planAt(cx: FiringCx, state: FillBoard, cap: number): Step[] {
  const { spec } = cx;
  // Each walk settles its own marks, so a trial's are read as the walk's are
  // where it begins.
  const walks = new WeakMap<CellMarks, NonNullable<Walked>>();
  const of = (trial: CellMarks) =>
    need(walks.get(trial), "the walk of a trial's marks");
  const fresh = (): CellMarks => {
    const walked = need(spec.walk(state, cap), "the walk a plan is made from");
    walked.marks.budget = stepBudget(NAME);
    walks.set(walked.marks, walked);
    return walked.marks;
  };
  const started = spec.walk(state, cap);
  if (started === null) return [];
  const { marks: m } = started;
  const { steps } = servedPlan(
    (along?: Along<Taken>) => stepsAt(cx, state, cap, { along }),
    {
      fresh,
      // As the walk does before each firing: a square proved safe is opened, and
      // the next firing reads what it shows.
      ...(started.settle === undefined
        ? {}
        : {
            between: (trial: CellMarks) => void of(trial).settle?.(trial),
            entryOn: (trial: CellMarks, { entry }: Taken) =>
              need(
                of(trial).entries.find(({ id }) => id === entry.id),
                "the technique of a trial",
              ),
          }),
      rank: ({ entry }) => entry.tier,
      reads: (firing) => {
        const reads = new Set(premiseOf(m, firing));
        return (...fact) => cellsOfFacts(m, fact).some((c) => reads.has(c));
      },
    },
  );
  return spec.recast === undefined ? steps : asMade(cx, state, steps);
}

/** `steps` as the boards they are made on leave them: a mark beside the elements
 * may bring some that a later step asks for (the walls round a closed region). */
function asMade(cx: FiringCx, state: FillBoard, steps: readonly Step[]): Step[] {
  let board = state;
  return steps.flatMap((planned) => {
    const step = refreshStepOf(cx, planned, board);
    if (step === null) return [];
    board = cx.spec.execute(board, step.move);
    return [step];
  });
}

/** Whether firing `f` says nothing: it only rules a value out where the board
 * shows no such thing, made, never a step, and none of the plan's. */
function silent(
  f: Taken,
  graph: Parameters<Judging["took"]>[0],
  known: number,
  judging?: Judging,
): boolean {
  if (spokenOf<SaysOf>(f)?.says !== undefined) return false;
  judging?.took(graph, known, f.entry.name, false);
  return true;
}

/** What a firing's placements bring beside what it decides: the elements placed
 * since `before`, but those `seen` already and those the board then shows, and
 * only the `carried` lines where a step says none of its consequences. */
function followedBy(
  spec: FiringHintSpec,
  { state, m, elementAt }: Walking,
  {
    before,
    seen,
    carried,
  }: {
    before: CellMarks["grid"];
    seen: ReadonlySet<number>;
    carried: ReadonlyMap<string, readonly number[]>;
  },
): FillTarget[] {
  const lines = new Set([...carried.values()].flat());
  return placedSince(before, m.grid)
    .filter(
      (c) =>
        (spec.consequences !== false || lines.has(c)) &&
        !seen.has(c) &&
        !shownBy(spec, state, m.grid, c),
    )
    .map((c) => ({ ...elementAt(c), value: m.grid[c] }));
}

/** Push the steps of firing `f` onto `steps`: one for the firing, or one for
 * each group of the squares it decides. */
function firingSteps(
  cx: FiringCx,
  at: Walking,
  { f, before, markedBefore, carry }: Taking,
  steps: Step[],
): { technique: string; tied: number | null; made: Step[] } {
  const { spec } = cx;
  const { state, m, index, squaresOf } = at;
  const { says } = spokenOf<SaysOf>(f);
  // An ask's firing is its glance technique's.
  const technique = techniqueOf(f);
  const kind = says.arm === undefined ? technique : `${technique}.${says.arm}`;
  const unseen = unseenOn(spec, state, before, m.grid);
  const { decided, seen, own } = askedBy(spec, at, {
    facts: f.facts,
    says,
    before,
    markedBefore,
    unseen,
  });
  const tied = at.tieSteps?.tied(f.facts) ?? null;
  if (tied !== null) askTie(spec, decided, state, tied, kind);
  // A firing that asks for nothing the board shows carries nothing: its step
  // would ring none of its own, and the lines stay the ladder's.
  const carried =
    (decided.length > 0 ? carry?.() : null) ?? new Map<string, readonly number[]>();
  const followed = followedBy(spec, at, { before, seen, carried });
  // A step for the firing, or one for each square it decides, which is then
  // the only square the evidence is taken less.
  const each = spec.each?.includes(technique) === true;
  const firing: Firing = {
    at,
    f,
    before,
    says,
    technique,
    kind,
    own,
    tied,
    followed,
    followedCells: squaresOf(followed.map(index)),
    carried,
    each,
    // A judged move quotes one step alone, so every leg is said as a first.
    continued: !at.judging && continues(spec, technique),
  };
  const made = [...stepGroups(spec, decided, followed, each, state).entries()].map(
    ([leg, group]) => groupSteps(cx, firing, { group, leg }, steps),
  );
  return { technique, tied, made };
}

/** Push the step for `group` of a firing's squares, its `leg`th, and give it. */
function groupSteps(
  cx: FiringCx,
  firing: Firing,
  { group, leg }: { readonly group: FillTarget[]; readonly leg: number },
  steps: Step[],
): Step {
  const { spec } = cx;
  const { at, says, kind, followed, tied, before } = firing;
  const targets = [...group, ...followed];
  const look = stepLook(cx, firing, group, leg);
  const step: Step = {
    rung: kind,
    ...stepWords(cx, firing, look, group),
    highlights: { targets, strand: look.strand.map(at.pointOf) },
    ...spelled(spec, firing),
    move: spec.move(targets, at.state),
    ...(firing.continued && leg > 0 ? { continuesPrevious: true } : {}),
  };
  if (at.tieSteps === null) steps.push(step);
  else at.tieSteps.take(steps, step, tied, says, before);
  return step;
}

/** A step's words, and its explanation, their text. */
function stepWords(
  cx: FiringCx,
  firing: Firing,
  look: StepLook,
  group: readonly FillTarget[],
): { explanation: string; words: Sentence } {
  const { says, kind } = firing;
  // The squares it decides, and apart from them the marks it sets.
  const setMarks = group.filter((t) => cx.isMark(t) || cx.isTie(t));
  const clauses = clausesOf(
    cx.stated[kind] ?? null,
    { step: says.wording ?? 0, fact: look.ownFact?.wording ?? 0 },
    look.cells.length,
    `${NAME}: ${kind}`,
  );
  const words = statedWords(cx, firing, look, { setMarks, clauses });
  return { explanation: words.text, words };
}

/** A step's reference: the terms of its firing the board spells, where its
 * technique has any. */
function spelled(
  spec: FiringHintSpec,
  { technique, says }: Firing,
): { reference?: string[] } {
  const reference = spec.spells?.[technique]?.flatMap((name) =>
    (((says.terms as Record<string, unknown>)[name] ?? []) as string[]).map((w) =>
      w.toLowerCase(),
    ),
  );
  return reference === undefined ? {} : { reference };
}

/** The squares a step of `firing` for `group` decides, and the squares its
 * roles mark. */
function stepLook(
  cx: FiringCx,
  firing: Firing,
  group: readonly FillTarget[],
  leg: number,
): StepLook {
  const { spec } = cx;
  const { at, f, own, says, kind } = firing;
  const cells = group.filter((t) => !cx.isMark(t) && !cx.isTie(t));
  const fills = at.squaresOf(
    firing.each ? cells.map(at.index) : cellsOfFacts(at.m, f.facts),
  );
  // What the squares of this step have of their own joins the firing's.
  const squares = cells.map(at.index);
  // A role of one set marks squares; one of several sorts, a set by sort's
  // name, is drawn by `sorts`, apart from the squares.
  const bySort = new Map<string, Point[]>();
  const saidMarks = [says.marks, ...squares.map((c) => own.get(c)?.marks ?? null)];
  const marksOf = (role: "outline" | "stripes" | "strand"): number[] =>
    squaresOfRole(
      role,
      saidMarks,
      bySort,
      (sort) => spec.sorts?.[sort] ?? null,
      at.state,
      `${NAME}: ${kind} marks`,
    );
  const stripes = marksOf("stripes");
  const strand = marksOf("strand").filter((c) => !fills.has(c));
  const outline = marksOf("outline").filter(
    (c) => !fills.has(c) && !strand.includes(c),
  );
  const ownFact = cells.length === 1 ? own.get(squares[0]) : undefined;
  return { leg, cells, squares, outline, stripes, strand, bySort, ownFact };
}

/** A step's words from the clauses its technique states; `setMarks` are the
 * marks it sets apart from the squares it decides. */
function statedWords(
  cx: FiringCx,
  firing: Firing,
  look: StepLook,
  {
    setMarks,
    clauses,
  }: { readonly setMarks: readonly FillTarget[]; readonly clauses: Clauses },
): Sentence {
  const { spec } = cx;
  const { elements, shows } = spec;
  const { leg, cells } = look;
  const { at, says, followed } = firing;
  const { state, pointOf } = at;
  const ring = ringOf(spec, [...cells, ...followed]);
  return statedSentence(
    clauses,
    {
      kind: CELL,
      ...(elements === undefined
        ? {}
        : {
            ringKind: elements.ringKind,
            ringNoun: elements.ringNoun(state, cells.map(ring)),
            ringAt: (e: number) => ring(decidedAt(cells, at.index, e)),
          }),
      later: firing.continued && leg > 0,
      at: pointOf,
      ring: cells.map(ring),
      placing: (n: number) => cells.filter((t) => t.value === n).map(ring),
      consequences: followed.map(ring),
      carried: carriedClauses(spec, firing),
      ...markingOf(spec, cx.isTie, setMarks, state),
      marks: statedMarks(cx, firing, look),
      ...cx.sortKinds,
      terms: {
        ...(says.terms as Record<string, unknown>),
        ...(look.ownFact?.terms as Record<string, unknown> | undefined),
        ...Object.fromEntries(
          (cx.stated[firing.kind]?.several ?? []).map((n) => [n, cells.length > 1]),
        ),
      },
      value: (n) => spec.value?.(n, state) ?? String(n),
      ...(spec.piece === undefined ? {} : { piece: spec.piece }),
      ...(shows === undefined
        ? {}
        : { shows: (p: Point) => shows(at.walked.shown?.() ?? state, p) }),
      unit: lineName,
    },
    null,
    spec.searching === true ? forced : null,
  );
}

/** The target among `cells` on element `e`, which a step's words ring. */
function decidedAt(
  cells: readonly FillTarget[],
  index: (t: FillTarget) => number,
  e: number,
): FillTarget {
  const target = cells.find((t) => index(t) === e);
  if (target === undefined)
    throw new Error(`stated hint: a ring on element ${e}, which the step leaves alone`);
  return target;
}

/** Each carried clause a firing's step adds, with the lines it rings. */
function carriedClauses(
  spec: FiringHintSpec,
  { at, carried, followed }: Firing,
): { clause: string; ring: Point[] }[] {
  const followedAt = (e: number): FillTarget =>
    need(
      followed.find((t) => at.index(t) === e),
      "the target of a line carried on",
    );
  return Object.entries(spec.carries?.clauses ?? {}).flatMap(([id, clause]) => {
    const lines = carried.get(id);
    return lines === undefined
      ? []
      : [{ clause, ring: lines.map((e) => ringed(spec.elements, followedAt(e))) }];
  });
}

/** The roles a stated step marks, as its words take them. */
function statedMarks(
  { spec }: FiringCx,
  firing: Firing,
  { cells, outline, stripes, strand, bySort }: StepLook,
) {
  const { state, pointOf } = firing.at;
  /** A role as the words take it: a set of squares, or one by sort. */
  const roleOf = (role: "outline" | "stripes" | "strand", squares: readonly Point[]) =>
    roleBySort(bySort, role, squares);
  return {
    // What a step reasons from is not what its placing techniques drag
    // along.
    outline: roleOf(
      "outline",
      outline.filter((c) => !firing.followedCells.has(c)).map(pointOf),
    ),
    stripes: roleOf("stripes", stripes.map(pointOf)),
    strand: roleOf("strand", strand.map(pointOf)),
    // The ring by sort, where a step rings a relation's ends apart.
    ...(spec.ringSorts === undefined ? {} : { ring: spec.ringSorts.of(cells, state) }),
  };
}

/** What Check & save says of the move from `before` to `after`. */
function judgeMoveOf(
  cx: FiringCx,
  before: FillBoard,
  after: FillBoard,
): MoveVerdict | null {
  const { spec } = cx;
  const cap = spec.tiers ? spec.tiers.count - 1 : Number.MAX_SAFE_INTEGER;
  return judgeWalked(
    before,
    after,
    (state) => spec.walk(state, cap)?.marks ?? null,
    (judging) => {
      const { holds } = spec;
      if (holds) judging.holds = (m, fact) => holds(before, m.grid, fact);
      stepsAt(cx, before, cap, { judging });
    },
    (moved) => spec.claims?.(before, after, moved) ?? [{ facts: moved }],
  );
}

/** The plan from `state`, at the lowest tier with something to say. */
function hintOf(
  cx: FiringCx,
  state: FillBoard,
): HintResult<FillMove, FiringFillHint, string> {
  const { tiers } = cx.spec;
  const first = tiers ? tiers.lowest(state) : Number.MAX_SAFE_INTEGER;
  let steps = planAt(cx, state, first);
  for (let cap = first + 1; tiers && steps.length === 0 && cap < tiers.count; cap++)
    steps = planAt(cx, state, cap);
  return steps.length === 0
    ? { ok: false, error: DEDUCTION_EXHAUSTED }
    : { ok: true, steps };
}

/** The squares the move changed must be ones the step asks for, set as it
 * asks; the step then shrinks to the squares not yet set. */
function keepTrackOf(
  cx: FiringCx,
  m: FillMove,
  step: Step,
  state: FillBoard,
): HintTrackVerdict {
  const { spec } = cx;
  const hl = step.highlights;
  if (!hl) return "off";
  const after = spec.execute(state, m);
  // What the board brings with a move is the step followed where it asks for it.
  const asked = new Set(step.highlights?.targets.map((t) => slotOf(cx, t, state)));
  const { verdict, left } = trackTargets<FillTarget, number, number>({
    targets: hl.targets,
    changes: changedCells(
      slots(cx, state),
      (i) => slotValue(cx, state, i),
      (i) =>
        i < spec.size(state) &&
        (spec.cleared?.(after, i) === true ||
          (!asked.has(i) && spec.byBoard?.(state, after, i, m) === true))
          ? slotValue(cx, state, i)
          : slotValue(cx, after, i),
    ),
    key: (t) => slotOf(cx, t, state),
    want: (t) => t.value,
    holds: (t) => slotValue(cx, after, slotOf(cx, t, state)) === t.value,
  });
  if (verdict === "onTrack") {
    Object.assign(step, narrowedTo(cx, step, left, state));
  }
  return verdict;
}

/** A shown step for what is left of it on `state`, or `null` where nothing
 * is. */
function refreshStepOf(cx: FiringCx, step: Step, state: FillBoard): Step | null {
  const hl = step.highlights;
  if (!hl) return step;
  const left = hl.targets.filter(
    (t) => slotValue(cx, state, slotOf(cx, t, state)) !== t.value,
  );
  if (left.length === 0) return null;
  if (left.length < hl.targets.length)
    return { ...step, ...narrowedTo(cx, step, left, state) };
  // A mark beside the elements may bring more with it on this board than on the
  // one the plan was made from.
  return cx.spec.recast === undefined
    ? step
    : { ...step, move: cx.spec.move(left, state) };
}

/** A firing that ties side `tied` asks for the tie, and for nothing else:
 * `decided` gains its target. */
function askTie(
  { ties }: Pick<FiringHintSpec, "ties">,
  decided: FillTarget[],
  state: FillBoard,
  tied: number,
  kind: string,
): void {
  if (ties === undefined || decided.length > 0)
    throw new Error(`${NAME}: ${kind} ties a side and does more`);
  decided.push(ties.target(state, tied));
}

/** The marks a step sets, a tie or squares' marks, as its words' `{ring mark}`
 * draws them. */
function markingOf(
  { ties, marks }: Pick<FiringHintSpec, "ties" | "marks">,
  isTie: (t: FillTarget) => boolean,
  set: readonly FillTarget[],
  state: FillBoard,
): { marking?: { kind: MarkKind<Point>; els: Point[] } } {
  if (set.length === 0) return {};
  const ring = isTie(set[0]) ? ties?.ring : marks?.ring;
  if (ring === undefined) return {};
  return {
    marking: {
      kind: ring.kind,
      els: set.map((t) => ring.of(t, state) as Point),
    },
  };
}

/** The squares a firing's `facts` decide, still open as it found them on
 * `before`, each with what it has of its own; then the marks it sets that
 * `markedBefore` lacks, so a link is drawn once its tent is. */
function decidedBy(
  spec: FiringHintSpec,
  at: Walking,
  firing: {
    readonly facts: ArrayLike<number>;
    readonly says: SaysOf;
    readonly before: CellMarks["grid"];
    readonly markedBefore: ArrayLike<number> | null;
    readonly unseen: ((c: number, n: number) => boolean) | null;
  },
) {
  const { facts, says, before, markedBefore, unseen } = firing;
  const { marks } = spec;
  const { pointOf, elementAt, state, m } = at;
  const struck =
    spec.struck === undefined
      ? null
      : (c: number, v: number) => spec.struck?.(state, m.grid, c, v) ?? null;
  const decided: FillTarget[] = [];
  const seen = new Set<number>();
  const own: Own = new Map();
  const marking: FillTarget[] = [];
  const markedCells = new Set<number>();
  for (let i = 0; i < facts.length; i += 3) {
    const c = facts[i + 1];
    const n = facts[i + 2];
    if (facts[i] === MARK && marks !== undefined && markedBefore !== null) {
      if (markedBefore[c] !== n && !markedCells.has(c)) {
        markedCells.add(c);
        marking.push(marks.target(pointOf(c), n));
      }
      continue;
    }
    if (facts[i] === STRIKE_EDGE && struck !== null) {
      const got = struck(c, n);
      if (got === null || seen.has(got.element)) continue;
      seen.add(got.element);
      decided.push({ ...elementAt(got.element), value: got.value });
      continue;
    }
    if (facts[i] !== PLACE || before[c] !== 0 || seen.has(c)) continue;
    seen.add(c);
    // A fact placing which the board draws no differently is no move to ask
    // for.
    if (unseen?.(c, n) === true) continue;
    decided.push({ ...elementAt(c), value: n });
    const fact = says.facts?.[i / 3];
    if (fact !== undefined) own.set(c, fact);
  }
  decided.push(...marking);
  return { decided, seen, own };
}

/** What a firing decides ({@link decidedBy}), as the targets the player makes of
 * it. */
function askedBy(...[spec, at, firing]: Parameters<typeof decidedBy>) {
  const found = decidedBy(spec, at, firing);
  const { recast } = spec;
  return recast === undefined
    ? found
    : { ...found, decided: recast(at.state, firing.before, found.decided) };
}

/** What `step` becomes where only the targets `left` are still to make: its
 * move, its highlights and its words, which count their ringed squares. */
function narrowedTo(
  cx: FiringCx,
  step: Step,
  left: FillTarget[],
  state: FillBoard,
): Pick<Step, "move" | "highlights" | "words" | "explanation"> {
  const { spec } = cx;
  const { marks, elements, ringSorts } = spec;
  const narrowed = {
    move: spec.move(left, state),
    highlights: { strand: step.highlights?.strand ?? [], targets: left },
  };
  if (!step.words) return { ...narrowed, explanation: step.explanation };
  const ringKind: MarkKind<FillTarget> = elements?.ringKind ?? CELL;
  const kept = new Set(
    left.filter((t) => !cx.isMark(t) && !cx.isTie(t)).map((t) => ringKind.key(t)),
  );
  const markKind = marks?.ring.kind;
  const keptMarks = new Set(
    left.filter(cx.isMark).map((t) => markKind?.key(marks?.ring.of(t, state)) ?? ""),
  );
  const keptSorts = new Set(
    ringSorts === undefined
      ? []
      : Object.entries(ringSorts.of(left, state)).flatMap(([sort, ps]) => {
          const kind = ringSorts.kinds[sort];
          return ps.map((p) => `${kind.name} ${kind.key(p)}`);
        }),
  );
  const words = step.words.narrow((role, kind, key) =>
    role !== "ring" || keptSorts.has(`${kind} ${key}`)
      ? true
      : kind === ringKind.name
        ? kept.has(key)
        : kind === markKind?.name
          ? keptMarks.has(key)
          : true,
  );
  return { ...narrowed, words, explanation: words.text };
}
