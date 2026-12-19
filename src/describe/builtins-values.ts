/**
 * The built-ins over numbers and sets, and the lookups of the space: entries
 * of the table in `builtins.ts`.
 */

import type { Builtin } from "./builtins.ts";
import {
  BOOL,
  CompileError,
  type ElemSort,
  elem,
  expect,
  expectElem,
  isArray,
  isMask,
  MASK_IN_WIDE,
  NUM,
  once,
  type Sort,
  sameSort,
  setOf,
  show,
  timesOf,
} from "./compile-sorts.ts";

function wantNum(s: Sort, fn: string): void {
  if (s.k !== "num") throw new CompileError(`${fn}: expected num, got ${show(s)}`);
}

function wantElem(s: Sort, e: ElemSort, fn: string): void {
  if (!(s.k === "elem" && s.e === e) && s.k !== "none")
    throw new CompileError(`${fn}: expected a ${e}, got ${show(s)}`);
}

/** A lookup of one element: `table` is the space's array for it, the answer
 * an element (`one`) or a set (`many`) of `to`. */
function lookup(
  from: ElemSort,
  table: string,
  to: ElemSort,
  shape: "one" | "many",
  traits: Pick<Builtin, "board" | "early" | "answerFree" | "cost">,
): Builtin {
  return {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    footprint: "whole",
    ...traits,
    compile: ([x], { fn }) => {
      wantElem(x.sort, from, fn);
      return {
        code: `sp.${table}[${x.code}]`,
        sort: shape === "one" ? elem(to) : setOf(elem(to)),
      };
    },
  };
}

/** `x(c)` and `y(c)`, a cell's column and row. */
function coordinate(code: (c: string) => string): Builtin {
  return {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "whole",
    compile: ([c], { fn }) => {
      wantElem(c.sort, "cell", fn);
      return { code: code(c.code), sort: NUM };
    },
  };
}

/** `index(x, L)` and `before(x, L)`: where `x` stands in the ordered set
 * `L`, and the members before it. */
const inOrder = (traits: Pick<Builtin, "early" | "footprint">): Builtin => ({
  arity: 2,
  reads: "nothing",
  makesFact: false,
  board: "any",
  answerFree: false,
  cost: null,
  ...traits,
  compile: ([x, L], { fn, env }) => {
    if (!isArray(L.sort) || L.sort.k !== "set" || !sameSort(x.sort, L.sort.of))
      throw new CompileError(`${fn}(${show(x.sort)}, ${show(L.sort)})`);
    if (fn === "before") {
      env.used.add("before");
      return { code: `before(${x.code}, ${L.code})`, sort: L.sort };
    }
    // A name bound by a loop over the same array is at the loop's counter,
    // and the space numbers its own elements in the order it lists them.
    if (x.pos?.arr === L.code) return { code: x.pos.i, sort: NUM };
    if (
      L.code === "sp.cells" ||
      L.code === "sp.slots" ||
      L.code === "sp.lines" ||
      L.code === "sp.corners" ||
      L.code === "sp.points" ||
      L.code === "sp.edges" ||
      L.code.startsWith("facesOf(")
    )
      return { code: x.code, sort: NUM };
    return { code: `${L.code}.indexOf(${x.code})`, sort: NUM };
  },
});

export const VALUE_BUILTINS = {
  abs: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "value",
    compile: ([x], { fn }) => {
      wantNum(x.sort, fn);
      return { code: `Math.abs(${x.code})`, sort: NUM };
    },
  },
  // A number's one bits are a set of numbers as the mask holds one; none, a
  // number below 0, has none.
  bits: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "value",
    compile: ([x], { fn }) => {
      wantNum(x.sort, fn);
      return { code: `Math.max(0, ${x.code})`, sort: setOf(NUM) };
    },
  },
  range: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "value",
    compile: ([lo, hi], { fn, env }) => {
      wantNum(lo.sort, fn);
      wantNum(hi.sort, fn);
      if (env.wide) throw new CompileError(MASK_IN_WIDE);
      env.used.add("rangeMask");
      return { code: `rangeMask(${lo.code}, ${hi.code})`, sort: setOf(NUM) };
    },
  },
  times: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([d], { fn, env }) => {
      expect(d, "num", fn);
      return { code: timesOf(d.code, env), sort: NUM };
    },
  },
  on_grid: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([a, b], { fn, out }) => {
      expect(a, "num", fn);
      expect(b, "num", fn);
      const x = once(a, out);
      const y = once(b, out);
      return {
        code: `(${x.code} >= 0 && ${x.code} < sp.w && ${y.code} >= 0 && ${y.code} < sp.h)`,
        sort: BOOL,
      };
    },
  },
  subsets: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([s]) => {
      if (s.sort.k !== "set") throw new CompileError(`subsets of ${show(s.sort)}`);
      return { code: s.code, sort: { k: "subsets", of: s.sort } };
    },
  },
  first: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "member",
    compile: ([s], { env, out }) => {
      if (s.sort.k === "cands") return { code: `b.candFirst(${s.code})`, sort: NUM };
      if (isMask(s.sort)) {
        env.used.add("least");
        return { code: `least(${s.code})`, sort: NUM };
      }
      if (s.sort.k !== "set") throw new CompileError(`first of ${show(s.sort)}`);
      const a = once(s, out);
      return { code: `(${a.code}.length > 0 ? ${a.code}[0] : -1)`, sort: s.sort.of };
    },
  },
  nth: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "member",
    compile: ([L, i], { fn, env }) => {
      expect(i, "num", fn);
      if (L.sort.k === "list") {
        // A list's member, none past either end.
        env.used.add("nth");
        return { code: `nth(${L.code}, ${i.code})`, sort: NUM };
      }
      if (!isArray(L.sort) || L.sort.k !== "set")
        throw new CompileError(`nth of ${show(L.sort)}: not an ordered set or a list`);
      return { code: `(${L.code}[${i.code}] ?? -1)`, sort: L.sort.of };
    },
  },
  index: inOrder({ early: true, footprint: "value" }),
  before: inOrder({ early: false, footprint: "before" }),
  row: lookup("cell", "rowOf", "line", "one", {
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
  }),
  col: lookup("cell", "colOf", "line", "one", {
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
  }),
  peers: lookup("cell", "peers", "cell", "many", {
    board: "rect",
    early: false,
    answerFree: true,
    cost: null,
  }),
  adj4: lookup("cell", "adj4", "cell", "many", {
    board: "rect",
    early: false,
    answerFree: true,
    cost: null,
  }),
  adj8: lookup("cell", "adj8", "cell", "many", {
    board: "rect",
    early: false,
    answerFree: true,
    cost: null,
  }),
  units_of: lookup("cell", "unitsOf", "line", "many", {
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
  }),
  corners: lookup("cell", "cellCorners", "corner", "many", {
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
  }),
  sight: lookup("slot", "sight", "cell", "many", {
    board: "any",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: null },
  }),
  opposite: lookup("slot", "opposite", "slot", "one", {
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
  }),
  x: coordinate((c) => `(${c} % sp.w)`),
  y: coordinate((c) => `((${c} / sp.w) | 0)`),
  cell: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "whole",
    compile: ([x, y], { fn }) => {
      expect(x, "num", fn);
      expect(y, "num", fn);
      return { code: `(${y.code} * sp.w + ${x.code})`, sort: elem("cell") };
    },
  },
  // A corner's diagonal pairs each sum to its first and last cells' sum.
  across: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([corner, c], { fn, out }) => {
      expectElem(corner, "corner", fn);
      const k = once(corner, out);
      const cs = `sp.cornerCells[${k.code}]`;
      expectElem(c, "cell", fn);
      return { code: `(${cs}[0] + ${cs}[3] - ${c.code})`, sort: elem("cell") };
    },
  },
} satisfies Record<string, Builtin>;
