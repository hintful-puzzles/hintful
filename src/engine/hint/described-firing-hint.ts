/**
 * A described game's hint where a step is a firing: one step decides every
 * square the firing does, and the player makes them one at a time, so the step
 * shrinks in place to what is left (`hint-track.ts`). `described-hint.ts` is
 * the other shape, a step a fact.
 *
 * Or, where the game gives a `journey`, a firing is a journey of legs, each a
 * move of the game's own that the player makes whole (a fill along a line): the
 * step then never shrinks, and a leg is judged by the squares it makes.
 *
 * What a firing's placing techniques decide on their own (the water a boat
 * drags along) is read off the marks across the firing; the step shows and
 * makes it with the firing's squares, and says nothing of it.
 *
 * A game supplies what only it knows: its state as the description's marks, a
 * fact as the target its highlights hold and the move that makes some of them,
 * and the words: its module's `STATED`, the clauses its description states,
 * and for a technique that states none, a sentence as a function of the
 * technique's terms and the squares its step marks. Nothing here is about a
 * puzzle.
 *
 * A fact is a placement of a value on an element of the answer: a square, or
 * where the spec's `elements` says, another element named by a point (an edge
 * by its half-grid point). `described-edge-hint.ts` is the shape of a game
 * whose step is made from what its facts did to the edges' marks.
 */

import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
  MoveVerdict,
  RulesOut,
} from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../contract/hint-refusal.ts";
import { changedCells, trackLeg, trackTargets } from "../contract/hint-track.ts";
import {
  CELL,
  type MarkKind,
  type Noun,
  type Sentence,
} from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import type { PairIndex } from "../render/piece.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { MARK, PLACE, STRIKE_EDGE } from "../solve/describe-runtime.ts";
import { type Caps, type LadderEntry, TIERS } from "../solve/ladder-runtime.ts";
import { cellsOfFacts, ladderWalk, type Taken } from "../solve/ladder-walk.ts";
import { stepBudget } from "../solve/step-budget.ts";
import { carrier } from "./carried.ts";
import { DEFAULT_PLAN, premiseOf, spokenOf, techniqueOf } from "./described-hint.ts";
import { type DescribedRulesOut, describedRulesOut } from "./described-rules-out.ts";
import { type Judging, judgeWalked, type MovedFact } from "./move-judge.ts";
import { claimRelation, judgeRivals } from "./rival-judging.ts";
import { type Clauses, statedSentence } from "./stated.ts";
import { type Ties, tieWalk } from "./tie-steps.ts";

/** A forced step's relation in a searching hint: its one rival, lost. */
const forced = claimRelation(judgeRivals([null], 0, () => "lost").claim);

/** What a step's highlights hold: the squares it decides, each with the value
 * it asks, and the squares drawn apart from the outline. */
export interface FiringHint<Target extends Point> {
  targets: Target[];
  strand: Point[];
}

/** What a step marks, for a game that draws its highlights its own way: the
 * squares it asks for (those the firing decides, then those its placing
 * techniques follow with), and the cells its technique outlines, hatches and
 * draws apart. */
interface Marked<Target extends Point> {
  targets: Target[];
  outline: Point[];
  stripes: Point[];
  strand: Point[];
}

/** A firing as a journey: its legs are moves of the game's own, and a leg is
 * judged by the squares it makes. */
interface Journey<Move, Target extends Point, State> {
  /** The moves that make these targets, all of one value, in the order the
   * player makes them; `before` is the marks as the firing found them. */
  legs(group: readonly Target[], before: ArrayLike<number>, state: State): Move[];
  /** The targets a leg's move makes. */
  legTargets(move: Move, targets: readonly Target[]): readonly Target[];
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

/** What a sentence is built from: the technique's terms (and, where it has
 * arms, which arm held, so narrowing on `arm` narrows `terms`), and the squares
 * its step marks. `targets` are the squares the firing decides; `outline` is
 * what the technique outlines less those and less `strand`, which is drawn
 * apart; `stripes` is the line it hatches. Where a technique reads what each
 * square has of its own (`says.fact`), `outline`, `stripes` and `strand` hold
 * the firing's with those of the squares the step is about, and `facts` has
 * each of those squares with its own terms. */
type FiringSpoken<S> = S extends { terms: infer T }
  ? {
      terms: T;
      arm: S extends { arm: infer A } ? A : undefined;
      facts: readonly {
        at: Point;
        terms: S extends { facts: readonly (infer F)[] }
          ? F extends { terms: infer FT }
            ? FT
            : never
          : undefined;
      }[];
      targets: readonly Point[];
      outline: readonly Point[];
      stripes: readonly Point[];
      strand: readonly Point[];
      /** Whether this step continues the firing's first (`says.shown: legs`). */
      later: boolean;
      /** The point of a cell a term names. */
      at(cell: number): Point;
      /** The squares the firing's placing techniques follow with, which the
       * step shows and makes but does not say. */
      consequences: readonly Point[];
      /** The squares the firing decides to be `n`. */
      placing(n: number): readonly Point[];
    }
  : never;

interface FiringShape<
  State,
  Move,
  Target extends Point,
  Says extends { [K in keyof Says]: SaysOf },
  H extends { targets: Target[] },
> {
  /** A name for the walk's step budget. */
  name: string;
  /** What to walk: the state as the description's marks, and the ladder with
   * no technique above tier `cap`; `null` where the marks clash. Where marks
   * are read at a glance (`glance.ts`), the walk brings them up to what the
   * board shows before each firing (`settle`, false where the board
   * contradicts itself), goes on from what a firing `writes` beside its cells, and
   * names a firing by its technique's `name`. Where `reads` is given, it
   * says what a firing reads in place of its premise's cells, in the
   * elements `writes` names (the numbers of the lines a player follows). */
  walk(
    state: State,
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
    shown?(): State;
  } | null;
  /** Where a firing that decides several things is several steps, the groups
   * of its targets, in the order made: each later one continues the first and
   * is said as a later leg. A board opened a square at a time marks and opens
   * in moves of their own. */
  split?(targets: readonly Target[], state: State): Target[][];
  /** Whether the marks already are the answer: a plan ends there, though the
   * ladder may still have a mark to make (a link Tents' answer does not
   * need). */
  done?(state: State, marks: CellMarks): boolean;
  /** The walk begins at the lowest tier that solves the board and goes up a
   * tier only where one has nothing to say, so a hint teaches what the board
   * needs and does not move as the player plays. Without it every tier is
   * open. */
  tiers?: { lowest(state: State): number; count: number };
  /** The caps the ladder runs at for tier `cap`, where the game grades on
   * scales besides its tiers; the tiers alone at `cap` where left out. */
  caps?(cap: number): Caps;
  /** The most firings a plan holds: a player rarely follows more, and a
   * recompute yields the next batch; {@link DEFAULT_PLAN} where left out. */
  plan?: number;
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
  /** What a step's highlights hold, where it is more than the targets and the
   * strand. */
  highlights?(marked: Marked<Target>, state: State): H;
  /** Where a decided fact is a relation between two things a step rings
   * apart (a link, by the arrow it leaves and the square it reaches): each
   * sort's kind, and the points of each a step's targets ring, which a
   * sentence names `{ring <sort>: …}`. */
  ringSorts?: {
    readonly kinds: Readonly<Record<string, MarkKind<Point>>>;
    of(
      targets: readonly Target[],
      state: State,
    ): Readonly<Record<string, readonly Point[]>>;
  };
  /** The description's `rulesOut`, the compiled module's `RULES_OUT`: the
   * game then has `Game.rulesOut` from the hooks, built from the same walk
   * (`described-rules-out.ts`). */
  rulesOut?: DescribedRulesOut;
  /** The width of the board, to name a cell's point. */
  width(state: State): number;
  /** Where the answer's elements are not the board's squares (an answer on
   * the edges): the point a target names element `e` by, the element at a
   * target's point, and the kind and noun its ring is drawn and said on,
   * keyed by that point. The marks the step reasons from stay squares. */
  elements?: AnswerElements<State, Target>;
  /** Where a role marks elements of several sorts, each a set by its sort's
   * name (`outline: { center: … }`), the point each sort's element is drawn
   * at and the kind it is drawn on, by the sort's name; a role of one set
   * marks squares. */
  sorts?: Readonly<Record<string, MarkedSort<State>>>;
  /** Whether the values `grid` decide a fact they hold no mark for, as the
   * board reads them, for Check & save's verdict: an open edge inside a
   * region the walls close off, which no technique opens. */
  holds?(state: State, grid: CellMarks["grid"], fact: MovedFact): boolean;
  /** Whether placing `fact` on the values `grid`, by a firing that leaves
   * the values `after`, changes nothing the board draws: an open edge inside
   * a region the walls close off, on a board that draws a claim's inside as
   * its fill, or an edge ruled out beside a value the firing lays alone. A
   * firing that decides only such facts is no step, though its facts are the
   * ladder's. */
  unseen?(
    state: State,
    grid: CellMarks["grid"],
    fact: MovedFact,
    after: CellMarks["grid"],
  ): boolean;
  /** Whether element `e`, changed by a move that left `after`, was only
   * cleared by it, so the change is not the player's to judge a step by. */
  cleared?(after: State, e: number): boolean;
  /** Whether element `e`, changed by `move`, was changed by the board and not
   * by the player: a link it makes itself, or the one a new link takes the
   * place of. */
  byBoard?(move: Move, e: number): boolean;
  /** How many elements the answer has. */
  size(state: State): number;
  /** The value an element holds as the description reads it, 0 for none. */
  valueAt(state: State, e: number): number;
  /** The state after a move. */
  execute(state: State, move: Move): State;
  /** Whether a move can be no part of a step (a solve). */
  foreign(move: Move): boolean;
  /** A fact as the target a highlight holds. */
  target(at: Point, n: number): Target;
  /** The value a target asks its square to hold, or a mark target the element
   * it asks the square's mark to name. */
  want(target: Target): number;
  /** Where a firing's `MARK` facts are steps too (a link the player draws), how
   * the board holds them: a mark fact as a target, made beside the firing's
   * squares, the element a cell's mark names (`-1` none), and a mark target as
   * its `{ring mark}` reference draws it. A firing that only marks is then a
   * step of its own. */
  marks?: {
    target(at: Point, element: number): Target;
    isMark(target: Target): boolean;
    markAt(state: State, cell: number): number;
    ring: { kind: MarkKind<unknown>; of(target: Target, state: State): unknown };
  };
  /** Where the player marks squares beside the elements (`play.squares`): the
   * element and value a firing's strike of `value` from square `square`'s mark
   * decides, on the values `grid` it leaves, or `null` where it decides
   * nothing the board does not already show. */
  struck?(
    state: State,
    grid: CellMarks["grid"],
    square: number,
    value: number,
  ): { readonly element: number; readonly value: number } | null;
  /** Where a firing may tie two squares (`play.tie`): the tie is a step of
   * its own, shown only before a step that cites it (`tie-steps.ts`). Its
   * sentence marks the tie it asks as `{ring mark}`, and a sentence that
   * cites ties marks their sides by their sort, `edge`. */
  ties?: Ties<State, Target>;
  /** Each kind of step's words as the description states them: the compiled
   * module's `STATED`. A technique none of whose kinds it states is said by
   * `say`. */
  stated?: Readonly<
    Record<
      string,
      {
        readonly step?: readonly Clauses[];
        readonly fact?: readonly Clauses[];
        /** The terms saying whether a step decides more than one element. */
        readonly several?: readonly string[];
      }
    >
  >;
  /** The terms whose squares a stated clause draws on a mark kind of their
   * own, apart from the step's squares, by name: Mosaic's clue drawn as its
   * block, Range's as its clue. A term is a cell to the description, so how
   * one is drawn is the game's. */
  termKinds?: Readonly<Record<string, MarkKind<Point>>>;
  /** What a square shows, for a stated clause's `{each}` and `{shown}`: its
   * number, or its name where the board draws more than one. */
  shows?(state: State, at: Point): number | string;
  /** The member of the two-state pair a number term names, for a stated
   * clause's `{piece term}`. */
  piece?(n: number): PairIndex;
  /** A number term as the board draws it; its numeral where absent. */
  value?(n: number, state: State): string;
  /** The sentences the description cannot state, each technique's an override
   * of the stated form, with a comment saying why; the state is the board's
   * numbers and the like. */
  say: {
    [K in keyof Says & string]?: (
      spoken: FiringSpoken<Says[K]>,
      state: State,
    ) => Sentence;
  };
}

/** How the elements of one sort a role marks are drawn
 * (`FiringHintParts.sorts`): at a point, on a kind. */
export interface MarkedSort<State> {
  at(state: State, element: number): Point;
  readonly kind: MarkKind<Point>;
}

/** Role `role`'s elements `r`, as a step states them: a set of squares,
 * added to `squares`; or sets by sort's name, each drawn by its sort
 * (`sortOf`) and added to `bySort` under the role and the sort. `where`
 * names the step for a sort no part of the game can draw. */
function addRole<State>(
  { squares, bySort }: { squares: Set<number>; bySort: Map<string, Point[]> },
  role: string,
  r: unknown,
  sortOf: (sort: string) => MarkedSort<State> | null,
  state: State,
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
function squaresOfRole<State>(
  role: "outline" | "stripes" | "strand",
  marks: ReadonlyArray<SaidMarks | null>,
  bySort: Map<string, Point[]>,
  sortOf: (sort: string) => MarkedSort<State> | null,
  state: State,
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
 * a step for one square can speak. `undefined` where the game says the words.
 */
function clausesOf<C>(
  stated: {
    readonly step?: Readonly<Record<number, C>>;
    readonly fact?: Readonly<Record<number, C>>;
  } | null,
  at: { readonly step: number; readonly fact: number },
  step: {
    readonly squares: number;
    readonly overridden: boolean;
    readonly carries: boolean;
    readonly where: string;
  },
): C | null {
  const { where } = step;
  if (stated?.fact !== undefined && step.squares !== 1)
    throw new Error(`${where} states its facts, so its step is for one square (each)`);
  const clauses = stated?.step?.[at.step] ?? stated?.fact?.[at.fact];
  if (clauses !== undefined) return clauses;
  if (!step.overridden) throw new Error(`${where} is neither stated nor overridden`);
  if (step.carries) throw new Error(`${where} carries lines, so states its words`);
  return null;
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
 * are not the board's squares (`FiringShape.elements`). */
interface AnswerElements<State, Target extends Point> {
  point(state: State, e: number): Point;
  index(state: State, at: Point): number;
  readonly ringKind: MarkKind<Target>;
  /** What a ring's `{noun}` calls the elements a step rings. */
  ringNoun(state: State, rung: readonly Point[]): Noun;
}

/** What a game supplies for a hint whose step is a firing: the move that makes
 * the targets left, or the journey a firing is. */
export type FiringHintSpec<
  State,
  Move,
  Target extends Point,
  Says extends { [K in keyof Says]: SaysOf },
  H extends { targets: Target[] } = FiringHint<Target>,
> = FiringShape<State, Move, Target, Says, H> &
  (
    | {
        /** The move that makes these targets (`state` for a game whose move
         * names a cell by its place in a board of a width). */
        move(targets: readonly Target[], state: State): Move;
        journey?: never;
      }
    | { journey: Journey<Move, Target, State>; move?: never }
  );

/** The part of a game's hint (`Game.hint`) its description builds: the game
 * spreads it and adds what only it knows, its marks and its targets. */
export interface FiringHintParts<State, Move, H, Kind extends string> {
  plan(state: State): HintResult<Move, H, Kind>;
  /** What Check & save says of the last move. */
  judgeMove(before: State, after: State): MoveVerdict | null;
  /** Judges a move against a step of any kind: the kind is no part of it. */
  keepTrack(m: Move, step: HintStep<Move, H>, state: State): HintTrackVerdict;
  /** A step the player has already made some of (undo and redo move the board
   * under a shown step) is shown for what is left, or `null` where nothing is. */
  refreshStep(step: HintStep<Move, H>, state: State): HintStep<Move, H> | null;
}

/** What a game takes from its description: its hint's part, and what a
 * placement rules out where the spec has the description's. */
export interface DescribedFiringHint<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] } = FiringHint<Target>,
> {
  hint: FiringHintParts<State, Move, H, Kind>;
  rulesOut?: RulesOut<State, Move>;
}

/** A line of squares by its noun, for a stated clause's `{unit}`. */
const lineName = (els: readonly Point[]): string =>
  els[0]?.y === els[1]?.y ? "row" : "column";

/** A target as the bare point it names. */
const bare = (t: Point): Point => ({ x: t.x, y: t.y });

/** The ladder's walk of `state` at tier `cap`, aimed at the judged move's
 * facts and traced where `judging` is given; `null` where the description
 * cannot walk the state. */
function ladderWalkOf<State>(
  spec: Pick<
    FiringShape<State, unknown, Point, Record<never, SaysOf>, { targets: Point[] }>,
    "name" | "walk" | "caps"
  >,
  state: State,
  cap: number,
  judging: Judging | null,
) {
  const walked = spec.walk(state, cap);
  if (walked === null) return null;
  const { marks: m, entries, writes } = walked;
  m.budget = stepBudget(spec.name);
  const caps = spec.caps?.(cap) ?? { [TIERS]: cap };
  const read = walked.reads ?? ((f: Taken): number[] => premiseOf(m, f));
  const walk = ladderWalk(m, entries, caps, read, {
    ...(writes === undefined ? {} : { writes }),
    ...(judging ? { aim: judging.aim } : {}),
  });
  if (judging)
    judging.traced = walk.trace(() => {
      const again = spec.walk(state, cap)?.marks ?? m;
      again.budget = stepBudget(spec.name);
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

/** A spec whose sentences are matched by technique id, not typed by it. */
type AnySpec<
  State,
  Move,
  Target extends Point,
  H extends { targets: Target[] },
> = FiringHintSpec<State, Move, Target, Record<never, SaysOf>, H>;

/** What each square a firing decides has of its own, by square. */
type Own = Map<number, { terms: object; marks: SaidMarks; wording?: number }>;

/** The walk of one state, as `FiringShape.walk` gives it. */
type Walked<State> = NonNullable<
  ReturnType<
    FiringShape<
      State,
      unknown,
      Point,
      Record<never, SaysOf>,
      { targets: Point[] }
    >["walk"]
  >
>;

/** What every part of a firing hint reads off its spec: the spec, and what
 * is derived from it once. */
interface FiringCx<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
> {
  readonly spec: AnySpec<State, Move, Target, H>;
  /** The sentence of a technique is typed by what that technique says; the
   * firing's own record is the one that says it, so the match is by id. */
  readonly say: Readonly<
    Partial<Record<string, (spoken: unknown, state: State) => Sentence>>
  >;
  readonly stated: NonNullable<AnySpec<State, Move, Target, H>["stated"]>;
  readonly isMark: (t: Target) => boolean;
  readonly isTie: (t: Target) => boolean;
  /** The kind each sort a role may mark is drawn on, for the words. */
  readonly sortKinds: { readonly kinds: Readonly<Record<string, MarkKind<Point>>> };
  /** The kinds the steps are named by: a type only, never set, so a part
   * that makes steps infers it from the context. */
  readonly kind?: Kind;
}

/** A walk of the ladder from one state, as its firings' steps read it. */
interface Walking<State, Move, Target extends Point, Kind extends string, H> {
  readonly state: State;
  readonly walked: Walked<State>;
  readonly m: CellMarks;
  readonly pointOf: (c: number) => Point;
  readonly elementAt: (e: number) => Point;
  readonly index: (t: Point) => number;
  /** The squares a step reasons from are kept apart from the elements it
   * decides only where those are squares too. */
  readonly squaresOf: (es: Iterable<number>) => Set<number>;
  readonly tieSteps: ReturnType<typeof tieWalk<State, Target, Move, H, Kind>> | null;
  readonly judging: Judging | null;
}

/** A firing that says something, and what its steps share. */
interface Firing<State, Move, Target extends Point, Kind extends string, H> {
  readonly at: Walking<State, Move, Target, Kind, H>;
  readonly f: Taken;
  readonly before: CellMarks["grid"];
  readonly says: SaysOf;
  readonly technique: string;
  readonly kind: Kind;
  readonly own: Own;
  readonly tied: number | null;
  /** The squares its placing techniques went on to decide. */
  readonly followed: readonly Target[];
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
interface StepLook<Target extends Point> {
  readonly leg: number;
  readonly cells: readonly Target[];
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
export function describedFiringHint<
  State,
  Move,
  Target extends Point,
  Says extends { [K in keyof Says]: SaysOf },
  Kind extends string = string,
  H extends { targets: Target[] } = FiringHint<Target>,
>(
  spec: FiringHintSpec<State, Move, Target, Says, H>,
): DescribedFiringHint<State, Move, Target, Kind, H> {
  const cx = firingCx<State, Move, Target, Kind, H>(spec);
  const { rulesOut, move } = spec;
  const described: FiringHintParts<State, Move, H, Kind> = {
    plan: (state) => hintOf(cx, state),
    judgeMove: (before, after) => judgeMoveOf(cx, before, after),
    keepTrack: (m, step, state) => keepTrackOf(cx, m, step, state),
    refreshStep: (step, state) => refreshStepOf(cx, step, state),
  };
  return {
    hint: described,
    ...(rulesOut && move
      ? { rulesOut: describedRulesOut(rulesOut, { ...spec, move }) }
      : {}),
  };
}

/** The context of `spec`'s hint, refusing a spec that says a technique two
 * ways or ties along a journey. */
function firingCx<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(spec: AnySpec<State, Move, Target, H>): FiringCx<State, Move, Target, Kind, H> {
  const say = spec.say as unknown as FiringCx<State, Move, Target, Kind, H>["say"];
  const stated = spec.stated ?? {};
  const { marks, ties } = spec;
  if (ties && spec.journey)
    throw new Error(`${spec.name}: a firing that is a journey ties nothing`);
  // A technique is stated or overridden, never both: an override beside a
  // stated kind would silently win or lose by the order of a lookup.
  for (const id of Object.keys(say))
    if (Object.keys(stated).some((k) => k === id || k.startsWith(`${id}.`)))
      throw new Error(`${spec.name}: ${id} is both stated and overridden`);
  return {
    spec,
    say,
    stated,
    isMark: (t) => marks?.isMark(t) === true,
    isTie: (t) => ties?.isTie(t) === true,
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
function elementOf<State, Target extends Point>(
  spec: Pick<
    AnySpec<State, unknown, Target, { targets: Target[] }>,
    "elements" | "width"
  >,
  t: Point,
  state: State,
): number {
  return spec.elements?.index(state, t) ?? t.y * spec.width(state) + t.x;
}

// What a step asks is followed by slot: an element's value at its index, a
// square's mark past every element, and then each edge's tie.

/** The first tie's slot. */
function tieSlot<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>({ spec }: FiringCx<State, Move, Target, Kind, H>, state: State): number {
  return spec.size(state) * (spec.marks ? 2 : 1);
}

/** How many slots a step's asks are followed in. */
function slots<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(cx: FiringCx<State, Move, Target, Kind, H>, state: State): number {
  return tieSlot(cx, state) + (cx.spec.ties?.edges(state) ?? 0);
}

/** The slot a target asks for. */
function slotOf<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(cx: FiringCx<State, Move, Target, Kind, H>, t: Target, state: State): number {
  const { spec } = cx;
  return cx.isMark(t)
    ? t.y * spec.width(state) + t.x + spec.size(state)
    : spec.ties && cx.isTie(t)
      ? tieSlot(cx, state) + spec.ties.edgeAt(state, t)
      : elementOf(spec, t, state);
}

/** What slot `s` of `state` holds. */
function slotValue<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(cx: FiringCx<State, Move, Target, Kind, H>, state: State, s: number): number {
  const { spec } = cx;
  const n = spec.size(state);
  if (s < n) return spec.valueAt(state, s);
  const tie = s - tieSlot(cx, state);
  if (tie >= 0) return spec.ties?.held(state, tie) ? 1 : 0;
  return spec.marks?.markAt(state, s - n) ?? -1;
}

/** Whether placing a value on the values `before` of `state` changes nothing
 * the board draws (`unseen`), or `null` where the game says none does. */
function unseenOn<State, Target extends Point>(
  { unseen }: Pick<AnySpec<State, unknown, Target, { targets: Target[] }>, "unseen">,
  state: State,
  before: CellMarks["grid"],
  after: CellMarks["grid"],
): ((c: number, n: number) => boolean) | null {
  return unseen === undefined
    ? null
    : (c, n) => unseen(state, before, { kind: PLACE, at: c, value: n }, after);
}

/** The targets of each step a firing makes: one a target where it says each,
 * else one for all, and none where it decides nothing to show. */
function stepGroups<State, Target extends Point>(
  { split }: Pick<AnySpec<State, unknown, Target, { targets: Target[] }>, "split">,
  decided: Target[],
  followed: readonly Target[],
  each: boolean,
  state: State,
): Target[][] {
  return each
    ? decided.map((t) => [t])
    : decided.length + followed.length === 0
      ? []
      : (split?.(decided, state) ?? [decided]);
}

/** Whether a firing's steps after its first continue it. */
function continues<State, Target extends Point>(
  spec: Pick<AnySpec<State, unknown, Target, { targets: Target[] }>, "legs" | "split">,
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
function ringOf<Target extends Point>(
  { elements, want }: { readonly elements?: unknown; want(t: Target): number },
  asked: readonly Target[],
): (t: Point) => Point {
  const both = new Set(asked.map((t) => want(t))).size > 1;
  return (t) => (both ? t : ringed(elements, t));
}

/** What a walk of `state` reads as it goes: the board's points and elements,
 * the ties' own walk, and what a firing carries. */
function walkingAt<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  { spec }: FiringCx<State, Move, Target, Kind, H>,
  walked: Walked<State>,
  caps: Parameters<typeof ladderWalk>[2],
  at: { readonly state: State; readonly judging: Judging | null },
) {
  const { state, judging } = at;
  const { elements, ties } = spec;
  const { marks: m, entries } = walked;
  const w = spec.width(state);
  const pointOf = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const tieSteps = ties && tieWalk<State, Target, Move, H, Kind>(ties, state, m);
  const carrying =
    spec.carries === undefined
      ? undefined
      : carrier(m, entries, caps, Object.keys(spec.carries.clauses), spec.carries.line);
  const walking: Walking<State, Move, Target, Kind, H> = {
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

/** The steps of the firings the ladder makes from `state` at tier `cap`.
 * Judging a move, the walk is aimed at its facts and runs until `judging`
 * says they are made, past the plan's length. */
function stepsAt<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  state: State,
  cap: number,
  judging?: Judging,
): HintStep<Move, H, Kind>[] {
  const { spec } = cx;
  const plan = spec.plan ?? DEFAULT_PLAN;
  const started = ladderWalkOf(spec, state, cap, judging ?? null);
  if (started === null) return [];
  const { walked, walk, caps } = started;
  const { marks: m, settle } = walked;
  const { at, tieSteps, carrying } = walkingAt(cx, walked, caps, {
    state,
    judging: judging ?? null,
  });
  const steps: HintStep<Move, H, Kind>[] = [];
  const goesOn = (fired: number): boolean =>
    judging ? !judging.done(m) : fired < plan && !spec.done?.(state, m);
  for (let fired = 0; goesOn(fired); ) {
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
    if (silent(f, walk.graph, known, judging)) continue;
    const { technique, tied } = firingSteps(
      cx,
      at,
      { f, before, markedBefore, carry },
      steps,
    );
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
  return tieSteps?.plan(steps) ?? steps;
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

/** Push the steps of firing `f` onto `steps`: one for the firing, or one for
 * each group of the squares it decides. */
function firingSteps<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  at: Walking<State, Move, Target, Kind, H>,
  { f, before, markedBefore, carry }: Taking,
  steps: HintStep<Move, H, Kind>[],
): { technique: string; tied: number | null } {
  const { spec } = cx;
  const { state, m, elementAt, index, squaresOf } = at;
  const { says } = spokenOf<SaysOf>(f);
  // An ask's firing is its glance technique's.
  const technique = techniqueOf(f);
  const kind = (
    says.arm === undefined ? technique : `${technique}.${says.arm}`
  ) as Kind;
  const unseen = unseenOn(spec, state, before, m.grid);
  const { decided, seen, own } = decidedBy(spec, at, {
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
  const carriedLines = new Set([...carried.values()].flat());
  const followed: Target[] = placedSince(before, m.grid)
    .filter(
      (c) =>
        (spec.consequences !== false || carriedLines.has(c)) &&
        !seen.has(c) &&
        unseen?.(c, m.grid[c]) !== true,
    )
    .map((c) => spec.target(elementAt(c), m.grid[c]));
  // A step for the firing, or one for each square it decides, which is then
  // the only square the evidence is taken less.
  const each = spec.each?.includes(technique) === true;
  const firing: Firing<State, Move, Target, Kind, H> = {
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
  for (const [leg, group] of stepGroups(spec, decided, followed, each, state).entries())
    groupSteps(cx, firing, { group, leg }, steps);
  return { technique, tied };
}

/** Push the step, or the journey's legs, for `group` of a firing's squares,
 * its `leg`th. */
function groupSteps<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  { group, leg }: { readonly group: Target[]; readonly leg: number },
  steps: HintStep<Move, H, Kind>[],
): void {
  const { spec } = cx;
  const { at, says, kind, followed, tied, before } = firing;
  const { state } = at;
  const targets = [...group, ...followed];
  const look = stepLook(cx, firing, group, leg);
  const step = {
    rung: kind,
    ...stepWords(cx, firing, look, group),
    highlights: stepHighlights(spec, at, look, targets),
    ...spelled(spec, firing),
  };
  const { journey } = spec;
  if (journey === undefined) {
    const whole: HintStep<Move, H, Kind> = {
      ...step,
      move: spec.move(targets, state),
      ...(firing.continued && leg > 0 ? { continuesPrevious: true } : {}),
    };
    if (at.tieSteps === null) steps.push(whole);
    else at.tieSteps.take(steps, whole, tied, says, before);
    return;
  }
  const values = [...new Set(targets.map(spec.want))].sort((a, b) => a - b);
  const legs = values.flatMap((n) =>
    journey.legs(
      targets.filter((t) => spec.want(t) === n),
      before,
      state,
    ),
  );
  for (const [i, move] of legs.entries())
    steps.push({ ...step, move, continuesPrevious: i > 0 });
}

/** A step's words, stated or the game's, and its explanation, their text. */
function stepWords<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  look: StepLook<Target>,
  group: readonly Target[],
): { explanation: string; words: Sentence } {
  const { spec, stated, say } = cx;
  const { says, kind } = firing;
  // The squares it decides, and apart from them the marks it sets.
  const setMarks = group.filter((t) => cx.isMark(t) || cx.isTie(t));
  const clauses = clausesOf(
    stated[kind] ?? null,
    { step: says.wording ?? 0, fact: look.ownFact?.wording ?? 0 },
    {
      squares: look.cells.length,
      overridden: say[firing.technique] !== undefined,
      carries: firing.carried.size > 0,
      where: `${spec.name}: ${kind}`,
    },
  );
  const words =
    clauses !== null
      ? statedWords(cx, firing, look, { setMarks, clauses })
      : overriddenWords(cx, firing, look);
  return { explanation: words.text, words };
}

/** What a step's highlights hold: its targets and the squares it marks, as
 * the game draws them. */
function stepHighlights<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  spec: AnySpec<State, Move, Target, H>,
  { state, pointOf }: Walking<State, Move, Target, Kind, H>,
  look: StepLook<Target>,
  targets: Target[],
): H {
  const marked: Marked<Target> = {
    targets,
    outline: look.outline.map(pointOf),
    stripes: look.stripes.map(pointOf),
    strand: look.strand.map(pointOf),
  };
  return (
    spec.highlights
      ? spec.highlights(marked, state)
      : { targets, strand: marked.strand }
  ) as H;
}

/** A step's reference: the terms of its firing the board spells, where its
 * technique has any. */
function spelled<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  spec: AnySpec<State, Move, Target, H>,
  { technique, says }: Firing<State, Move, Target, Kind, H>,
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
function stepLook<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  group: readonly Target[],
  leg: number,
): StepLook<Target> {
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
      `${spec.name}: ${kind} marks`,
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
function statedWords<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  look: StepLook<Target>,
  {
    setMarks,
    clauses,
  }: { readonly setMarks: readonly Target[]; readonly clauses: Clauses },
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
            ringKind: elements.ringKind as MarkKind<Point>,
            ringNoun: elements.ringNoun(state, cells.map(ring)),
            ringAt: (e: number) => ring(decidedAt(cells, at.index, e)),
          }),
      later: firing.continued && leg > 0,
      ...(spec.termKinds === undefined ? {} : { termKinds: spec.termKinds }),
      at: pointOf,
      ring: cells.map(ring),
      placing: (n: number) => cells.filter((t) => spec.want(t) === n).map(ring),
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
function decidedAt<Target extends Point>(
  cells: readonly Target[],
  index: (t: Target) => number,
  e: number,
): Target {
  const target = cells.find((t) => index(t) === e);
  if (target === undefined)
    throw new Error(`stated hint: a ring on element ${e}, which the step leaves alone`);
  return target;
}

/** Each carried clause a firing's step adds, with the lines it rings. */
function carriedClauses<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  spec: AnySpec<State, Move, Target, H>,
  { at, carried, followed }: Firing<State, Move, Target, Kind, H>,
): { clause: string; ring: Point[] }[] {
  const followedAt = (e: number): Target =>
    followed.find((t) => at.index(t) === e) as Target;
  return Object.entries(spec.carries?.clauses ?? {}).flatMap(([id, clause]) => {
    const lines = carried.get(id);
    return lines === undefined
      ? []
      : [{ clause, ring: lines.map((e) => ringed(spec.elements, followedAt(e))) }];
  });
}

/** The roles a stated step marks, as its words take them. */
function statedMarks<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  { spec }: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  { cells, outline, stripes, strand, bySort }: StepLook<Target>,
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

/** A step's words from the sentence the game writes for its technique. */
function overriddenWords<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  { spec, say }: FiringCx<State, Move, Target, Kind, H>,
  firing: Firing<State, Move, Target, Kind, H>,
  { leg, cells, outline, stripes, strand }: StepLook<Target>,
): Sentence {
  const { at, says, own, followed } = firing;
  const { state, pointOf } = at;
  const override = say[firing.technique] as NonNullable<(typeof say)[string]>;
  return override(
    {
      terms: says.terms,
      arm: says.arm,
      facts: cells.map((t) => ({ at: bare(t), terms: own.get(at.index(t))?.terms })),
      targets: cells.map(bare),
      outline: outline.map(pointOf),
      stripes: stripes.map(pointOf),
      strand: strand.map(pointOf),
      later: firing.continued && leg > 0,
      at: pointOf,
      consequences: followed.map(bare),
      placing: (n: number) => cells.filter((t) => spec.want(t) === n).map(bare),
    },
    state,
  );
}

/** What Check & save says of the move from `before` to `after`. */
function judgeMoveOf<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  before: State,
  after: State,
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
      return stepsAt(cx, before, cap, judging);
    },
  );
}

/** The plan from `state`, at the lowest tier with something to say. */
function hintOf<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(cx: FiringCx<State, Move, Target, Kind, H>, state: State): HintResult<Move, H, Kind> {
  const { tiers } = cx.spec;
  const first = tiers ? tiers.lowest(state) : Number.MAX_SAFE_INTEGER;
  let steps = stepsAt(cx, state, first);
  for (let cap = first + 1; tiers && steps.length === 0 && cap < tiers.count; cap++)
    steps = stepsAt(cx, state, cap);
  return steps.length === 0
    ? { ok: false, error: DEDUCTION_EXHAUSTED }
    : { ok: true, steps };
}

/** The squares the move changed must be ones the step asks for, set as it
 * asks; the step then shrinks to the squares not yet set. A journey's leg is
 * judged by its own squares, and the step does not shrink. */
function keepTrackOf<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  m: Move,
  step: HintStep<Move, H>,
  state: State,
): HintTrackVerdict {
  const { spec } = cx;
  const hl = step.highlights;
  if (spec.foreign(m) || !hl) return "off";
  const after = spec.execute(state, m);
  const index = (t: Point): number => elementOf(spec, t, state);
  if (spec.journey !== undefined)
    return trackLeg({
      targets: spec.journey.legTargets(step.move, hl.targets),
      want: spec.want,
      was: (t) => spec.valueAt(state, index(t)),
      now: (t) => spec.valueAt(after, index(t)),
    });
  const { verdict, left } = trackTargets<Target, number, number>({
    targets: hl.targets,
    changes: changedCells(
      slots(cx, state),
      (i) => slotValue(cx, state, i),
      (i) =>
        i < spec.size(state) &&
        (spec.cleared?.(after, i) === true || spec.byBoard?.(m, i) === true)
          ? slotValue(cx, state, i)
          : slotValue(cx, after, i),
    ),
    key: (t) => slotOf(cx, t, state),
    want: spec.want,
    holds: (t) => slotValue(cx, after, slotOf(cx, t, state)) === spec.want(t),
  });
  if (verdict === "onTrack") {
    Object.assign(step, narrowedTo(cx, step, left, state));
  }
  return verdict;
}

/** A shown step for what is left of it on `state`, or `null` where nothing
 * is. */
function refreshStepOf<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  step: HintStep<Move, H>,
  state: State,
): HintStep<Move, H> | null {
  const hl = step.highlights;
  if (!hl || cx.spec.journey !== undefined) return step;
  const left = hl.targets.filter(
    (t) => slotValue(cx, state, slotOf(cx, t, state)) !== cx.spec.want(t),
  );
  if (left.length === 0) return null;
  return left.length === hl.targets.length
    ? step
    : { ...step, ...narrowedTo(cx, step, left, state) };
}

/** A firing that ties side `tied` asks for the tie, and for nothing else:
 * `decided` gains its target. */
function askTie<State, Target extends Point>(
  {
    ties,
    name,
  }: Pick<AnySpec<State, unknown, Target, { targets: Target[] }>, "ties" | "name">,
  decided: Target[],
  state: State,
  tied: number,
  kind: string,
): void {
  if (ties === undefined || decided.length > 0)
    throw new Error(`${name}: ${kind} ties a side and does more`);
  decided.push(ties.target(state, tied));
}

/** The marks a step sets, a tie or squares' marks, as its words' `{ring mark}`
 * draws them. */
function markingOf<State, Target extends Point>(
  {
    ties,
    marks,
  }: Pick<AnySpec<State, unknown, Target, { targets: Target[] }>, "ties" | "marks">,
  isTie: (t: Target) => boolean,
  set: readonly Target[],
  state: State,
): { marking?: { kind: MarkKind<Point>; els: Point[] } } {
  if (set.length === 0) return {};
  const ring = isTie(set[0]) ? ties?.ring : marks?.ring;
  if (ring === undefined) return {};
  return {
    marking: {
      kind: ring.kind as MarkKind<Point>,
      els: set.map((t) => ring.of(t, state) as Point),
    },
  };
}

/** The squares a firing's `facts` decide, still open as it found them on
 * `before`, each with what it has of its own; then the marks it sets that
 * `markedBefore` lacks, so a link is drawn once its tent is. */
function decidedBy<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  spec: AnySpec<State, Move, Target, H>,
  at: Walking<State, Move, Target, Kind, H>,
  firing: {
    readonly facts: ArrayLike<number>;
    readonly says: SaysOf;
    readonly before: ArrayLike<number>;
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
  const decided: Target[] = [];
  const seen = new Set<number>();
  const own: Own = new Map();
  const marking: Target[] = [];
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
      decided.push(spec.target(elementAt(got.element), got.value));
      continue;
    }
    if (facts[i] !== PLACE || before[c] !== 0 || seen.has(c)) continue;
    seen.add(c);
    // A fact placing which the board draws no differently is no move to ask
    // for.
    if (unseen?.(c, n) === true) continue;
    decided.push(spec.target(elementAt(c), n));
    const fact = says.facts?.[i / 3];
    if (fact !== undefined) own.set(c, fact);
  }
  decided.push(...marking);
  return { decided, seen, own };
}

/** What `step` becomes where only the targets `left` are still to make: its
 * move, its highlights and its words, which count their ringed squares. */
function narrowedTo<
  State,
  Move,
  Target extends Point,
  Kind extends string,
  H extends { targets: Target[] },
>(
  cx: FiringCx<State, Move, Target, Kind, H>,
  step: HintStep<Move, H>,
  left: Target[],
  state: State,
): Pick<HintStep<Move, H>, "move" | "highlights" | "words" | "explanation"> {
  const { spec } = cx;
  const { marks, elements, ringSorts } = spec;
  const narrowed = {
    move: spec.move?.(left, state) ?? step.move,
    highlights: { ...(step.highlights as H), targets: left },
  };
  if (!step.words) return { ...narrowed, explanation: step.explanation };
  const ringKind: MarkKind<Target> = elements?.ringKind ?? CELL;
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
