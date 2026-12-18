/**
 * The formula language's built-in functions, each defined once with its
 * three readings beside each other: the TypeScript the compiler generates,
 * the evaluator's value on a board, and the z3 term the soundness checker
 * builds. A reader looks a built-in up by name; a reading missing from an
 * entry is a type error, so a new built-in cannot be added to only one.
 *
 * An entry reads `Expr` arguments already compiled (`code`), evaluated
 * (`evaluate`) or translated (`z3`), never a formula's text.
 *
 * `z3` is absent only where the checker refuses the built-in; `REFUSED_BY_Z3`
 * lists those, and `describe-check.ts` reads it. `research/` implements
 * {@link Z3Host}, so `src/` takes no dependency on `z3-solver`.
 */

import type { GridSpace } from "../engine/solve/describe-runtime.ts";
import {
  CompileError,
  type ElemSort,
  type Env,
  elem,
  MASK_IN_WIDE,
  NUM,
  type Sort,
  setOf,
  show,
  type Val,
} from "./compile-sorts.ts";
import type { Ctx } from "./evaluate.ts";
import { asNum, type Value } from "./space.ts";

/** The types a z3 reading works in, which the checker fills in. */
export interface Z3Types {
  /** What a formula's term is: a number, a truth, an element, a set, ... */
  readonly value: unknown;
  /** A number, concrete or a z3 term. */
  readonly num: unknown;
  /** A truth, concrete or a z3 term. */
  readonly bool: unknown;
}

/** What a z3 reading may ask of the checker: the checker holds the board and
 * z3, and this is all of it an entry in the table sees. */
export interface Z3Host<Z extends Z3Types> {
  /** The number a term stands for; throws where it is not one. */
  num(v: Z["value"], fn: string): Z["num"];
  /** A number as a term. */
  numValue(n: Z["num"]): Z["value"];
  lit(n: number): Z["num"];
  /** The number, where it is concrete. */
  constant(n: Z["num"]): number | null;
  ite(c: Z["bool"], a: Z["num"], b: Z["num"]): Z["num"];
  /** `a - b`. */
  sub(a: Z["num"], b: Z["num"]): Z["num"];
  cmp(op: "=" | "<" | "<=" | ">" | ">=", a: Z["num"], b: Z["num"]): Z["bool"];
  and(...xs: Z["bool"][]): Z["bool"];
  or(...xs: Z["bool"][]): Z["bool"];
  /** Whether bit `d` of the number is one, by arithmetic. */
  bitIsOne(a: Z["num"], d: number): Z["bool"];
  /** The board's largest value. */
  readonly top: number;
  /** The set of the board's values `d` for which `member(d)` holds. */
  members(member: (d: number) => Z["bool"]): Z["value"];
  /** The board's space. */
  readonly space: GridSpace;
  /** `f` of whichever element the term is, `-1` none, under its guard. */
  each(v: Z["value"], fn: string, f: (id: number) => Z["value"]): Z["value"];
  /** The element `id` of a sort, `-1` of sort "none" being none. */
  element(sort: string, id: number): Z["value"];
  /** The set of these elements of a sort. */
  elements(sort: string, ids: readonly number[]): Z["value"];
}

export interface Builtin {
  /** How many arguments it takes. */
  readonly arity: number;
  /** The sort of the call, or a {@link CompileError}. */
  readonly sig: (args: readonly Sort[], fn: string) => Sort;
  /** The TypeScript for the call, its arguments compiled. */
  readonly code: (args: readonly Val[], env: Env) => string;
  /** The call's value on a board. */
  readonly evaluate: (args: readonly Value[], ctx: Ctx) => Value;
  /** The call as z3 reads it. */
  readonly z3?: <Z extends Z3Types>(
    args: readonly Z["value"][],
    host: Z3Host<Z>,
  ) => Z["value"];
}

/** The built-ins the soundness checker refuses, by name. */
export const REFUSED_BY_Z3: ReadonlySet<string> = new Set();

/** `want` of an argument's sort, as `expect` words it. */
function wantNum(s: Sort, fn: string): void {
  if (s.k !== "num") throw new CompileError(`${fn}: expected num, got ${show(s)}`);
}

function ints(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

function wantElem(s: Sort, e: ElemSort, fn: string): void {
  if (!(s.k === "elem" && s.e === e) && s.k !== "none")
    throw new CompileError(`${fn}: expected a ${e}, got ${show(s)}`);
}

/** The evaluator's reading of a lookup the space defines, by its name. */
function ofSpace(fn: string): Builtin["evaluate"] {
  return (args, ctx) => {
    const read = ctx.space.fns.get(fn);
    if (read === undefined) throw new ReferenceError(`unknown function "${fn}"`);
    return read([...args]);
  };
}

/** What a lookup reads of none: the number -1, the element none, no members of
 * a sort, or (`null`) nothing, which the checker refuses. */
type OfNone = "number" | "element" | ElemSort | null;

/** A lookup of one element: `table` is the space's array for it, the answer
 * an element (`one`) or a set (`many`) of `to`. */
function lookup(
  fn: string,
  from: ElemSort,
  table:
    | "rowOf"
    | "colOf"
    | "peers"
    | "adj4"
    | "adj8"
    | "unitsOf"
    | "sight"
    | "opposite"
    | "cellCorners",
  to: ElemSort,
  shape: "one" | "many",
  ofNone: OfNone,
): Builtin {
  return {
    arity: 1,
    sig: ([x]) => {
      wantElem(x, from, fn);
      return shape === "one" ? elem(to) : setOf(elem(to));
    },
    code: ([x]) => `sp.${table}[${x.code}]`,
    evaluate: ofSpace(fn),
    z3: (args, h) =>
      h.each(args[0], fn, (c) => {
        if (c < 0) {
          if (ofNone === null) throw new Error(`${fn} of none`);
          return ofNone === "element"
            ? h.element("none", -1)
            : h.elements(ofNone as ElemSort, []);
        }
        const at = h.space[table][c];
        return typeof at === "number" ? h.element(to, at) : h.elements(to, at);
      }),
  };
}

/** `x(c)` and `y(c)`, a cell's column and row. */
function coordinate(
  fn: "x" | "y",
  code: (c: string) => string,
  at: (c: number, w: number) => number,
): Builtin {
  return {
    arity: 1,
    sig: ([c]) => {
      wantElem(c, "cell", fn);
      return NUM;
    },
    code: ([c]) => code(c.code),
    evaluate: ofSpace(fn),
    z3: (args, h) =>
      h.each(args[0], fn, (c) => h.numValue(h.lit(c < 0 ? -1 : at(c, h.space.w)))),
  };
}

// --- numbers ------------------------------------------------------------------

const abs: Builtin = {
  arity: 1,
  sig: ([x], fn) => {
    wantNum(x, fn);
    return NUM;
  },
  code: ([x]) => `Math.abs(${x.code})`,
  evaluate: ([x]) => Math.abs(asNum(x, "abs")),
  z3: (args, h) => {
    const a = h.num(args[0], "abs");
    const known = h.constant(a);
    return h.numValue(
      known !== null
        ? h.lit(Math.abs(known))
        : h.ite(h.cmp("<", a, h.lit(0)), h.sub(h.lit(0), a), a),
    );
  },
};

/** A number's one bits are a set of numbers as the mask holds one; none, a
 * number below 0, has none. */
const bits: Builtin = {
  arity: 1,
  sig: ([x], fn) => {
    wantNum(x, fn);
    return setOf(NUM);
  },
  code: ([x]) => `Math.max(0, ${x.code})`,
  evaluate: ([x]) => {
    const n = asNum(x, "bits");
    return ints(0, 31).filter((b) => n >= 0 && ((n >> b) & 1) === 1);
  },
  // Each of the board's values is a member where that bit of the number is
  // one, and none is where the number is below 0. An unknown number is read
  // by cases up to the board's word, every number whose bits reach no further
  // than `top`'s, since z3 left with `div` and `mod` on a Subsets board could
  // not find even one answer in 17 minutes (2026-11-09); past the word, by
  // arithmetic.
  z3: (args, h) => {
    const a = h.num(args[0], "bits");
    const known = h.constant(a);
    if (known !== null) return h.members((d) => known >= 0 && ((known >> d) & 1) === 1);
    const word = 2 ** Math.max(1, Math.ceil(Math.log2(h.top + 1)));
    return h.members((d) =>
      h.or(
        ...ints(0, word - 1)
          .filter((v) => ((v >> d) & 1) === 1)
          .map((v) => h.cmp("=", a, h.lit(v))),
        h.and(h.cmp(">=", a, h.lit(word)), h.bitIsOne(a, d)),
      ),
    );
  },
};

const range: Builtin = {
  arity: 2,
  sig: ([lo, hi], fn) => {
    wantNum(lo, fn);
    wantNum(hi, fn);
    return setOf(NUM);
  },
  code: ([lo, hi], env) => {
    if (env.wide) throw new CompileError(MASK_IN_WIDE);
    env.used.add("rangeMask");
    return `rangeMask(${lo.code}, ${hi.code})`;
  },
  evaluate: ([lo, hi]) => ints(asNum(lo, "range"), asNum(hi, "range")),
  // Each member under its being between the ends, which may be unknown.
  z3: (args, h) => {
    const a = h.num(args[0], "range");
    const b = h.num(args[1], "range");
    return h.members((d) => h.and(h.cmp(">=", h.lit(d), a), h.cmp("<=", h.lit(d), b)));
  },
};

/** Every built-in, by the name a formula calls it. */
export const BUILTINS: ReadonlyMap<string, Builtin> = new Map<string, Builtin>([
  ["abs", abs],
  ["bits", bits],
  ["range", range],
  ["row", lookup("row", "cell", "rowOf", "line", "one", "element")],
  ["col", lookup("col", "cell", "colOf", "line", "one", "element")],
  ["peers", lookup("peers", "cell", "peers", "cell", "many", null)],
  ["adj4", lookup("adj4", "cell", "adj4", "cell", "many", "cell")],
  ["adj8", lookup("adj8", "cell", "adj8", "cell", "many", "cell")],
  ["units_of", lookup("units_of", "cell", "unitsOf", "line", "many", null)],
  ["corners", lookup("corners", "cell", "cellCorners", "corner", "many", "corner")],
  ["sight", lookup("sight", "slot", "sight", "cell", "many", null)],
  ["opposite", lookup("opposite", "slot", "opposite", "slot", "one", null)],
  [
    "x",
    coordinate(
      "x",
      (c) => `(${c} % sp.w)`,
      (c, w) => c % w,
    ),
  ],
  [
    "y",
    coordinate(
      "y",
      (c) => `((${c} / sp.w) | 0)`,
      (c, w) => (c / w) | 0,
    ),
  ],
]);
