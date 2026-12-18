/**
 * The grid's names, which a board has of its geometry, and the longer
 * readings of it that the built-ins' entries and the compiler share, their
 * arguments compiled already.
 */

import {
  BOOL,
  type ClueKind,
  CompileError,
  type Env,
  elem,
  expect,
  expectElem,
  INT,
  isSetOf,
  type LayerSort,
  markRead,
  NUM,
  Out,
  once,
  setOf,
  show,
  tapped,
  type Val,
} from "./compile-sorts.ts";

export const NAMES: Record<string, Val> = {
  cells: { code: "sp.cells", sort: setOf(elem("cell")) },
  rows: { code: "sp.rows", sort: setOf(elem("line")) },
  cols: { code: "sp.cols", sort: setOf(elem("line")) },
  lines: { code: "sp.lines", sort: setOf(elem("line")) },
  units: { code: "sp.units", sort: setOf(elem("line")) },
  slots: { code: "sp.slots", sort: setOf(elem("slot")) },
  corners: { code: "sp.corners", sort: setOf(elem("corner")) },
  points: { code: "sp.points", sort: setOf(elem("point")) },
  centers: { code: "sp.centers", sort: setOf(elem("center")) },
  edges: { code: "sp.edges", sort: setOf(elem("edge")) },
  domain: { code: "b.domain", sort: setOf(NUM) },
  true: { code: "true", sort: BOOL },
  false: { code: "false", sort: BOOL },
  none: { code: "-1", sort: { k: "none" } },
};

/** What a board of cells alone has none of: the names and functions that
 * read a rectangle. */
const GEOMETRY = new Set([
  "rows",
  "cols",
  "lines",
  "units",
  "slots",
  "corners",
  "points",
  "centers",
  "opp",
  "edges",
  "slash",
  "linked",
  "straight",
  "through",
  "path",
  "w",
  "h",
  "order",
  "row",
  "col",
  "peers",
  "adj4",
  "adj8",
  "ray",
  "step",
  "compass",
  "chain",
  "last",
  "onward",
  "stretch",
  "run_lengths",
  "least_start",
  "greatest_start",
  "connected",
  "cuts",
  "cut_edges",
  "matched",
  "reaches",
  "beam",
  "ahead",
  "within",
  "on_grid",
  "units_of",
  "x",
  "y",
  "cell",
  "edge",
  "rects",
  "width",
  "height",
  "inner",
  "rim",
]);

/** What a tiling has of a rectangle's geometry: its edges, and the groups
 * and walks over them. */
const TILING_HAS = new Set([
  "edges",
  "edge",
  "through",
  "path",
  "connected",
  "cuts",
  "cut_edges",
  "reaches",
]);

/** Why a name of the rectangle's geometry is refused here, or `null`. */
export function noGeometry(n: string, env: Env): string | null {
  if (!GEOMETRY.has(n)) return null;
  if (env.tiling)
    return TILING_HAS.has(n) ? null : `${n}: a tiling has no rows, columns or squares`;
  return env.geometry ? null : `${n}: the board is cells alone, with no geometry`;
}

/** What only a tiling has. */
export const TILING_ONLY = new Set(["angles", "apex"]);

/** Layer `fn`'s value at place `at`: exact where its domain is not finite,
 * which a layer holds as a safe integer (`held`). */
export function layerRead(fn: string, layer: LayerSort, at: string, env: Env): Val {
  if (layer.carried && env.carrying !== fn)
    throw new CompileError(
      `${fn} is carried: no rule reads it, but its own assignment`,
    );
  const code = `p.${fn}[${at}]`;
  return { code, sort: layer.open ? INT : NUM };
}

/** `at(k)`, `v(k)` or `per(k)` of a clue `k`: a clue per value sits at its
 * element and the value both. */
export function clueField(fn: string, k: Val, env: Env): Val {
  if (k.sort.k !== "elem" || !k.sort.e.startsWith("clue "))
    throw new CompileError(`${fn} of ${show(k.sort)}: not a clue`);
  const kind = k.sort.e.slice("clue ".length);
  const decl = env.clues.get(kind) as ClueKind;
  if (decl.fields)
    throw new CompileError(`${fn} of a clue at the board: read its fields`);
  env.readsClues.yes = true;
  const code = `cl.${kind}.${fn === "v" ? "v" : "at"}[${k.code}]`;
  if (fn === "v") return { code, sort: decl.v };
  if (fn === "per" && !decl.per)
    throw new CompileError(`per of a ${kind} clue: it is one an element`);
  if (!decl.per) return { code, sort: decl.at };
  const read = fn === "at" ? "perElement" : "perValue";
  env.used.add(read);
  return { code: `${read}(${code})`, sort: fn === "at" ? decl.at : NUM };
}

/**
 * A read by a name the description declares: the mark on an edge and the
 * mark naming a clue each cell may hold, read `name(c)`, and the relation
 * over the edges, `name(e, f)`, the ways still open between two, 1 alike and
 * 2 opposite. Only a technique reads any. `null` for any other name.
 */
export function declaredRead(fn: string, vs: readonly Val[], env: Env): Val | null {
  const mark = env.cellMark;
  const arity =
    fn === env.edgeMark || fn === mark?.name ? 1 : fn === env.relation ? 2 : null;
  if (arity === null) return null;
  if (vs.length !== arity)
    throw new CompileError(`${fn} takes ${arity}, given ${vs.length}`);
  if (env.answer) throw new CompileError("a rule reads the answer, never the marks");
  if (fn === env.edgeMark) {
    expectElem(vs[0], env.edgeMarkSort, fn);
    return {
      code: tapped(vs[0].code, `b.edgeCand(${vs[0].code})`, env, true),
      sort: setOf(NUM),
    };
  }
  if (mark !== null && fn === mark.name) {
    expectElem(vs[0], "cell", fn);
    return { code: `b.markOf(${vs[0].code})`, sort: elem(`clue ${mark.kind}`) };
  }
  expectElem(vs[0], "edge", fn);
  expectElem(vs[1], "edge", fn);
  return { code: `b.pairOf(${vs[0].code}, ${vs[1].code})`, sort: setOf(NUM) };
}

/** Argument `i`'s code, a cell. */
function cellCode(vs: readonly Val[], i: number, fn: string): string {
  expectElem(vs[i], "cell", fn);
  return vs[i].code;
}

/** `linked(k)`, the points joined to point `k` by diagonals, or
 * `linked(k, c)` as if square c had none. */
export function linkedCall(vs: readonly Val[], env: Env): Val {
  expectElem(vs[0], "point", "linked");
  // `linked(k, c)`: as if square c had no diagonal, which only a rule
  // reads ("no diagonal closes a loop"), so no group the marks keep
  // serves it.
  if (vs.length === 2) {
    if (!env.answer)
      throw new CompileError("linked(k, c) is read by a rule, not a technique");
    const x = Out.fresh("_x");
    const read = markRead("value", { code: x, sort: elem("cell") }, env, new Out(0));
    env.used.add("linked");
    return {
      code: `linked(sp, (${x}: number) => ${x} === ${cellCode(vs, 1, "linked")} ? 0 : ${read.code}, ${vs[0].code})`,
      sort: setOf(elem("point")),
    };
  }
  // The marks' own groups, kept while no value is placed, where nothing
  // is supposed.
  if (!env.answer && env.supposed.length === 0) {
    env.used.add("linkedOf");
    const k = vs[0].code;
    const set: Val = { code: `linkedOf(sp, b, ${k})`, sort: setOf(elem("point")) };
    // A point named is read again where the set is summed.
    return /^[A-Za-z_$][\w$]*$/.test(k) ? { ...set, group: k } : set;
  }
  // A cell's value read as the technique reads it, under any `with`.
  const x = Out.fresh("_x");
  const read = markRead("value", { code: x, sort: elem("cell") }, env, new Out(0));
  // The answer check reads one grid, so its groups are joined once a
  // check, not walked from each point. A board still being filled is
  // walked from each, so an undecided square stops only the walks that
  // reach it.
  if (
    env.answer &&
    !env.answer.partial &&
    env.supposed.length === 0 &&
    env.scratch !== null
  ) {
    if (!env.scratch.some((s) => s.startsWith("const _links ")))
      env.scratch.push(
        `const _links = pointGroups(sp, (${x}: number) => ${read.code});`,
      );
    env.used.add("pointGroups");
    return { code: `_links.of(${vs[0].code})`, sort: setOf(elem("point")) };
  }
  env.used.add("linked");
  return {
    code: `linked(sp, (${x}: number) => ${read.code}, ${vs[0].code})`,
    sort: setOf(elem("point")),
  };
}

/** `through(c, E)`, the squares joined to square c across edges E. */
export function throughCall(vs: readonly Val[], env: Env): Val {
  const E = vs[1];
  if (!isSetOf(E.sort, "edge"))
    throw new CompileError(`through(c, E): E is a set of edges, not ${show(E.sort)}`);
  // A set of edges a binder names is joined into groups once where it
  // is bound, so each square's is a lookup, not a walk over the set.
  if (E.at !== undefined && (env.hoist !== null || env.boundSets === true)) {
    const kept = E.edgeSet?.() ?? null;
    if (kept?.clues) env.readsClues.yes = true;
    const key =
      kept === null
        ? `edgeGroups(sp, ${E.code})`
        : `keptEdgeGroups(sp, b, ${kept.clues ? "cl" : "null"}, ${kept.fn}, ${kept.arg}, ${env.answerSort === "edge"})`;
    let groups = E.at.made.get(key);
    if (groups === undefined) {
      const t = Out.fresh("_eg");
      E.at.lines.push({ indent: 0, text: `const ${t} = ${key};` });
      groups = { code: t, sort: E.sort, at: E.at };
      E.at.made.set(key, groups);
    }
    if (kept !== null) env.visitAt?.groups.set(E.code, groups.code);
    env.used.add(kept === null ? "edgeGroups" : "keptEdgeGroups");
    return {
      code: `${groups.code}.of(${cellCode(vs, 0, "through")})`,
      sort: setOf(elem("cell")),
    };
  }
  env.used.add("through");
  return {
    code: `through(sp, ${cellCode(vs, 0, "through")}, ${E.code})`,
    sort: setOf(elem("cell")),
  };
}

/** `strike(e, d)` of an edge's mark, which is only ever narrowed. */
export function edgeStrike(fn: string, vs: readonly Val[], env: Env, out: Out): Val {
  if (fn === "place" || env.edgeMark === null)
    throw new CompileError(`${fn}(e, d): only a strike from an edge's mark`);
  expectElem(vs[0], env.edgeMarkSort, fn);
  const e = once(vs[0], out);
  expect(vs[1], "num", fn);
  const d = once(vs[1], out);
  out.emit(
    `if ((b.edgeCand(${e.code}) >> ${d.code}) & 1) { if (fire === null) { b.edgeStrikeAt(${e.code}, ${d.code}); changed = true; } else facts.push(STRIKE_EDGE, ${e.code}, ${d.code}); }`,
  );
  env.used.add("STRIKE_EDGE");
  return { code: "true", sort: BOOL };
}

/** The code of `edge(a, b)`, where `va` and `vb` are the terms whose code
 * is `a` and `b`. A neighbor bound by the loop over the other's `adj4` or
 * `adj8` names its edge by the loop's counter. */
export function edgeBetween(a: string, b: string, va: Val, vb: Val): string {
  for (const [x, y] of [
    [a, vb],
    [b, va],
  ] as const)
    for (const around of ["adj4", "adj8"])
      if (y.pos?.arr === `sp.${around}[${x}]`)
        return `sp.${around}Edges[${x}][${y.pos.i}]`;
  return `sp.edgeOf(${a}, ${b})`;
}
