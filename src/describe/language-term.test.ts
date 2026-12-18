import { describe, expect, it } from "vitest";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  parameters,
  type SetOf,
  setOf,
  type Term,
} from "../language/term.ts";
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
];

describe("a formula built", () => {
  it("is the tree its notation parses to", () => {
    for (const [notation, built] of SAME)
      expect(built.node, notation).toStrictEqual(parse(notation));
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
