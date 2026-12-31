/**
 * The loops a quantifier's or aggregate's binders open. Each kind of binder,
 * and each set a binder over one is read off faster than as a list, has a
 * function that writes its opening; `bindingLoops` does what every binder has:
 * its name, its filter and its close. The expression compiler calls these
 * loops and they compile terms, so it hands them in ({@link Terms}).
 */

import { need } from "../engine/contract/need.ts";
import type {
  compileExpr,
  fillLoop,
  keptEdgeSet,
  namedBy,
  Recheck,
} from "./compile-expr.ts";
import {
  boundTo,
  CompileError,
  clueKindArg,
  type Env,
  elem,
  expect,
  expectElem,
  type Hoist,
  isArray,
  isMask,
  NOT_WIDE,
  NUM,
  Out,
  once,
  type Scope,
  type Sort,
  sameSort,
  setKey,
  show,
  type Val,
} from "./compile-sorts.ts";
import {
  chainPin,
  cluePin,
  emptyAhead,
  fillConjuncts,
  freeNames,
  sizeTest,
} from "./compile-terms.ts";
import type { Binder, Expr } from "./expr.ts";

/** The expression compiler's own, which the loops write their sets with. */
export interface Terms {
  readonly compile: typeof compileExpr;
  readonly fill: typeof fillLoop;
  readonly edgeSet: typeof keptEdgeSet;
  readonly namedBy: typeof namedBy;
}

/** One quantifier's or aggregate's loops being written. */
interface Loops {
  readonly terms: Terms;
  readonly binders: readonly Binder[];
  readonly env: Env;
  readonly out: Out;
  readonly body: (scope: Scope) => void;
  /** A `range` is counted down. */
  readonly descending: boolean;
}

/** One binder being opened: the variable its name is to be held in, and the
 * scope of the binders before it. */
interface Site extends Loops {
  readonly i: number;
  readonly bnd: Binder;
  readonly v: string;
  readonly sc: Scope;
}

/** What opening a binder's set says of the name it binds. */
interface Opened {
  readonly sort: Sort;
  /** The name's code, where it is not the variable asked for. */
  readonly code?: string;
  /** The filter still to be read, where opening has not left the binder's. */
  readonly where?: Expr | null;
  /** The label of the block a filtered definition is in, which a binding its
   * filter drops breaks out of, where a loop's goes on to the next. */
  readonly label?: string;
  readonly known?: Partial<Pick<Val, "pos" | "members" | "names" | "edgeSet" | "bit">>;
}

export function bindingLoopsOver(
  terms: Terms,
): (
  binders: readonly Binder[],
  scope: Scope,
  env: Env,
  out: Out,
  body: (scope: Scope) => void,
  descending?: boolean,
) => void {
  return (binders, scope, env, out, body, descending = false) =>
    walk({ terms, binders, env, out, body, descending }, 0, scope);
}

/** The loops from binder `i` on, around the body. */
function walk(loops: Loops, i: number, sc: Scope): void {
  const { binders, env, out } = loops;
  if (i === binders.length) {
    loops.body(sc);
    return;
  }
  const bnd = binders[i];
  const v = variableFor(bnd, sc);
  if (bnd === env.visitBinder && env.visitAt !== undefined)
    env.visitAt.slot = out.slot(env.hoist?.loops ?? 0);
  // A count may be taken ahead of the binder's set, and again once its
  // name is bound, ahead of its filter.
  const recheck = env.recheck?.binders === binders ? env.recheck : null;
  if (recheck !== null)
    recheck.chain.push({ slot: out.slot(0), loops: recheck.loops.length });
  const site = { ...loops, i, bnd, v, sc };
  const opened = openBinder(site);
  // Every binder of a set, and every filling, opened one loop.
  const loop = bnd.kind !== "let";
  const h = env.hoist;
  if (h !== null && loop) h.loops++;
  binderOpened(recheck, out, loop);
  const inner = new Map(sc);
  inner.set(bnd.name, boundVal(site, opened, h));
  filterBinding(site, opened, inner);
  walk(loops, i + 1, inner);
  binderClosed(recheck, loop);
  if (h !== null && loop) h.loops--;
  if (loop || opened.label !== undefined) out.close();
}

/** A definition's binder named as the variable an argument is held in
 * (`spots(y)`, its body binding `y` again) would capture it. */
function variableFor(bnd: Binder, sc: Scope): string {
  const v = `v_${bnd.name}`;
  const held = new RegExp(`\\b${v}\\b`);
  for (const [name, val] of sc)
    if (name !== bnd.name && held.test(val.code)) return Out.fresh(`${v}_`);
  return v;
}

/** The value a binder's name has, once its set is open. */
function boundVal(site: Site, opened: Opened, h: Hoist | null): Val {
  return {
    code: opened.code ?? site.v,
    sort: opened.sort,
    at: h === null ? undefined : site.out.slot(h.loops),
    ...opened.known,
  };
}

/** What a binder says once its name is bound: the visit it is skipped by, and
 * its filter. */
function filterBinding(site: Site, opened: Opened, inner: Map<string, Val>): void {
  const { terms, bnd, env, out } = site;
  const bound = boundTo(inner, bnd.name);
  if (bnd === env.visitBinder) {
    if (opened.label !== undefined)
      throw new CompileError(`${bnd.name}: a visited binder loops`);
    out.emit(
      `if (_visit !== null) { if (_visit[${bound.code}] === 0) continue; _visit[${bound.code}] = 0; }`,
    );
  }
  const where = opened.where === undefined ? bnd.where : opened.where;
  if (where === null) return;
  const w = terms.compile(where, inner, env, out);
  expect(w, "bool", `where of ${bnd.name}`);
  const skip = opened.label === undefined ? "continue" : `break ${opened.label}`;
  out.emit(`if (!(${w.code})) ${skip};`);
  // What the rest reads of this name is computed past the filter, so a
  // binding it skips does not pay for it; what the filter computed is shared.
  if (bound.at !== undefined && env.hoist !== null) {
    const after = out.slot(env.hoist.loops);
    after.made = bound.at.made;
    inner.set(bnd.name, { ...bound, at: after });
  }
}

function openBinder(site: Site): Opened {
  if (site.bnd.kind === "fill") return openFill(site);
  if (site.bnd.kind === "let") return openLet(site);
  return openMembers(site);
}

function openFill({ terms, bnd, sc, env, out }: Site): Opened {
  if (env.wide) throw new CompileError(`${bnd.name}: ${NOT_WIDE}`);
  const f = terms.fill(bnd, sc, env, out);
  return { sort: { k: "fill" }, code: f.code, where: f.rest };
}

/** `x = t`: no loop, and a block of its own where it is filtered. */
function openLet({ terms, binders, i, bnd, v, sc, env, out }: Site): Opened {
  const empty = emptyAhead(binders, i, env);
  if (empty !== null) {
    const has = terms.compile(empty, sc, env, out);
    out.emit(`if (!(${has.code})) continue;`);
  }
  const t = terms.compile(bnd.of, sc, env, out);
  const known = {
    names: setKey(t),
    edgeSet: () => terms.edgeSet(bnd.of, sc, env),
  };
  let label: Opened["label"];
  if (bnd.where !== null) {
    label = Out.fresh("L");
    out.open(`${label}: {`);
  }
  out.emit(`const ${v} = ${t.code};`);
  return { sort: t.sort, label, known };
}

/** `x in S`: a loop, over whatever says `S`'s members most cheaply. */
function openMembers(site: Site): Opened {
  const { of } = site.bnd;
  if (of.k === "call" && of.fn === "clues") return overClues(site, of.args);
  if (of.k === "call" && of.fn === "before") return overBefore(site, of.args);
  if (of.k === "call" && of.fn === "range") return overRange(site, of.args);
  if (of.k === "name" && of.name === "cells") {
    const pinned = overPinnedCells(site);
    if (pinned !== null) return pinned;
  }
  if (of.k === "set" && of.elems.length <= 4 && setLiteralElements(site, of.elems))
    return overStated(site, of.elems);
  return overSet(site);
}

function overClues({ v, env, out }: Site, args: readonly Expr[]): Opened {
  const kind = clueKindArg(args, env);
  env.readsClues.yes = true;
  const n = env.clues.get(kind)?.fields ? "n" : "at.length";
  out.open(`for (let ${v} = 0; ${v} < cl.${kind}.${n}; ${v}++) {`);
  return { sort: elem(`clue ${kind}`) };
}

/** The members ahead of x, read in place up to x's index. */
function overBefore({ terms, v, sc, env, out }: Site, args: readonly Expr[]): Opened {
  const [xe, le] = args;
  if (args.length !== 2) throw new CompileError("before takes 2");
  const L = terms.compile(le, sc, env, out);
  const x = terms.compile(xe, sc, env, out);
  if (!isArray(L.sort) || L.sort.k !== "set" || !sameSort(x.sort, L.sort.of))
    throw new CompileError(`before(${show(x.sort)}, ${show(L.sort)})`);
  const a = Out.fresh("_a");
  const n = Out.fresh("_n");
  const ix = Out.fresh("_i");
  out.emit(`const ${a} = ${L.code};`);
  out.emit(
    `const ${n} = ${x.pos?.arr === L.code ? x.pos.i : `${a}.indexOf(${x.code})`};`,
  );
  out.open(`for (let ${ix} = 0; ${ix} < ${n}; ${ix}++) {`);
  out.emit(`const ${v} = ${a}[${ix}];`);
  return { sort: L.sort.of, known: { pos: { arr: L.code, i: ix } } };
}

/** Counted rather than read off a mask, which holds no number past 31 and
 * none below 0: a position along a line of a large board. */
function overRange(site: Site, args: readonly Expr[]): Opened {
  const { terms, v, sc, env, out, descending } = site;
  if (args.length !== 2) throw new CompileError("range takes 2");
  const [a, b] = args.map((x) => {
    const t = once(terms.compile(x, sc, env, out), out);
    expect(t, "num", "range");
    return t;
  });
  out.open(
    descending
      ? `for (let ${v} = ${b.code}; ${v} >= ${a.code}; ${v}--) {`
      : `for (let ${v} = ${a.code}; ${v} <= ${b.code}; ${v}++) {`,
  );
  return { sort: NUM };
}

/** A loop over the list `list`, `v` each member in turn: the list's name and
 * the index's. */
function walkList(out: Out, v: string, list: string): { a: string; ix: string } {
  const a = Out.fresh("_a");
  const ix = Out.fresh("_i");
  out.emit(`const ${a} = ${list};`);
  out.open(`for (let ${ix} = 0; ${ix} < ${a}.length; ${ix}++) {`);
  out.emit(`const ${v} = ${a}[${ix}];`);
  return { a, ix };
}

/** The cells an index answers: the where still reads each, so it says what it
 * said. */
function overCells({ v, out }: Site, list: string): Opened {
  const { a, ix } = walkList(out, v, list);
  return { sort: elem("cell"), known: { pos: { arr: a, i: ix } } };
}

/** `cells` whose filter pins one thing of the cell to a value, read off an
 * index by that value, or null where it pins none. */
function overPinnedCells(site: Site): Opened | null {
  return (
    overClueValue(site) ??
    overKeptValue(site) ??
    overMarkValue(site) ??
    overChainHolders(site)
  );
}

/** The cells whose clue holds one value, read off the clue list's index. */
function overClueValue(site: Site): Opened | null {
  const { terms, bnd, sc, env, out } = site;
  const pin = cluePin(bnd, sc, env);
  if (pin === null) return null;
  const t = once(terms.compile(pin.value, sc, env, out), out);
  // `none`, an element with no clue, is indexed as `clueAt` reads it.
  if (t.sort.k !== "none") expect(t, "num", `clue(${pin.kind}, ${bnd.name})`);
  env.readsClues.yes = true;
  env.used.add("cluesValued");
  return overCells(site, `cluesValued(cl.${pin.kind}, ${t.code})`);
}

/** The cells where a kept definition has one value, read off an index of
 * every cell's, made once a placement (Signpost's squares holding a number). */
function overKeptValue(site: Site): Opened | null {
  const { terms, bnd, sc, env, out } = site;
  const pin = keptPin(site);
  if (pin === null) return null;
  const t = once(terms.compile(pin.value, sc, env, out), out);
  expect(t, "num", `${pin.fn}(${bnd.name})`);
  return overCells(site, `${pin.fn}Kept.valued(b, ${pin.read}, sp.cells, ${t.code})`);
}

/** The cells holding one value, read off an index of every cell's, made once
 * a placement. */
function overMarkValue(site: Site): Opened | null {
  const { terms, bnd, sc, env, out } = site;
  const value = valuePin(site);
  if (value === null) return null;
  const t = once(terms.compile(value, sc, env, out), out);
  expect(t, "num", `value(${bnd.name})`);
  env.used.add("cellsValued");
  return overCells(site, `cellsValued(b, sp.cells, ${t.code})`);
}

/** The cells whose chain holds one cell, read off the kept chains' tree under
 * it. */
function overChainHolders(site: Site): Opened | null {
  const { terms, bnd, sc, env, out } = site;
  const pin = chainPin(bnd, sc, env);
  if (pin === null) return null;
  const x = once(terms.compile(pin, sc, env, out), out);
  expectElem(x, "cell", "chain");
  env.used.add("chainHolders");
  const next = terms.namedBy(Out.fresh("_x"), env);
  return overCells(site, `chainHolders(sp, b, ${next}, ${x.code})`);
}

/**
 * A set stated member by member is looped over as its members, with no array
 * made: Bridges' `{edge(c, y), end(c, y)}` and the `{c}` of a conditional sum
 * are read for every line at every rung. A member equal to one before it is
 * passed over, as the set holds it once.
 */
function overStated(site: Site, elems: readonly Expr[]): Opened {
  const { terms, v, sc, env, out } = site;
  const vals = elems.map((x) => once(terms.compile(x, sc, env, out), out));
  const es = vals.map((x) => x.code);
  const ix = Out.fresh("_i");
  out.open(`for (let ${ix} = 0; ${ix} < ${es.length}; ${ix}++) {`);
  const picked = es.slice(0, -1).map((e, i) => `${ix} === ${i} ? ${e} : `);
  out.emit(`const ${v} = ${picked.join("")}${es[es.length - 1]};`);
  for (let i = 1; i < es.length; i++) {
    const earlier = es.slice(0, i).map((e) => `${v} === ${e}`);
    out.emit(`if (${ix} === ${i} && (${earlier.join(" || ")})) continue;`);
  }
  return { sort: vals[0].sort };
}

/** A set as its value: subsets, a mask's numbers, a cell's candidates or a
 * list. */
function overSet(site: Site): Opened {
  const { terms, bnd, v, sc, env, out } = site;
  const s = terms.compile(bnd.of, sc, env, out);
  if (s.sort.k === "subsets") return overSubsets(site, s.code, s.sort.of);
  if (isMask(s.sort)) {
    const m = Out.fresh("_m");
    out.open(`for (let ${m} = ${s.code}; ${m} !== 0; ${m} &= ${m} - 1) {`);
    out.emit(`const ${v} = 31 - Math.clz32(${m} & -${m});`);
    return { sort: NUM, known: { bit: true } };
  }
  if (s.sort.k === "cands") {
    // Listed before the loop, so a strike the loop makes moves nothing it
    // walks.
    walkList(out, v, `b.candList(${s.code})`);
    return { sort: NUM, known: { bit: true } };
  }
  if (!isArray(s.sort) || s.sort.k !== "set")
    throw new CompileError(`${bnd.name} in ${show(s.sort)}: not a set`);
  const { ix } = walkList(out, v, s.code);
  return { sort: s.sort.of, known: { pos: { arr: s.code, i: ix } } };
}

/** The names a subset is counted and built with: the set's elements, the
 * counter `k` and an element's index `j`. */
interface Counting {
  readonly els: string;
  readonly k: string;
  readonly j: string;
}

/**
 * Each subset of a set, counted in binary with the set's last member as the
 * lowest bit, so the subsets of {1, 2, 3} come as {3}, {2}, {2, 3}, {1}, ...
 */
function overSubsets(site: Site, set: string, of: Sort): Opened {
  const { env, out } = site;
  const n = { els: Out.fresh("_e"), k: Out.fresh("_k"), j: Out.fresh("_j") };
  if (isMask(of)) {
    env.used.add("valuesOf");
    out.emit(`const ${n.els} = valuesOf(${set});`);
  } else out.emit(`const ${n.els} = ${set};`);
  // Where a union over the subset's members is kept a member each
  // (`memberUnion`), what is kept is declared here, once a set.
  const members =
    !isMask(of) && env.hoist !== null
      ? { els: n.els, k: n.k, pre: out.slot(env.hoist.loops) }
      : null;
  countSubsets(site, n);
  if (isMask(of)) maskSubset(site, n);
  else listSubset(site, n);
  return { sort: of, known: members === null ? {} : { members } };
}

/** The counter's loop. A filter that opens on the subset's size is read off
 * the counter, before the subset is built (Mines' `count`, by its fewest
 * numbers), and a size it pins counts only the subsets of that size, in the
 * same order. */
function countSubsets(site: Site, { els, k }: Counting): void {
  const { terms, bnd, sc, env, out } = site;
  const size = sizeTest(bnd.name, bnd.where);
  if (size?.op === "===") {
    const e = once(terms.compile(size.of, sc, env, out), out);
    expect(e, "num", `|${bnd.name}|`);
    env.used.add("nextOfSize");
    const n = Out.fresh("_n");
    out.emit(`const ${n} = 1 << ${els}.length;`);
    out.open(
      `for (let ${k} = ${e.code} > ${els}.length ? ${n} : (1 << ${e.code}) - 1; ${k} < ${n}; ${k} = ${e.code} === 0 ? ${n} : nextOfSize(${k})) {`,
    );
    return;
  }
  out.open(`for (let ${k} = 0; ${k} < 1 << ${els}.length; ${k}++) {`);
  if (size === null) return;
  const e = terms.compile(size.of, sc, env, out);
  expect(e, "num", `|${bnd.name}|`);
  env.used.add("popcount");
  out.emit(`if (!(popcount(${k}) ${size.op} ${e.code})) continue;`);
}

function maskSubset({ v, out }: Site, { els, k, j }: Counting): void {
  out.emit(`let ${v} = 0;`);
  out.emit(
    `for (let ${j} = 0; ${j} < ${els}.length; ${j}++) if ((${k} >> (${els}.length - 1 - ${j})) & 1) ${v} |= 1 << ${els}[${j}];`,
  );
}

/** The subset is read only until the next is counted, as a set
 * comprehension's array is (`aggregate`). */
function listSubset({ v, env, out }: Site, { els, k, j }: Counting): void {
  if (env.scratch !== null) {
    const kept = Out.fresh("_g");
    env.scratch.push(`const ${kept}: number[] = [];`);
    out.emit(`const ${v} = ${kept};`);
    out.emit(`${v}.length = 0;`);
  } else out.emit(`const ${v}: number[] = [];`);
  out.emit(
    `for (let ${j} = 0; ${j} < ${els}.length; ${j}++) if ((${k} >> (${els}.length - 1 - ${j})) & 1) ${v}.push(${els}[${j}]);`,
  );
}

/** Whether a set literal's members are all elements of one sort, as a probe
 * that writes nothing reads them. */
function setLiteralElements({ terms, sc, env }: Site, elems: readonly Expr[]): boolean {
  const probe: Env = {
    ...env,
    used: new Set(),
    scratch: null,
    hoist: null,
    boardRoot: null,
    shared: undefined,
  };
  const sorts = elems.map((x) => terms.compile(x, sc, probe, new Out(0)).sort);
  // Numbers too where a mask may not hold them: where the domain is wide, or a
  // member is worked out, as a count over a long board is.
  const small = elems.every((x) => x.k === "num" && x.v >= 0 && x.v <= 31);
  const looped = (s: Sort): boolean =>
    s.k === "elem" || (s.k === "num" && (env.wide === true || !small));
  return sorts.every((s) => looped(s) && sameSort(s, sorts[0]));
}

/** The pairs `side = other` among a binder's conjuncts, each way round, where
 * `side` calls a function of the binder's name alone and `other` reads
 * nothing it binds. */
function* pinsOf(
  bnd: Binder,
  scope: Scope,
  env: Env,
): Generator<{ side: Extract<Expr, { k: "call" }>; other: Expr }> {
  if (bnd.kind !== "in" || bnd.where === null) return;
  for (const c of fillConjuncts(bnd.where, scope, env)) {
    if (c.k !== "bin" || c.op !== "=") continue;
    for (const [side, other] of [
      [c.a, c.b],
      [c.b, c.a],
    ] as const) {
      if (side.k !== "call" || side.args.length !== 1) continue;
      const [at] = side.args;
      if (at.k !== "name" || at.name !== bnd.name) continue;
      const reads = new Set<string>();
      freeNames(other, reads, new Set());
      if (!reads.has(bnd.name)) yield { side, other };
    }
  }
}

/** `side` compiled of a cell held in the name `y`, to a buffer of its own. */
function probeAt(
  { terms, bnd, sc, env }: Site,
  side: Expr,
): { y: string; probe: Out; f: Val } {
  const y = Out.fresh("_y");
  const probe = new Out(0);
  const inner = new Map([...sc, [bnd.name, { code: y, sort: elem("cell") }]]);
  const f = terms.compile(side, inner, env, probe);
  return { y, probe, f };
}

/**
 * Where `bnd`, a binder over the cells, has a conjunct `value(x) = t`, `t`
 * reading nothing `bnd` binds, and `value` reads the marks' own grid: `t`, so
 * the cells can be read off an index of every cell's value (Crossing's
 * squares holding a number's first digit).
 */
function valuePin(site: Site): Expr | null {
  const { bnd, sc, env } = site;
  for (const { side, other } of pinsOf(bnd, sc, env)) {
    if (side.fn !== "value" || sc.has("value")) continue;
    const mark = Out.mark();
    const { y, probe, f } = probeAt(site, side);
    Out.rewind(mark);
    if (probe.entries.length === 0 && f.code === `(b.grid[${y}] || -1)`) return other;
  }
  return null;
}

/**
 * Where `bnd`, a binder over the cells, has a conjunct `f(x) = t` of a
 * definition `f` kept for the marks, `t` reading nothing `bnd` binds: `f`,
 * the code reading it of a cell, and `t`.
 */
function keptPin(site: Site): { fn: string; read: string; value: Expr } | null {
  const { bnd, sc, env } = site;
  for (const { side, other } of pinsOf(bnd, sc, env)) {
    if (sc.has(side.fn) || !env.defs.has(side.fn)) continue;
    const mark = Out.mark();
    const { y, probe, f } = probeAt(site, side);
    if (
      probe.entries.length === 0 &&
      f.sort.k === "num" &&
      f.code.startsWith(`${side.fn}(b, `)
    )
      return { fn: side.fn, read: `(${y}: number): number => ${f.code}`, value: other };
    Out.rewind(mark);
  }
  return null;
}

/** A binder's loop, if it opens one, is open: a count may be taken inside. */
function binderOpened(r: Recheck | null, out: Out, loop: boolean): void {
  if (r === null) return;
  if (loop) r.loops.push(need(out.blocks.at(-1), "the binder's loop").line);
  r.chain.push({ slot: out.slot(0), loops: r.loops.length });
}

/** A binder's scope is closed, with the slots its own and its loop's. */
function binderClosed(r: Recheck | null, loop: boolean): void {
  if (r === null) return;
  r.chain.splice(-2);
  if (loop) r.loops.pop();
}
