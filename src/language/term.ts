/**
 * A formula as a description writes it: a {@link Term} holds the tree it
 * builds and, for the typecheck alone, its sort. A lambda given to a builder
 * is called once, at build time, with a term naming its variable, so the
 * result is a tree.
 *
 * The sorts here report a mistake in the editor. The compiler checks them
 * again, since a tree read as data passed no builder.
 *
 * The idea that the classes building a language are its grammar is Browne's,
 * "A Class Grammar for General Games" (2016), for Ludii.
 */

import type { AggFn, Binder, BinOp, Expr } from "./formula.ts";

export interface SetOf<S> {
  readonly set: S;
}

export type Num = Term<"num">;
export type Bool = Term<"bool">;
export type Cell = Term<"cell">;
/** A clue's list of numbers, or the lengths of a line's runs. */
export type List = Term<"list">;

/** What may stand where a term of sort `S` is wanted. */
export type Arg<S> = [S] extends [never]
  ? // A name whose sort only the compiler knows.
    Term<unknown> | number
  : Term<S> | (S extends "num" ? number : never);

/** The tree of a term or a number. */
function node(x: Term<unknown> | number): Expr {
  if (typeof x !== "number") return x.node;
  // The notation has no negative numeral: `-1` is a negation of 1.
  return x < 0 ? { k: "neg", of: { k: "num", v: -x } } : { k: "num", v: x };
}

/** The element a term of sort `T` is compared with: any, where only the
 * compiler knows `T`. */
export type Loose<T> = [T] extends [never] ? unknown : T;

/** `T`, a set of anything where its members are of no sort. */
type Like<T> = T extends SetOf<infer E> ? SetOf<Loose<E>> : T;

/** The member a lambda is given of a set of `T`: of any sort, where only the
 * compiler knows the set's. */
type Member<T> = unknown extends T ? never : T;

/** A term over `tree`, of the sort its caller states. */
const term = <S>(tree: Expr): Term<S> => new Term<S>(tree);

export const call = <S>(fn: string, ...args: (Term<unknown> | number)[]): Term<S> =>
  term({ k: "call", fn, args: args.map(node) });

/** A number where a term is wanted, as before a minus. */
export const num = (v: number): Num => term(node(v));

export const name = <S>(n: string): Term<S> => term({ k: "name", name: n });

const bin = (op: BinOp, a: Expr, b: Expr): Bool => term({ k: "bin", op, a, b });

/**
 * A lambda's parameter names, which name the binders it makes, so that a
 * variable is named once. A description's lambdas take plain identifiers.
 */
export function parameters(f: (...args: never[]) => unknown): string[] {
  const found = /^\s*(?:\(([^)]*)\)|([A-Za-z_$][\w$]*))\s*=>/.exec(f.toString());
  if (found === null) throw new Error(`not an arrow function: ${f}`);
  const names = (found[1] ?? found[2])
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p !== "");
  for (const p of names)
    if (!/^[A-Za-z_]\w*$/.test(p)) throw new Error(`no plain parameter: ${f}`);
  // An underscore only says the body reads no such name.
  return names.map((p) => p.replace(/^_/, ""));
}

export class Term<S> {
  protected declare readonly sort?: S;
  readonly node: Expr;

  constructor(tree: Expr) {
    this.node = tree;
  }

  eq<T>(this: Term<T>, x: Arg<NoInfer<T>>): Bool {
    return bin("=", this.node, node(x));
  }
  ne<T>(this: Term<T>, x: Arg<NoInfer<T>>): Bool {
    return bin("!=", this.node, node(x));
  }
  lt(this: Num, x: Arg<"num">): Bool {
    return bin("<", this.node, node(x));
  }
  le(this: Num, x: Arg<"num">): Bool {
    return bin("<=", this.node, node(x));
  }
  gt(this: Num, x: Arg<"num">): Bool {
    return bin(">", this.node, node(x));
  }
  ge(this: Num, x: Arg<"num">): Bool {
    return bin(">=", this.node, node(x));
  }

  /** A sum, or the union of two sets. */
  plus<T>(this: Term<T>, x: Arg<Like<NoInfer<T>>>): Term<T> {
    return term({ k: "bin", op: "+", a: this.node, b: node(x) });
  }
  minus<T>(this: Term<T>, x: Arg<Like<NoInfer<T>>>): Term<T> {
    return term({ k: "bin", op: "-", a: this.node, b: node(x) });
  }
  times(this: Num, x: Arg<"num">): Num {
    return term({ k: "bin", op: "*", a: this.node, b: node(x) });
  }
  over(this: Num, x: Arg<"num">): Num {
    return term({ k: "bin", op: "/", a: this.node, b: node(x) });
  }
  mod(this: Num, x: Arg<"num">): Num {
    return term({ k: "bin", op: "mod", a: this.node, b: node(x) });
  }
  neg(this: Num): Num {
    return term({ k: "neg", of: this.node });
  }

  implies(this: Bool, x: Bool): Bool {
    return bin("implies", this.node, x.node);
  }
  iff(this: Bool, x: Bool): Bool {
    return bin("iff", this.node, x.node);
  }

  in<T>(this: Term<T>, set: Term<SetOf<Loose<NoInfer<T>>>>): Bool {
    return bin("in", this.node, set.node);
  }
  notIn<T>(this: Term<T>, set: Term<SetOf<Loose<NoInfer<T>>>>): Bool {
    return bin("notin", this.node, set.node);
  }
  subsetOf<T>(this: Term<SetOf<T>>, set: Term<SetOf<Loose<NoInfer<T>>>>): Bool {
    return bin("subset", this.node, set.node);
  }
  get size(): [S] extends [SetOf<unknown> | "list"] ? Num : never {
    return term({ k: "size", of: this.node }) as never;
  }

  /** `{x in S where P}`. */
  where<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Bool): Term<SetOf<T>> {
    const [x] = parameters(f);
    const where = f(name(x)).node;
    return aggregate("set", [inSet(x, this.node, where)], { k: "name", name: x });
  }
  /** `count(x in S where P)`. */
  count<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Bool): Num {
    const [x] = parameters(f);
    return aggregate("count", [inSet(x, this.node, f(name(x)).node)], null);
  }
  /** `the(x in S where P)`, the one member there is. */
  the<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Bool): Term<T> {
    const [x] = parameters(f);
    return aggregate("the", [inSet(x, this.node, f(name(x)).node)], null);
  }
  /** `set(t over x in S)`. */
  map<T, U>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Term<U>): Term<SetOf<U>> {
    const [x] = parameters(f);
    return aggregate("set", [inSet(x, this.node, null)], f(name(x)).node);
  }
  /** `sum(x in S of t)`. A lambda that gives its member back states the sum
   * of the members, `sum(x in S)`; `prod`, `min` and `max` likewise. */
  sum<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Term<T> | Num): Num {
    const [x] = parameters(f);
    return fold("sum", [inSet(x, this.node, null)], f(name(x)));
  }
  prod<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Term<T> | Num): Num {
    const [x] = parameters(f);
    return fold("prod", [inSet(x, this.node, null)], f(name(x)));
  }
  min<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Term<T> | Num): Num {
    const [x] = parameters(f);
    return fold("min", [inSet(x, this.node, null)], f(name(x)));
  }
  max<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Term<T> | Num): Num {
    const [x] = parameters(f);
    return fold("max", [inSet(x, this.node, null)], f(name(x)));
  }
  /** `distinct(t over x in S)`: no two members give one `t`. */
  distinct<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Num): Bool {
    const [x] = parameters(f);
    return aggregate("distinct", [inSet(x, this.node, null)], f(name(x)).node);
  }
  /** `word(t over x in S)`: the letters spell a word. */
  word<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Num): Bool {
    const [x] = parameters(f);
    return aggregate("word", [inSet(x, this.node, null)], f(name(x)).node);
  }
  /** `forall x in S: P`. */
  every<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Bool): Bool {
    const [x] = parameters(f);
    return quantified("forall", [inSet(x, this.node, null)], f(name(x)).node);
  }
  /** `exists x in S: P`. */
  some<T>(this: Term<SetOf<T>>, f: (x: Term<Member<T>>) => Bool): Bool {
    const [x] = parameters(f);
    return quantified("exists", [inSet(x, this.node, null)], f(name(x)).node);
  }
}

const inSet = (n: string, of: Expr, where: Expr | null): Binder => ({
  name: n,
  kind: "in",
  of,
  where,
});

const aggregate = <S>(fn: AggFn, binders: Binder[], t: Expr | null): Term<S> =>
  term({ k: "agg", fn, binders, where: null, term: t });

/** An aggregate of numbers, whose term is left out where it is the last
 * binder's own member. */
function fold(
  fn: "sum" | "prod" | "min" | "max",
  binders: Binder[],
  t: Term<unknown>,
): Num {
  const own = t.node.k === "name" && t.node.name === binders[binders.length - 1].name;
  return aggregate(fn, binders, own ? null : t.node);
}

const quantified = (q: "forall" | "exists", binders: Binder[], body: Expr): Bool =>
  term({ k: "quant", q, binders, body });

/** `and` of each, read from the left. */
export const all = (first: Bool, ...rest: Bool[]): Bool =>
  rest.reduce((a, b) => bin("and", a.node, b.node), first);

/** `or` of each, read from the left. */
export const any = (first: Bool, ...rest: Bool[]): Bool =>
  rest.reduce((a, b) => bin("or", a.node, b.node), first);

export const not = (x: Bool): Bool => term({ k: "not", of: x.node });

/** `{a, b}`. */
export const setOf = <S>(...elems: Arg<S>[]): Term<SetOf<S>> =>
  term({ k: "set", elems: elems.map((e) => node(e as Term<S> | number)) });

/** A filling's values: an assignment to each member of its set. */
class Filling extends Term<"fill"> {
  readonly #name: string;

  constructor(of: string) {
    super({ k: "name", name: of });
    this.#name = of;
  }

  /** `f(x)`, the value the filling gives `x`. */
  of(x: Term<unknown>): Num {
    return call(this.#name, x);
  }
}

/** `with place(c, d): P`: `body` read on the marks with `cell` holding
 * `value`, nothing else changed and nothing propagated. */
export const withPlace = <S>(
  cell: Term<unknown>,
  value: Arg<"num">,
  body: Term<S>,
): Term<S> => term({ k: "with", cell: cell.node, value: node(value), body: body.node });

type Vars = Record<string, Term<unknown>>;
type Sets = Record<string, Term<SetOf<unknown>>>;
type Fillings<M> = { [K in keyof M]: Filling };
/** Each set's members, under the set's key. */
type Members<M> = {
  [K in keyof M]: M[K] extends Term<SetOf<infer T>> ? Term<T> : never;
};

/**
 * Binders in order, each under the key that names it, as after `forall`:
 * `from({ k: S }).let(({ k }) => ({ c: at(k) })).where(({ c }) => P)`.
 */
export class Group<V extends Vars> {
  readonly binders: readonly Binder[];
  readonly vars: V;

  constructor(binders: readonly Binder[], vars: V) {
    this.binders = binders;
    this.vars = vars;
  }

  #bound<W extends Vars>(
    kind: Binder["kind"],
    sets: Record<string, Term<unknown>>,
    mark?: string,
  ): Group<V & W> {
    const added = Object.entries(sets);
    return new Group<V & W>(
      [
        ...this.binders,
        ...added.map(([n, t]) => ({
          name: n,
          kind,
          of: t.node,
          ...(mark === undefined ? {} : { from: mark }),
          where: null,
        })),
      ],
      {
        ...this.vars,
        ...Object.fromEntries(
          added.map(([n]) => [n, kind === "fill" ? new Filling(n) : name(n)]),
        ),
      } as V & W,
    );
  }

  /** `x in S`. */
  in<M extends Sets>(f: (vars: V) => M): Group<V & Members<M>> {
    return this.#bound("in", f(this.vars));
  }
  /** `x = t`. */
  let<M extends Vars>(f: (vars: V) => M): Group<V & M> {
    return this.#bound("let", f(this.vars));
  }
  /** `fill f of S [from m]`, each assignment of a value to every member of
   * `S`, drawn from the mark `m` where one is said. */
  fill<M extends Sets>(f: (vars: V) => M, mark?: string): Group<V & Fillings<M>> {
    return this.#bound("fill", f(this.vars), mark);
  }
  /** `where P`, filtering the last binder. */
  where(f: (vars: V) => Bool): Group<V> {
    const last = this.binders[this.binders.length - 1];
    if (last.where !== null) throw new Error(`${last.name} has its where`);
    return new Group(
      [...this.binders.slice(0, -1), { ...last, where: f(this.vars).node }],
      this.vars,
    );
  }

  count(): Num {
    return aggregate("count", [...this.binders], null);
  }
  sum(f: (vars: V) => Term<unknown>): Num {
    return fold("sum", [...this.binders], f(this.vars));
  }
  max(f: (vars: V) => Term<unknown>): Num {
    return fold("max", [...this.binders], f(this.vars));
  }
  /** `set(t over …)`. */
  set<T>(f: (vars: V) => Term<T>): Term<SetOf<T>> {
    return aggregate("set", [...this.binders], f(this.vars).node);
  }
  prod(f: (vars: V) => Term<unknown>): Num {
    return fold("prod", [...this.binders], f(this.vars));
  }
  min(f: (vars: V) => Term<unknown>): Num {
    return fold("min", [...this.binders], f(this.vars));
  }
  distinct(f: (vars: V) => Num): Bool {
    return aggregate("distinct", [...this.binders], f(this.vars).node);
  }
  word(f: (vars: V) => Num): Bool {
    return aggregate("word", [...this.binders], f(this.vars).node);
  }
  /** `common(t, u over …)`: how many of the values of `t` pair off with one
   * of `u`. */
  common(f: (vars: V) => readonly [Num, Num]): Num {
    const [a, b] = f(this.vars);
    return aggregate("common", [...this.binders], {
      k: "set",
      elems: [a.node, b.node],
    });
  }
  every(f: (vars: V) => Bool): Bool {
    return quantified("forall", [...this.binders], f(this.vars).node);
  }
  some(f: (vars: V) => Bool): Bool {
    return quantified("exists", [...this.binders], f(this.vars).node);
  }
}

/** The first binders of a group. */
export function from<M extends Sets>(sets: M): Group<Members<M>> {
  return new Group<Record<never, never>>([], {}).in(() => sets) as Group<Members<M>>;
}

/** A group whose first binder is a filling. */
export function filling<M extends Sets>(sets: M, mark?: string): Group<Fillings<M>> {
  return new Group<Record<never, never>>([], {}).fill(() => sets, mark) as Group<
    Fillings<M>
  >;
}

/** Named in a body's constraint, so that the word a step is shown by keeps
 * its literal type. */
interface Shown {
  shown?: "each" | "legs" | "value" | "whole";
}

/** A statement over a group: what `body` states of the variables `head.for`
 * binds, under the same keys as `head`. */
export const rule = <
  V extends Vars,
  // Named so that `on` keeps its literal type.
  H extends Record<string, unknown> & { on?: "place" | "strike" },
  B extends Record<string, unknown> & {
    says?: (Shown & Record<string, unknown>) | object | false;
  },
>(
  head: H & { for: Group<V> },
  body: (vars: V) => B,
): H & { for: Group<V> } & B => ({ ...head, ...body(head.for.vars) });

/** The name a sentence or a formula calls each term by, of the term's sort. */
type Named<T> = {
  [K in keyof T]: T[K] extends Term<infer S>
    ? Term<S>
    : T[K] extends "number"
      ? Num
      : T[K] extends "flag"
        ? Bool
        : Term<never>;
};

/** A step's words: its `terms`, and what `body` says of them by name. */
export const told = <
  const T extends Record<string, unknown>,
  B extends Record<string, unknown> & Shown,
>(
  terms: T,
  body: (names: Named<T>) => B,
): { terms: T } & B => {
  const names = Object.fromEntries(Object.keys(terms).map((k) => [k, name(k)]));
  return { terms, ...body(names as Named<T>) };
};
