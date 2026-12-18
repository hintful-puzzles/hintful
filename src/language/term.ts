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

/** What may stand where a term of sort `S` is wanted. */
export type Arg<S> = Term<S> | (S extends "num" ? number : never);

/** The tree of a term or a number. */
function node(x: Term<unknown> | number): Expr {
  if (typeof x !== "number") return x.node;
  // The notation has no negative numeral: `-1` is a negation of 1.
  return x < 0 ? { k: "neg", of: { k: "num", v: -x } } : { k: "num", v: x };
}

/** A term over `tree`, of the sort its caller states. */
const term = <S>(tree: Expr): Term<S> => new Term<S>(tree);

export const call = <S>(fn: string, ...args: (Term<unknown> | number)[]): Term<S> =>
  term({ k: "call", fn, args: args.map(node) });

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
  return names;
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

  plus(this: Num, x: Arg<"num">): Num {
    return term({ k: "bin", op: "+", a: this.node, b: node(x) });
  }
  minus<T>(this: Term<T>, x: Arg<NoInfer<T>>): Term<T> {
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

  in<T>(this: Term<T>, set: Term<SetOf<NoInfer<T>>>): Bool {
    return bin("in", this.node, set.node);
  }
  notIn<T>(this: Term<T>, set: Term<SetOf<NoInfer<T>>>): Bool {
    return bin("notin", this.node, set.node);
  }
  subsetOf<T>(this: Term<SetOf<T>>, set: Term<SetOf<NoInfer<T>>>): Bool {
    return bin("subset", this.node, set.node);
  }
  get size(): S extends SetOf<unknown> ? Num : never {
    return term({ k: "size", of: this.node }) as never;
  }

  /** `{x in S where P}`. */
  where<T>(this: Term<SetOf<T>>, f: (x: Term<T>) => Bool): Term<SetOf<T>> {
    const [x] = parameters(f);
    const where = f(name(x)).node;
    return aggregate("set", [inSet(x, this.node, where)], { k: "name", name: x });
  }
  /** `count(x in S where P)`. */
  count<T>(this: Term<SetOf<T>>, f: (x: Term<T>) => Bool): Num {
    const [x] = parameters(f);
    return aggregate("count", [inSet(x, this.node, f(name(x)).node)], null);
  }
  /** `forall x in S: P`. */
  every<T>(this: Term<SetOf<T>>, f: (x: Term<T>) => Bool): Bool {
    const [x] = parameters(f);
    return quantified("forall", [inSet(x, this.node, null)], f(name(x)).node);
  }
  /** `exists x in S: P`. */
  some<T>(this: Term<SetOf<T>>, f: (x: Term<T>) => Bool): Bool {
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

type Vars = Record<string, Term<unknown>>;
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
    kind: "in" | "let",
    sets: Record<string, Term<unknown>>,
  ): Group<V & W> {
    const added = Object.entries(sets);
    return new Group<V & W>(
      [
        ...this.binders,
        ...added.map(([n, t]) => ({ name: n, kind, of: t.node, where: null })),
      ],
      {
        ...this.vars,
        ...Object.fromEntries(added.map(([n]) => [n, name(n)])),
      } as V & W,
    );
  }

  /** `x in S`. */
  in<M extends Record<string, Term<SetOf<unknown>>>>(
    f: (vars: V) => M,
  ): Group<V & Members<M>> {
    return this.#bound("in", f(this.vars));
  }
  /** `x = t`. */
  let<M extends Vars>(f: (vars: V) => M): Group<V & M> {
    return this.#bound("let", f(this.vars));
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
  sum(f: (vars: V) => Num): Num {
    return aggregate("sum", [...this.binders], f(this.vars).node);
  }
  max(f: (vars: V) => Num): Num {
    return aggregate("max", [...this.binders], f(this.vars).node);
  }
  /** `set(t over …)`. */
  set<T>(f: (vars: V) => Term<T>): Term<SetOf<T>> {
    return aggregate("set", [...this.binders], f(this.vars).node);
  }
  every(f: (vars: V) => Bool): Bool {
    return quantified("forall", [...this.binders], f(this.vars).node);
  }
  some(f: (vars: V) => Bool): Bool {
    return quantified("exists", [...this.binders], f(this.vars).node);
  }
}

/** The first binders of a group. */
export function from<M extends Record<string, Term<SetOf<unknown>>>>(
  sets: M,
): Group<Members<M>> {
  return new Group<Record<never, never>>([], {}).in(() => sets) as Group<Members<M>>;
}
