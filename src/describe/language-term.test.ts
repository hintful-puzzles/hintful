import { describe, expect, it } from "vitest";
import * as BUILDERS from "../language/builtins.ts";
import {
  all,
  any,
  type Cell,
  call,
  filling,
  from,
  type Num,
  name,
  not,
  parameters,
  type SetOf,
  setOf,
  type Term,
  withPlace,
} from "../language/term.ts";
import { BUILTINS } from "./builtins.ts";
import { parse } from "./expr.ts";

const cells = name<SetOf<"cell">>("cells");
const known = (c: Cell) => call<"bool">("known", c);
const value = (c: Cell): Num => call("value", c);
const adj8 = (c: Cell) => call<SetOf<"cell">>("adj8", c);
const within = (c: Cell, r: number) => call<SetOf<"cell">>("within", c, r);
const mines = name<"num">("mines");

/** Each notation, as Mines states it, and the builders' statement of it. */
const SAME: readonly [string, Term<unknown>][] = [
  [
    "{d in cells where not value(d) = 1 and known(d)}",
    cells.where((d) => all(not(value(d).eq(1)), known(d))),
  ],
  ["count(d in cells where value(d) = 1)", cells.count((d) => value(d).eq(1))],
  [
    "mines - count(c in cells where value(c) = 1) >= -1",
    mines.minus(cells.count((c) => value(c).eq(1))).ge(-1),
  ],
  [
    "forall d in cells: d in {a, b} or d not in within(a, 2)",
    cells.every((d) =>
      any(d.in(setOf<"cell">(name("a"), name("b"))), d.notIn(within(name("a"), 2))),
    ),
  ],
  [
    "exists o in cells where |adj8(o)| > 0, i in within(o, 2) where i != o, r = count(d in adj8(i) where known(d)): r >= 0 implies i in adj8(o)",
    from({ o: cells })
      .where(({ o }) => adj8(o).size.gt(0))
      .in(({ o }) => ({ i: within(o, 2) }))
      .where(({ o, i }) => i.ne(o))
      .let(({ i }) => ({ r: adj8(i).count((d) => known(d)) }))
      .some(({ o, i, r }) => r.ge(0).implies(i.in(adj8(o)))),
  ],
  [
    "set(at(x) over x in cells) subset adj8(c)",
    from({ x: cells })
      .set(({ x }) => call<"cell">("at", x))
      .subsetOf(adj8(name("c"))),
  ],
  [
    "sum(x in cells of value(x)) = two * |cells| mod 3",
    from({ x: cells })
      .sum(({ x }) => value(x))
      .eq(name<"num">("two").times(cells.size).mod(3)),
  ],
  [
    "the(q in cells where q != c) in set(at(x) over x in cells)",
    cells.the((q) => q.ne(name("c"))).in(cells.map((x) => call<"cell">("at", x))),
  ],
  [
    "prod(c in cells of value(c)) + min(c in cells of value(c)) = max(a in cells) - sum(a in cells)",
    cells
      .prod((c) => value(c))
      .plus(cells.min((c) => value(c)))
      .eq(
        name<SetOf<"num">>("cells")
          .max((a) => a)
          .minus(name<SetOf<"num">>("cells").sum((a) => a)),
      ),
  ],
  [
    "distinct(value(c) over c in cells) and word(value(s) over s in cells)",
    all(
      cells.distinct((c) => value(c)),
      cells.word((s) => value(s)),
    ),
  ],
  [
    "common(value(s), at(s) over k in cells, s in cells where s != k) = 0",
    from({ k: cells })
      .in(() => ({ s: cells }))
      .where(({ k, s }) => s.ne(k))
      .common(({ s }) => [value(s), call("at", s)])
      .eq(0),
  ],
  [
    "exists fill g of cells from cand where g(c) = 1: true",
    filling({ g: cells }, "cand")
      .where(({ g }) => g.of(name("c")).eq(1))
      .some(() => name("true")),
  ],
  ["with place(c, 1): |adj8(c)|", withPlace(name("c"), 1, adj8(name("c")).size)],
];

describe("a formula built", () => {
  it("is the tree its notation parses to", () => {
    for (const [notation, built] of SAME)
      expect(built.node, notation).toStrictEqual(parse(notation));
  });

  it("calls each built-in by its builder, with as many terms as it takes", () => {
    const names = Object.keys(BUILDERS);
    expect(names.sort()).toEqual([...BUILTINS.keys()].sort());
    const builders = BUILDERS as unknown as Record<
      string,
      (...args: Term<unknown>[]) => Term<unknown>
    >;
    for (const [fn, { arity }] of BUILTINS)
      for (const n of [arity].flat()) {
        const args = Array.from({ length: n }, (_, i) => name(`a${i}`));
        expect(builders[fn](...args).node, fn).toStrictEqual({
          k: "call",
          fn,
          args: args.map((a) => a.node),
        });
      }
  });

  it("reads a lambda's plain parameters and refuses any other", () => {
    expect(parameters((a: Cell, b: Cell) => [a, b])).toEqual(["a", "b"]);
    expect(() => parameters(({ a }: { a: Cell }) => a)).toThrow("no plain parameter");
  });

  it("refuses the wrong sort where the typecheck can see it", () => {
    const c = name<"cell">("c");
    // @ts-expect-error a cell is not ordered
    c.lt(1);
    // @ts-expect-error a number is no member of a set of cells
    name<"num">("n").in(cells);
    // @ts-expect-error a cell has no size
    c.size.gt(0);
    // @ts-expect-error `and` joins truths
    all(c);
  });
});
