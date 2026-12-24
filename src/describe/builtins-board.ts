/**
 * The built-ins that read the position or a clue, or make a fact: the marks,
 * the walks the answer's `to` names, the beams, the runs of a line and a
 * conclusion's facts. Entries of the table in `builtins.ts`.
 */

import type { Builtin, Call } from "./builtins.ts";
import { clueField, edgeStrike } from "./compile-geometry.ts";
import {
  BOOL,
  CompileError,
  chainsKept,
  elem,
  expect,
  expectElem,
  hasRead,
  isSetOf,
  markRead,
  marksRead,
  NUM,
  once,
  setOf,
  show,
  type Val,
} from "./compile-sorts.ts";

/** `value(c)`, `known(c)` and `cand(c)`, the marks of an element. */
const markOf = (traits: Pick<Builtin, "reads" | "early">): Builtin => ({
  arity: 1,
  makesFact: false,
  board: "any",
  answerFree: false,
  cost: null,
  footprint: "mark-read",
  ...traits,
  compile: ([c], { fn, env, out }) => {
    if (env.position !== null)
      throw new CompileError(`${fn}: a position is read by its layers`);
    expectElem(c, env.answerSort, fn);
    return markRead(fn as "value" | "known" | "cand", c, env, out);
  },
});

/** A clue's place, value or per-value: `at(k)`, `v(k)`, `per(k)`. */
const ofClue: Builtin = {
  arity: 1,
  reads: "nothing",
  makesFact: false,
  board: "any",
  early: true,
  answerFree: false,
  cost: null,
  footprint: "whole",
  compile: ([k], { fn, env }) => clueField(fn, k, env),
};

/** A `strike` or a `place`: a fact, true as a term. */
const fact: Builtin = {
  arity: 2,
  reads: "struck",
  makesFact: true,
  board: "any",
  early: false,
  answerFree: false,
  cost: null,
  footprint: "fact",
  compile: (vs, { fn: name, env, out, says }) => {
    const fn = name as "strike" | "place";
    if (!env.concluding) throw new CompileError(`${fn} outside a conclusion`);
    const [at, value] = vs;
    if (
      at.sort.k === "elem" &&
      ((at.sort.e === "edge" && env.answerSort !== "edge") ||
        at.sort.e === "angle" ||
        at.sort.e === "face" ||
        (at.sort.e === "cell" &&
          env.answerSort !== "cell" &&
          env.edgeMarkSort === "cell"))
    )
      return edgeStrike(fn, vs, env, out);
    expectElem(at, env.answerSort, fn);
    const c = once(at, out);
    expect(value, "num", fn);
    const d = once(value, out);
    // A fact that changes nothing is left out, so a binding fires only
    // where its conclusion changes the marks.
    if (says !== null) {
      says(fn, c.code, d);
      return { code: "true", sort: BOOL };
    }
    out.emit(
      fn === "strike"
        ? `if (${hasRead(c.code, d.code, env, d.bit === true)}) { if (fire === null) { b.strikeAt(${c.code}, ${d.code}); changed = true; } else facts.push(STRIKE, ${c.code}, ${d.code}); }`
        : `if (!${marksRead("known", c.code)}) { if (fire === null) { b.placeAt(${c.code}, ${d.code}); changed = true; } else facts.push(PLACE, ${c.code}, ${d.code}); }`,
    );
    env.used.add(fn === "strike" ? "STRIKE" : "PLACE");
    return { code: "true", sort: BOOL };
  },
};

/** The relation over the edges, where the description keeps one (Loopy's
 * pairs), which only a technique reads. */
function relation(
  arity: number,
  footprint: "relate" | "related",
  compile: Builtin["compile"],
): Builtin {
  return {
    arity,
    reads: "relation",
    makesFact: footprint === "relate",
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint,
    when: (env) => env.relation !== null,
    compile: (vs, call) => {
      if (call.env.answer)
        throw new CompileError("a rule reads the answer, never the marks");
      expectElem(vs[0], "edge", call.fn);
      return compile(vs, call);
    },
  };
}

/** `chain(c)` and the walk's other readings name a cell first. */
function cellCode(v: Val, fn: string): string {
  expectElem(v, "cell", fn);
  return v.code;
}

/** `least_start(L, R, k, v)` or `greatest_start`: where run k of the runs R
 * of value v starts at the earliest or the latest on L, over the marks. A
 * hint's words read it. */
const runStart: Builtin = {
  arity: 4,
  reads: "bound",
  makesFact: false,
  board: "rect",
  early: true,
  answerFree: false,
  cost: { walks: true, nests: false, code: { over: "line", as: ["runStart"] } },
  footprint: "whole",
  compile: ([L, R, k, v], { fn, env, out }) => {
    expectElem(L, "line", fn);
    if (R.sort.k !== "list") throw new CompileError(`${fn}(L, R, k, v): R is a list`);
    expect(k, "num", fn);
    expect(v, "num", fn);
    if (env.supposed.length > 0)
      throw new CompileError(`${fn} reads the marks, and no supposition`);
    const held = markRead("value", { code: "_x", sort: elem("cell") }, env, out);
    env.used.add("runStart");
    return {
      code: `runStart(${R.code}, ${k.code}, sp.lineCells[${L.code}].map((_x) => ${held.code}), ${v.code}, ${fn === "greatest_start"})`,
      sort: NUM,
    };
  },
};

/** `beam(s)`, or `beam(s, c, v)` as if cell c held v. */
function beam(vs: readonly Val[], { fn, env }: Call): Val {
  const [s, c, v] = vs;
  expectElem(s, "slot", fn);
  if (env.supposed.length > 0) throw new CompileError("a beam is not read under with");
  if (env.answer) {
    if (vs.length === 3) throw new CompileError("a rule reads beam(s) alone");
    if (env.answer.partial) {
      env.used.add("beamIn");
      return { code: `beamIn(sp, g, ${s.code})`, sort: NUM };
    }
    env.used.add("beamOf");
    return { code: `beamOf(sp, g, ${s.code})`, sort: NUM };
  }
  env.used.add("beam");
  if (vs.length === 1) return { code: `beam(sp, b, ${s.code})`, sort: NUM };
  expect(v, "num", fn);
  return { code: `beam(sp, b, ${s.code}, ${cellCode(c, fn)}, ${v.code})`, sort: NUM };
}

export const BOARD_BUILTINS = {
  known: markOf({ reads: "placed", early: true }),
  value: markOf({ reads: "placed", early: true }),
  cand: markOf({ reads: "struck", early: false }),
  at: { ...ofClue, answerFree: true },
  per: ofClue,
  v: ofClue,
  strike: fact,
  // A placement asks only whether the cell is known, a strike what it may
  // still hold.
  place: { ...fact, reads: "placed" },
  // `name(e, f)` is the description's own name; `related(e)` the edges
  // related to `e`, itself among them.
  related: relation(1, "related", ([e]) => ({
    code: `b.relatedOf(${e.code})`,
    sort: setOf(elem("edge")),
  })),
  // In a conclusion, true where the two may still relate so.
  relate: relation(3, "relate", ([a, b, way], { fn, env, out }) => {
    expectElem(b, "edge", fn);
    if (!env.concluding) throw new CompileError("relate outside a conclusion");
    expect(way, "num", fn);
    const e = once(a, out);
    const f = once(b, out);
    const d = once(way, out);
    out.emit(
      `if (b.pairOf(${e.code}, ${f.code}) === 6) { if (fire === null) { b.relateAt(${e.code}, ${f.code}, ${d.code}); changed = true; } else facts.push(RELATE, ${e.code}, 4 * ${f.code} + ${d.code}); }`,
    );
    env.used.add("RELATE");
    return {
      code: `((b.pairOf(${e.code}, ${f.code}) >> ${d.code}) & 1) !== 0`,
      sort: BOOL,
    };
  }),
  to: {
    arity: 1,
    reads: "placed",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c], { fn, namedBy }) => ({
      code: `(${namedBy()})(${cellCode(c, fn)})`,
      sort: elem("cell"),
    }),
  },
  chain: {
    arity: 1,
    reads: "placed",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: { walks: false, nests: true, code: { over: "line", as: ["chain"] } },
    footprint: "whole",
    compile: ([c], { fn, env, namedBy }) => {
      env.used.add("chain");
      return {
        code: `chain(sp, ${namedBy()}, ${cellCode(c, fn)})`,
        sort: setOf(elem("cell")),
      };
    },
  },
  onward: {
    arity: 2,
    reads: "placed",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, links], { fn, env, namedBy }) => {
      expect(links, "num", fn);
      env.used.add("onward");
      return {
        code: `onward(${namedBy()}, ${cellCode(c, fn)}, ${links.code})`,
        sort: elem("cell"),
      };
    },
  },
  last: {
    arity: 1,
    reads: "placed",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c], { fn, env, namedBy }) => {
      const kept = chainsKept(env);
      env.used.add(kept ? "chainEnd" : "lastOf");
      const next = namedBy();
      return {
        code: kept
          ? `chainEnd(sp, b, ${next}, ${cellCode(c, fn)})`
          : `lastOf(${next}, ${cellCode(c, fn)})`,
        sort: elem("cell"),
      };
    },
  },
  beam: {
    arity: [1, 3],
    reads: "placed",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["beam"] } },
    footprint: "whole",
    compile: beam,
  },
  ahead: {
    arity: 1,
    reads: "placed",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([s], { fn, env }) => {
      expectElem(s, "slot", fn);
      if (env.answer)
        throw new CompileError("a rule reads the answer, never the marks");
      if (env.supposed.length > 0)
        throw new CompileError("a beam is not read under with");
      env.used.add("ahead");
      return { code: `ahead(sp, b, ${s.code})`, sort: elem("cell") };
    },
  },
  // The maximal run of S along L that holds c.
  stretch: {
    arity: 3,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "line", as: ["stretch"] } },
    footprint: "whole",
    compile: ([L, c, S], { fn, env }) => {
      expectElem(L, "line", fn);
      if (!isSetOf(S.sort, "cell"))
        throw new CompileError(`stretch(L, c, ${show(S.sort)}): S is a set of cells`);
      env.used.add("stretch");
      return {
        code: `stretch(sp.lineCells[${L.code}], ${cellCode(c, fn)}, ${S.code})`,
        sort: setOf(elem("cell")),
      };
    },
  },
  // The lengths of the maximal runs of S along L, in L's order.
  run_lengths: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "line", as: ["runsOf"] } },
    footprint: "whole",
    compile: ([L, S], { fn, env }) => {
      expectElem(L, "line", fn);
      if (!isSetOf(S.sort, "cell"))
        throw new CompileError(`run_lengths(L, ${show(S.sort)}): S is a set of cells`);
      env.used.add("runsOf");
      return {
        code: `runsOf(sp.lineCells[${L.code}], ${S.code})`,
        sort: { k: "list" },
      };
    },
  },
  least_start: runStart,
  greatest_start: runStart,
} satisfies Record<string, Builtin>;
