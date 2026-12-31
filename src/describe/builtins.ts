/**
 * The formula language's built-in functions, one entry each: how many
 * arguments it takes, what the compiler's passes may take it to do
 * ({@link Traits}), and the TypeScript the compiler generates for it, which
 * the game runs. A pass looks a built-in up by name. The soundness checker
 * keeps its z3 reading of each in a record keyed by {@link BuiltinName}, so an
 * entry added here without one does not typecheck.
 *
 * An entry reads arguments already compiled, never a formula's text. A name a
 * description declares (a table, a mark, a relation, a definition) is not a
 * built-in. A call that reads its arguments unevaluated is one of the
 * {@link FORMS}, which the compiler reads itself.
 */

import { entryOf } from "../engine/contract/entry-of.ts";
import type { FootprintStep } from "../engine/solve/describe-runtime.ts";
import { BOARD_BUILTINS } from "./builtins-board.ts";
import { GEOMETRY_BUILTINS } from "./builtins-geometry.ts";
import { VALUE_BUILTINS } from "./builtins-values.ts";
import type { Env, Out, Val } from "./compile-sorts.ts";

/**
 * What a call may read of what a deduction changes:
 * - `nothing`: the board, the clues and its arguments;
 * - `placed`: marks a placement changes;
 * - `bound`: a bound off those marks, which a placement can only narrow, so
 *   one kept across a placement is still true;
 * - `struck`: marks a strike or a join changes too, which no placement tells of;
 * - `naming`: the mark naming an element a cell;
 * - `relation`: the relation over the edges, where the description keeps one.
 */
export type Reads = "nothing" | "placed" | "bound" | "struck" | "naming" | "relation";

/**
 * The boards that have it: `any`; `rect`, only a board with a rectangle's
 * geometry; `edges`, one with edges, a tiling among them; `tiling`, only a
 * tiling; `laid`, only a board of lines laid across pegs.
 */
export type Board = "any" | "rect" | "edges" | "tiling" | "laid";

/** What a call costs as the board grows; `null` on an entry for a lookup. */
export interface Cost {
  /** Whether a term calling it walks a line or the board, so is worth
   * computing once. */
  readonly walks: boolean;
  /** Whether it counts as a loop in how deep a term's loops nest. */
  readonly nests: boolean;
  /** The runtime functions its generated code walks by, and what they walk. */
  readonly code: {
    readonly over: "line" | "board";
    readonly as: readonly string[];
  } | null;
}

/**
 * How a footprint (`footprint.ts`) follows a call: `whole`, it does not;
 * `value`, a number, a truth or a set of numbers read off its arguments;
 * `member`, one of its first argument's members; `steps`, from an element to
 * the elements a tiling's tables give beside it, by the argument's sort; the
 * rest, each by a rule of its own there.
 */
export type Following =
  | "whole"
  | "value"
  | "member"
  | "mark-read"
  | "fact"
  | "before"
  | "relate"
  | "related"
  | "across-edge"
  | "group"
  | {
      readonly steps: Partial<Record<Placed, readonly [FootprintStep, Placed]>>;
    };

/** The elements a tiling's tables step between. */
type Placed = "cell" | "edge" | "face" | "angle";

/** What the compiler's passes may take a call to do. Every entry says all of
 * it, so a new one cannot be classified by being left out. */
export interface Traits {
  readonly reads: Reads;
  /** Whether it changes the marks, so that what was computed before it may
   * no longer hold. */
  readonly makesFact: boolean;
  readonly board: Board;
  /** Whether it can be computed wherever its arguments are bound, ahead of
   * the loop or the guard around it: it reads no candidate, binds no name,
   * makes no fact and cannot throw. */
  readonly early: boolean;
  /** Whether the violation check may evaluate it: it reads no value of the
   * answer beyond what its arguments do. `false` is always safe. */
  readonly answerFree: boolean;
  readonly cost: Cost | null;
  readonly footprint: Following;
}

/** What an entry is compiled in. */
export interface Call {
  /** The name it was called by, for its errors and its generated code. */
  readonly fn: string;
  readonly env: Env;
  readonly out: Out;
  /** The function from a cell to the cell its value names by the answer's
   * `to`, as code. */
  namedBy(): string;
  /** Makes a fact with what its technique says of it, on a hint's path;
   * `null` where nothing is said of a fact. */
  readonly says: ((fn: "strike" | "place", c: string, d: Val) => void) | null;
}

export interface Builtin extends Traits {
  /** How many arguments it takes. */
  readonly arity: number | readonly number[];
  /** Whether this board has it: where it has not, the name is free for a
   * description's definition. */
  readonly when?: (env: Env) => boolean;
  /** The call, its arguments compiled; throws a `CompileError` where their
   * sorts do not fit. */
  readonly compile: (args: readonly Val[], call: Call) => Val;
}

const TABLE = {
  ...VALUE_BUILTINS,
  ...GEOMETRY_BUILTINS,
  ...BOARD_BUILTINS,
} satisfies Record<string, Builtin>;

export type BuiltinName = keyof typeof TABLE;

/** Every built-in, by the name a formula calls it. */
export const BUILTINS: ReadonlyMap<string, Builtin> = new Map<string, Builtin>(
  Object.entries(TABLE),
);

/** A bent sightline, read off the sets the mirrors of a clue kind deal. */
const bentSight = (walks: boolean): Traits => ({
  reads: "nothing",
  makesFact: false,
  board: "any",
  early: true,
  answerFree: false,
  cost: walks ? { walks: true, nests: false, code: null } : null,
  footprint: "whole",
});

/** The calls the compiler reads itself, their arguments unevaluated. A bent
 * `sight(s, M)` shares the straight `sight`'s entry. */
const FORMS: Readonly<Record<string, Traits>> = {
  clue: {
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "value",
  },
  latin: {
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
  },
  sight_direct: bentSight(true),
  sight_bent: bentSight(true),
  sight_twice: bentSight(true),
  sight_exit: bentSight(false),
};

/** The traits of the built-in or the form called `fn`; `null` for a
 * name a description declares. */
export function traitsOf(fn: string): Traits | null {
  return BUILTINS.get(fn) ?? entryOf(FORMS, fn);
}

/** A pattern matching generated code that walks `over`, read off every
 * entry's {@link Cost.code}. */
export function walkingCode(over: "line" | "board"): RegExp {
  let made = WALKING.get(over);
  if (made === undefined) {
    const names = [...BUILTINS.values()].flatMap((b) =>
      b.cost?.code?.over === over ? b.cost.code.as : [],
    );
    made = new RegExp(`\\b(${names.join("|")})\\(`);
    WALKING.set(over, made);
  }
  return made;
}

const WALKING = new Map<"line" | "board", RegExp>();
