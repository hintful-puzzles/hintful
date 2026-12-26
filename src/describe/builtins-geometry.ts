/**
 * The built-ins that read the board's shape: cells and their walks,
 * rectangles, edges and points, centers, a tiling's parts, and the groups
 * cells and edges make. Entries of the table in `builtins.ts`.
 */

import type { Builtin } from "./builtins.ts";
import { edgeBetween, linkedCall, throughCall } from "./compile-geometry.ts";
import {
  BOOL,
  CompileError,
  elem,
  expect,
  expectElem,
  isSetOf,
  NUM,
  Out,
  once,
  setOf,
  show,
  type Val,
} from "./compile-sorts.ts";

/** A cell argument's code. */
function cellCode(v: Val, fn: string): string {
  expectElem(v, "cell", fn);
  return v.code;
}

/** `cells(x)`, by what `x` is. */
const cells: Builtin = {
  arity: 1,
  reads: "nothing",
  makesFact: false,
  board: "any",
  early: false,
  answerFree: true,
  cost: null,
  footprint: { steps: { face: ["faceCells", "cell"] } },
  compile: ([x], { fn, env }) => {
    const s = x.sort;
    const of = (code: string) => ({ code, sort: setOf(elem("cell")) });
    if (s.k === "elem") {
      if (env.tiling && s.e === "face") return of(`sp.faceCells[${x.code}]`);
      if (s.e === "pentomino") {
        env.used.add("pentominoCells");
        return of(`pentominoCells(sp, ${x.code})`);
      }
      if (s.e === "tetromino") {
        env.used.add("tetrominoCells");
        return of(`tetrominoCells(sp, ${x.code})`);
      }
      if (s.e === "point") return of(`sp.pointCells[${x.code}]`);
      if (s.e === "rect") {
        env.used.add("rectCells");
        return of(`rectCells(sp, ${x.code})`);
      }
      if (s.e === "center") return of(`sp.centerCells[${x.code}]`);
      if (s.e.startsWith("region ")) {
        env.readsClues.yes = true;
        return of(`cl.${s.e.slice("region ".length)}.cells[${x.code}]`);
      }
      if (s.e === "corner") return of(`sp.cornerCells[${x.code}]`);
    }
    expectElem(x, "line", fn);
    return of(`sp.lineCells[${x.code}]`);
  },
};

/** `width(r)`, `height(r)`, and the edges inside and round a rectangle, or
 * inside and round the place of a pentomino. */
const ofRect: Builtin = {
  arity: 1,
  reads: "nothing",
  makesFact: false,
  board: "rect",
  early: false,
  answerFree: false,
  cost: null,
  footprint: "whole",
  compile: ([r], { fn, env }) => {
    const ofPlace =
      r.sort.k === "elem" &&
      r.sort.e === "pentomino" &&
      (fn === "inner" || fn === "rim");
    if (!ofPlace) expectElem(r, "rect", fn);
    const f = `${ofPlace ? "pentomino" : "rect"}${fn[0].toUpperCase()}${fn.slice(1)}`;
    env.used.add(f);
    return {
      code: `${f}(sp, ${r.code})`,
      sort: fn === "width" || fn === "height" ? NUM : setOf(elem("edge")),
    };
  },
};

/** `ends(e)`, `end1(e)`, `end2(e)` and `other(e, c)`: an edge's two cells. */
function edgeEnd(which: "ends" | "end1" | "end2" | "other"): Builtin {
  return {
    arity: which === "other" ? 2 : 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: true,
    cost: null,
    footprint:
      which === "other" ? "across-edge" : { steps: { edge: ["edgeEnds", "cell"] } },
    compile: ([edge, from], { fn, out }) => {
      expectElem(edge, "edge", fn);
      const e = once(edge, out);
      const p = `sp.edgeEnds[2 * ${e.code}]`;
      const q = `sp.edgeEnds[2 * ${e.code} + 1]`;
      if (which === "ends") return { code: `[${p}, ${q}]`, sort: setOf(elem("cell")) };
      if (which !== "other")
        return { code: which === "end1" ? p : q, sort: elem("cell") };
      const c = once({ code: cellCode(from, fn), sort: from.sort }, out);
      return { code: `(${p} === ${c.code} ? ${q} : ${p})`, sort: elem("cell") };
    },
  };
}

/** Whether the cells S are one group side by side (`connected`), and the
 * members without which the rest are not (`cuts`). */
const grouped = (name: "connected" | "cuts"): Builtin => ({
  arity: 1,
  reads: "nothing",
  makesFact: false,
  board: "edges",
  early: true,
  answerFree: false,
  cost: { walks: true, nests: false, code: { over: "board", as: [name] } },
  footprint: "whole",
  compile: ([S], { fn, env }) => {
    if (!isSetOf(S.sort, "cell"))
      throw new CompileError(`${fn}(${show(S.sort)}): S is a set of cells`);
    env.used.add(fn);
    return {
      code: `${fn}(sp, ${S.code})`,
      sort: fn === "connected" ? BOOL : setOf(elem("cell")),
    };
  },
});

const tiling = (env: { readonly tiling: boolean }): boolean => env.tiling;
const laid = (env: { readonly laid?: true }): boolean => env.laid === true;

/** `above(c)`, `left(c)` and `right(c)`: the lines over line c, and those
 * wholly on one side of it. */
const lineRelation = (table: "above" | "leftOf" | "rightOf"): Builtin => ({
  arity: 1,
  reads: "nothing",
  makesFact: false,
  board: "laid",
  early: true,
  answerFree: true,
  cost: null,
  footprint: "whole",
  when: laid,
  compile: ([c], { fn }) => ({
    code: `sp.${table}[${cellCode(c, fn)}]`,
    sort: setOf(elem("cell")),
  }),
});

export const GEOMETRY_BUILTINS = {
  cells,
  ray: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "line", as: ["ray"] } },
    footprint: "whole",
    compile: ([a, b], { fn, env }) => {
      env.used.add("ray");
      return {
        code: `ray(sp, ${cellCode(a, fn)}, ${cellCode(b, fn)})`,
        sort: setOf(elem("cell")),
      };
    },
  },
  step: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, d], { fn, env }) => {
      expect(d, "num", fn);
      env.used.add("step");
      return { code: `step(sp, ${cellCode(c, fn)}, ${d.code})`, sort: elem("cell") };
    },
  },
  compass: {
    arity: 3,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, a, k], { fn, env }) => {
      expect(a, "num", fn);
      expect(k, "num", fn);
      env.used.add("compass");
      return {
        code: `compass(sp, ${cellCode(c, fn)}, ${a.code}, ${k.code})`,
        sort: elem("cell"),
      };
    },
  },
  within: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, r], { fn, env }) => {
      expect(r, "num", fn);
      env.used.add("within");
      return {
        code: `within(sp, ${cellCode(c, fn)}, ${r.code})`,
        sort: setOf(elem("cell")),
      };
    },
  },
  // The rectangles on the grid holding a cell, of a number of cells or, where
  // it is 0, of any.
  rects: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, n], { fn, env }) => {
      expectElem(c, "cell", fn);
      expect(n, "num", fn);
      env.used.add("rectsOf");
      return { code: `rectsOf(sp, ${c.code}, ${n.code})`, sort: setOf(elem("rect")) };
    },
  },
  // The places on the grid the pentomino of a number can lie over a cell, and
  // which pentomino five cells are.
  pentominoes: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, n], { fn, env }) => {
      expect(n, "num", fn);
      env.used.add("pentominoesOver");
      return {
        code: `pentominoesOver(sp, ${cellCode(c, fn)}, ${n.code})`,
        sort: setOf(elem("pentomino")),
      };
    },
  },
  pentomino: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "whole",
    compile: ([S], { fn, env }) => {
      if (!isSetOf(S.sort, "cell"))
        throw new CompileError(`${fn}(${show(S.sort)}): S is a set of cells`);
      env.used.add("pentomino");
      return { code: `pentomino(sp, ${S.code})`, sort: NUM };
    },
  },
  // The places on the grid a tetromino can lie within a set of cells, and
  // which tetromino a place is of or four cells are.
  tetrominoes_in: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["tetrominoesIn"] } },
    footprint: "whole",
    compile: ([S], { fn, env }) => {
      if (!isSetOf(S.sort, "cell"))
        throw new CompileError(`${fn}(${show(S.sort)}): S is a set of cells`);
      env.used.add("tetrominoesIn");
      return { code: `tetrominoesIn(sp, ${S.code})`, sort: setOf(elem("tetromino")) };
    },
  },
  tetromino: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "whole",
    compile: ([x], { fn, env }) => {
      const place = x.sort.k === "elem" && x.sort.e === "tetromino";
      if (!place && !isSetOf(x.sort, "cell"))
        throw new CompileError(`${fn}(${show(x.sort)}): a place, or a set of cells`);
      const f = place ? "tetrominoShape" : "tetromino";
      env.used.add(f);
      return { code: `${f}(sp, ${x.code})`, sort: NUM };
    },
  },
  width: ofRect,
  height: ofRect,
  inner: ofRect,
  rim: ofRect,
  points: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c], { fn }) => ({
      code: `sp.cellPoints[${cellCode(c, fn)}]`,
      sort: setOf(elem("point")),
    }),
  },
  slash: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, k], { fn, env }) => {
      expectElem(k, "point", fn);
      env.used.add("slash");
      return { code: `slash(sp, ${cellCode(c, fn)}, ${k.code})`, sort: NUM };
    },
  },
  straight: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([j, k], { fn, env }) => {
      expectElem(j, "point", fn);
      expectElem(k, "point", fn);
      env.used.add("straight");
      return {
        code: `straight(sp, ${j.code}, ${k.code})`,
        sort: setOf(elem("point")),
      };
    },
  },
  // `linked(k)`, the points joined to point `k` by diagonals.
  linked: {
    arity: [1, 2],
    reads: "struck",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: {
      walks: false,
      nests: false,
      code: { over: "board", as: ["linked", "pointGroups"] },
    },
    footprint: "whole",
    compile: (vs, { env }) => linkedCall(vs, env),
  },
  path: {
    arity: 3,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: false,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["path"] } },
    footprint: "whole",
    compile: ([a, b, E], { fn, env }) => {
      if (!isSetOf(E.sort, "edge"))
        throw new CompileError(
          `path(a, b, E): E is a set of edges, not ${show(E.sort)}`,
        );
      env.used.add("path");
      return {
        code: `path(sp, ${cellCode(a, fn)}, ${cellCode(b, fn)}, ${E.code})`,
        sort: setOf(elem("edge")),
      };
    },
  },
  // `through(c, E)`, the squares joined to square c across edges E.
  through: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: false,
    cost: {
      walks: true,
      nests: false,
      code: { over: "board", as: ["through", "throughWhere", "edgeGroups"] },
    },
    footprint: "group",
    compile: (vs, { env }) => throughCall(vs, env),
  },
  // The members of E whose two cells E joins only through them.
  cut_edges: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["cutEdges"] } },
    footprint: "whole",
    compile: ([E], { env }) => {
      if (!isSetOf(E.sort, "edge"))
        throw new CompileError(`cut_edges(${show(E.sort)}): E is a set of edges`);
      env.used.add("cutEdges");
      return { code: `cutEdges(sp, ${E.code})`, sort: setOf(elem("edge")) };
    },
  },
  // The cells without which two others of S, joined across E, are not.
  cut_cells: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["cutCells"] } },
    footprint: "whole",
    compile: ([E, S], { env }) => {
      if (!isSetOf(E.sort, "edge") || !isSetOf(S.sort, "cell"))
        throw new CompileError(
          `cut_cells(${show(E.sort)}, ${show(S.sort)}): a set of edges and one of cells`,
        );
      env.used.add("cutCells");
      return { code: `cutCells(sp, ${E.code}, ${S.code})`, sort: setOf(elem("cell")) };
    },
  },
  connected: grouped("connected"),
  cuts: grouped("cuts"),
  // How many members of S square c reaches through members side by side once
  // t is taken out.
  reaches: {
    arity: 3,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["reaches"] } },
    footprint: "whole",
    compile: ([c, S, t], { fn, env }) => {
      if (!isSetOf(S.sort, "cell"))
        throw new CompileError(`reaches(c, ${show(S.sort)}, t): S is a set of cells`);
      env.used.add("reaches");
      return {
        code: `reaches(sp, ${cellCode(c, fn)}, ${S.code}, ${cellCode(t, fn)})`,
        sort: NUM,
      };
    },
  },
  // Whether the cells of A and B pair off one to one, each pair side by side.
  matched: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["matched"] } },
    footprint: "whole",
    compile: ([A, B], { env }) => {
      for (const S of [A, B])
        if (!isSetOf(S.sort, "cell"))
          throw new CompileError(`matched(${show(S.sort)}): A and B are sets of cells`);
      env.used.add("matched");
      return { code: `matched(sp, ${A.code}, ${B.code})`, sort: BOOL };
    },
  },
  // Whether two cells are a pair of the pairing a `matched` rule asserts.
  // Which pairing holds is judged over every mark at once, so it compiles
  // only where `markHoldsOf` reads it whole.
  paired: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: () => {
      throw new CompileError(
        "paired(a, b): only as the whole `means` of a mark naming a clue",
      );
    },
  },
  edge: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: true,
    cost: null,
    footprint: "whole",
    compile: ([a, b], { fn }) => ({
      code: edgeBetween(cellCode(a, fn), cellCode(b, fn), a, b),
      sort: elem("edge"),
    }),
  },
  crossedBy: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([e], { fn }) => {
      expectElem(e, "edge", fn);
      return { code: `sp.crossing[${e.code}]`, sort: elem("edge") };
    },
  },
  ends: edgeEnd("ends"),
  end1: edgeEnd("end1"),
  end2: edgeEnd("end2"),
  other: edgeEnd("other"),
  opp: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "rect",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([c, p], { fn, env }) => {
      expectElem(c, "cell", fn);
      expectElem(p, "center", fn);
      env.used.add("opp");
      return { code: `opp(sp, ${c.code}, ${p.code})`, sort: elem("cell") };
    },
  },
  // In a conclusion, that cell `c` names clue `q`.
  mark: {
    arity: 2,
    reads: "naming",
    makesFact: true,
    board: "any",
    early: false,
    answerFree: false,
    cost: null,
    footprint: "whole",
    compile: ([cell, clue], { fn, env, out }) => {
      const mark = env.cellMark;
      if (mark === null) throw new CompileError("mark(c, q): no mark names a clue");
      if (!env.concluding) throw new CompileError(`${fn} outside a conclusion`);
      expectElem(cell, "cell", fn);
      expectElem(clue, `clue ${mark.kind}`, fn);
      const c = once(cell, out);
      const q = once(clue, out);
      // A cell off the grid, or one naming another clue, cannot name this
      // one: the conclusion is false. One naming it already is no fact.
      const t = Out.fresh("_mk");
      out.emit(`let ${t} = ${c.code} >= 0;`);
      out.emit(
        `if (${t}) { const _was = b.markOf(${c.code}); if (_was >= 0) ${t} = _was === ${q.code}; else if (fire === null) { b.markAt(${c.code}, ${q.code}); changed = true; } else facts.push(MARK, ${c.code}, ${q.code}); }`,
      );
      env.used.add("MARK");
      return { code: t, sort: BOOL };
    },
  },
  // A tiling's own (`tilingSpace`): the edges and angles round a face, a
  // dot's in its turn, an angle's edges and dot, and the faces of an edge.
  edges: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "edges",
    early: true,
    answerFree: false,
    cost: null,
    footprint: {
      steps: {
        face: ["faceEdges", "edge"],
        angle: ["angleEdges", "edge"],
        cell: ["cellEdges", "edge"],
      },
    },
    when: tiling,
    compile: ([x], { fn }) => {
      const of = x.sort.k === "elem" ? x.sort.e : null;
      const sort = setOf(elem("edge"));
      if (of === "face") return { code: `sp.faceEdges[${x.code}]`, sort };
      if (of === "angle") return { code: `sp.angleEdges[${x.code}]`, sort };
      return { code: `sp.cellEdges[${cellCode(x, fn)}]`, sort };
    },
  },
  angles: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "tiling",
    early: true,
    answerFree: false,
    cost: null,
    footprint: {
      steps: { face: ["faceAngles", "angle"], cell: ["cellAngles", "angle"] },
    },
    when: tiling,
    compile: ([x], { fn }) => {
      const sort = setOf(elem("angle"));
      if (x.sort.k === "elem" && x.sort.e === "face")
        return { code: `sp.faceAngles[${x.code}]`, sort };
      return { code: `sp.cellAngles[${cellCode(x, fn)}]`, sort };
    },
  },
  faces: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "any",
    early: true,
    answerFree: false,
    cost: null,
    footprint: { steps: { edge: ["edgeFaces", "face"] } },
    when: tiling,
    compile: ([e], { fn }) => {
      expectElem(e, "edge", fn);
      return { code: `sp.edgeFaces[${e.code}]`, sort: setOf(elem("face")) };
    },
  },
  // `joined_faces(f, E)`, the faces joined to face f across edges E.
  joined_faces: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "tiling",
    early: true,
    answerFree: false,
    cost: { walks: true, nests: false, code: { over: "board", as: ["joinedFaces"] } },
    footprint: "whole",
    when: tiling,
    compile: ([f, E], { fn, env }) => {
      expectElem(f, "face", fn);
      if (!isSetOf(E.sort, "edge"))
        throw new CompileError(`${fn}(f, E): E is a set of edges, not ${show(E.sort)}`);
      env.used.add("joinedFaces");
      return {
        code: `joinedFaces(sp, ${f.code}, ${E.code})`,
        sort: setOf(elem("face")),
      };
    },
  },
  // The edges crossed on a fixed way from a face to the outside.
  way_out: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "tiling",
    early: true,
    answerFree: false,
    cost: null,
    footprint: { steps: { face: ["faceWayOut", "edge"] } },
    when: tiling,
    compile: ([f], { fn }) => {
      expectElem(f, "face", fn);
      return { code: `sp.faceWayOut[${f.code}]`, sort: setOf(elem("edge")) };
    },
  },
  apex: {
    arity: 1,
    reads: "nothing",
    makesFact: false,
    board: "tiling",
    early: true,
    answerFree: false,
    cost: null,
    footprint: { steps: { angle: ["angleCell", "cell"] } },
    when: tiling,
    compile: ([a], { fn }) => {
      expectElem(a, "angle", fn);
      return { code: `sp.angleCell[${a.code}]`, sort: elem("cell") };
    },
  },
  // A board of lines' own (`laidSpace`).
  above: lineRelation("above"),
  left: lineRelation("leftOf"),
  right: lineRelation("rightOf"),
  // `upward(c, E)`, the lines over line c's band and up from there, where E
  // joins the lines of each band.
  upward: {
    arity: 2,
    reads: "nothing",
    makesFact: false,
    board: "laid",
    early: true,
    answerFree: false,
    cost: {
      walks: true,
      nests: false,
      code: { over: "board", as: ["upward", "upwardWhere"] },
    },
    footprint: "whole",
    when: laid,
    compile: ([c, E], { fn, env }) => {
      if (!isSetOf(E.sort, "edge"))
        throw new CompileError(`${fn}(c, E): E is a set of edges, not ${show(E.sort)}`);
      env.used.add("upward");
      return {
        code: `upward(sp, ${cellCode(c, fn)}, ${E.code})`,
        sort: setOf(elem("cell")),
      };
    },
  },
} satisfies Record<string, Builtin>;
