/**
 * A technique compiled to a function (`compile.ts`): its binders' loops, the
 * reads it makes again before it concludes, and the stale-read guard.
 */

import { MADE } from "../engine/solve/marks-made.ts";
import { bindingLoops, compileExpr, type Recheck } from "./compile-expr.ts";
import { MAX_GROWTH, power, techniqueGrowth } from "./compile-growth.ts";
import { emitSays, type SaysVariant, saysDeclarations } from "./compile-says.ts";
import {
  answerCount,
  CompileError,
  type Env,
  elem,
  expect,
  expectElem,
  isArray,
  isSetOf,
  type Line,
  Out,
  type Scope,
  type Shared,
  type Slot,
  type Sort,
  tsType,
  type Val,
} from "./compile-sorts.ts";
import { checkStated } from "./compile-stated.ts";
import { clueReadsAt, freeNames, mentions, readsMarks } from "./compile-terms.ts";
import type { Technique } from "./description.ts";
import { blaming } from "./errors.ts";
import { type Binder, children, type Expr } from "./expr.ts";
import { footprintOf } from "./footprint.ts";
import { noted, readDefinitions } from "./notes.ts";

// --- a technique ------------------------------------------------------------

export const capitalized = (id: string): string => id[0].toUpperCase() + id.slice(1);

/** The sorts each binder of a technique takes, for its binding's type. */
function binderSorts(t: Technique, env: Env): { name: string; sort: Sort }[] {
  const sorts: { name: string; sort: Sort }[] = [];
  const probe = new Out(0);
  bindingLoops(
    t.binders,
    new Map(),
    { ...env, used: new Set(), scratch: null, hoist: null, boardRoot: null },
    probe,
    (sc) => {
      for (const b of t.binders) {
        const v = sc.get(b.name);
        if (v !== undefined) sorts.push({ name: b.name, sort: v.sort });
      }
    },
  );
  return sorts;
}

/** One of a binding's reads of the marks made again: the statements that
 * make it, its truth, and how many of the binders' loops are open where a
 * binding it fails is left, so that the bindings it governs are passed over
 * with it. */
export interface Reread {
  lines: readonly Line[];
  code: string;
  leave: number;
}

/**
 * A binding's reads of the marks that a fact made since could have changed:
 * whether each binder's element is still in its set, each `=` names what its
 * term reads now, and each `where` holds, compiled at the binding, outermost
 * first. A read is made again only where another binding's facts can come
 * between it and the binding, a loop opened since; and only where it reads
 * the marks, since the board's deal and the binders' names do not change. A
 * read the language cannot state again (a subset's membership) is false, so
 * its bindings are passed over whenever a count moves. A set named by `=`
 * that the binding reads only by its groups is read again only at those
 * groups (`groupRereads`).
 */
function rereads(
  binders: readonly Binder[],
  rest: readonly (Expr | null)[],
  scope: Scope,
  env: Env,
): Reread[] {
  const out: { expr: Expr; read: number; leave: number; set?: number }[] = [];
  const levels = new Map<string, number>();
  let loops = 0;
  for (const [i, bnd] of binders.entries()) {
    const name: Expr = { k: "name", name: bnd.name };
    if (bnd.kind === "let") {
      if (readsMarks(bnd.of, env))
        out.push({
          expr: { k: "bin", op: "=", a: name, b: bnd.of },
          read: loops,
          leave: loops,
          set: i,
        });
    } else {
      loops++;
      // The set is read ahead of the binder's own loop, an element of it at
      // a time in it.
      if (readsMarks(bnd.of, env))
        out.push({ expr: memberOf(name, bnd.of), read: loops - 1, leave: loops });
    }
    if (bnd.where !== null && readsMarks(bnd.where, env))
      out.push({ expr: bnd.where, read: loops, leave: loops });
    levels.set(bnd.name, loops);
  }
  return out
    .filter((r) => r.read < loops)
    .flatMap(({ expr, leave, set }): Reread[] => {
      if (set !== undefined) {
        const after = [
          binders[set].where,
          ...binders.slice(set + 1).flatMap((b) => [b.of, b.where]),
          ...rest,
        ].filter((e): e is Expr => e !== null);
        const groups = groupRereads(binders[set].name, after, levels, scope, env);
        if (groups !== null) return groups;
      }
      const o = new Out(0);
      const mark = Out.mark();
      const used = new Set(env.used);
      const scratch: string[] = [];
      try {
        const v = compileExpr(expr, scope, { ...env, scratch }, o);
        expect(v, "bool", "a read made again");
        env.scratch?.push(...scratch);
        return [{ lines: flatLines(o), code: v.code, leave }];
      } catch (e) {
        if (!(e instanceof CompileError)) throw e;
        Out.rewind(mark);
        env.used.clear();
        for (const u of used) env.used.add(u);
        return [{ lines: [], code: "false", leave }];
      }
    });
}

/**
 * A set `S` named by `=` ahead of the loops, read by the binding only as the
 * groups `through(t, S)` of terms `t` of the binders, its groups kept on the
 * marks: whether each such group is the one the binding took, the kept
 * groups caught up and read at `t`. A placement elsewhere leaves the binding
 * as it was, where reading `S` whole again would pass it over: Filling's
 * `O = alike` changed with nearly every placement, and ended each run at
 * its first. A group's read fails for the bindings of its terms' values, so
 * that is the scope it leaves. `null` where `after`, what is read after `S`
 * is bound, reads it otherwise, or its groups are not kept.
 */
function groupRereads(
  s: string,
  after: readonly Expr[],
  levels: ReadonlyMap<string, number>,
  scope: Scope,
  env: Env,
): Reread[] | null {
  const terms = new Map<string, Expr>();
  if (!after.every((e) => throughOnly(e, s, new Set(), terms))) return null;
  const S = scope.get(s);
  const kept = S?.edgeSet?.() ?? null;
  if (S?.at === undefined || kept === null) return null;
  const key = `keptEdgeGroups(sp, b, ${kept.clues ? "cl" : "null"}, ${kept.fn}, ${kept.arg}, ${env.answerSort === "edge"})`;
  // The groups the binding read, taken where `S` is bound.
  const then = S.at.made.get(key);
  if (then === undefined) return null;
  const reads: Reread[] = [];
  for (const t of terms.values()) {
    if (readsMarks(t, env)) return null;
    const names = new Set<string>();
    freeNames(t, names, new Set());
    let leave = levels.get(s) ?? 0;
    for (const n of names) leave = Math.max(leave, levels.get(n) ?? 0);
    const o = new Out(0);
    const x = compileExpr(t, scope, env, o);
    expectElem(x, "cell", "through");
    const now = Out.fresh("_now");
    const was = `${then.code}.of(${x.code})`;
    reads.push({
      lines: [
        ...flatLines(o),
        { indent: 0, text: `const ${now} = ${key}.of(${x.code});` },
      ],
      code: `${now} === ${was} || sameSet(${now}, ${was})`,
      leave,
    });
  }
  if (kept.clues) env.readsClues.yes = true;
  env.used.add("keptEdgeGroups");
  env.used.add("sameSet");
  return reads;
}

/** One of a binding's reads made afresh for the stale-read guard: the
 * statements that make it, its truth, and what it reads, for the error. */
export interface FreshRead {
  lines: readonly Line[];
  code: string;
  what: string;
}

/**
 * Every read a binding makes of its binders, made afresh at the binding for
 * the stale-read guard (`staleChecking` in the runtime): each element still
 * in its set, each `=` naming what its term reads, each `where` holding. It
 * is written apart from `rereads` and narrows nothing: every binder, whether
 * or not a fact could have come between, read from the marks with no count.
 * A set the binding reads only by its groups is compared at those groups,
 * joined afresh from the set read now, not the kept ones. A read the
 * language cannot state again is not made.
 */
function freshReads(
  binders: readonly Binder[],
  rest: readonly (Expr | null)[],
  scope: Scope,
  env: Env,
): FreshRead[] {
  const out: FreshRead[] = [];
  const attempt = (what: string, make: (o: Out, e: Env) => string): void => {
    const o = new Out(0);
    const mark = Out.mark();
    const used = new Set(env.used);
    try {
      // No buffer is kept for the function: a build drops the guard, and a
      // buffer declared outside it would be made on every call.
      const code = make(o, { ...env, scratch: null });
      out.push({ lines: flatLines(o), code, what });
    } catch (e) {
      if (!(e instanceof CompileError)) throw e;
      Out.rewind(mark);
      env.used.clear();
      for (const u of used) env.used.add(u);
    }
  };
  const truth = (expr: Expr) => (o: Out, e: Env) => {
    const v = compileExpr(expr, scope, e, o);
    expect(v, "bool", "a read made afresh");
    return v.code;
  };
  for (const [i, bnd] of binders.entries()) {
    const name: Expr = { k: "name", name: bnd.name };
    if (bnd.kind === "let") {
      const after = [
        bnd.where,
        ...binders.slice(i + 1).flatMap((b) => [b.of, b.where]),
        ...rest,
      ].filter((e): e is Expr => e !== null);
      const terms = new Map<string, Expr>();
      const S = scope.get(bnd.name);
      // Asking for a set's kept groups declares what keeps them, so only a
      // set read by its groups alone asks.
      const kept = after.every((e) => throughOnly(e, bnd.name, new Set(), terms))
        ? (S?.edgeSet?.() ?? null)
        : null;
      const then =
        kept === null || S?.at === undefined
          ? undefined
          : S.at.made.get(
              `keptEdgeGroups(sp, b, ${kept.clues ? "cl" : "null"}, ${kept.fn}, ${kept.arg}, ${env.answerSort === "edge"})`,
            );
      if (then !== undefined)
        attempt(`${bnd.name}'s groups`, (o, e) => {
          const now = compileExpr(bnd.of, scope, e, o);
          const groups = Out.fresh("_fg");
          o.emit(`const ${groups} = edgeGroups(sp, ${now.code});`);
          e.used.add("edgeGroups");
          e.used.add("sameSet");
          return [...terms.values()]
            .map((t) => {
              const x = compileExpr(t, scope, e, o);
              expectElem(x, "cell", "through");
              return `sameSet(${groups}.of(${x.code}), ${then.code}.of(${x.code}))`;
            })
            .join(" && ");
        });
      else attempt(`${bnd.name} =`, truth({ k: "bin", op: "=", a: name, b: bnd.of }));
    } else if (bnd.kind === "in")
      attempt(`${bnd.name} in`, truth(memberOf(name, bnd.of)));
    if (bnd.where !== null) attempt(`where of ${bnd.name}`, truth(bnd.where));
  }
  return out;
}

/** Whether `e` reads the set named `s` only as `through(t, s)`, each `t`
 * bound outside `e` (gathered into `terms`, by its form). */
function throughOnly(
  e: Expr,
  s: string,
  local: ReadonlySet<string>,
  terms: Map<string, Expr>,
): boolean {
  if (e.k === "name") return e.name !== s;
  const [t, set] = e.k === "call" && e.fn === "through" ? e.args : [];
  if (set?.k === "name" && set.name === s && !local.has(s)) {
    const names = new Set<string>();
    freeNames(t, names, new Set());
    if ([...names].some((n) => local.has(n))) return false;
    terms.set(JSON.stringify(t), t);
    return throughOnly(t, s, local, terms);
  }
  if (e.k === "quant" || e.k === "agg") {
    const inner = new Set([...local, ...e.binders.map((b) => b.name)]);
    return children(e).every((c) => throughOnly(c, s, inner, terms));
  }
  return children(e).every((c) => throughOnly(c, s, local, terms));
}

/** `x in of`, where `of` is a range or a set stated member by member, which
 * a binder ranges over but no `in` reads, as the comparisons they are. */
function memberOf(x: Expr, of: Expr): Expr {
  if (of.k === "call" && of.fn === "range" && of.args.length === 2) {
    const [lo, hi] = of.args;
    return {
      k: "bin",
      op: "and",
      a: { k: "bin", op: "<=", a: lo, b: x },
      b: { k: "bin", op: "<=", a: x, b: hi },
    };
  }
  if (of.k === "set" && of.elems.length > 0)
    return of.elems
      .map((e): Expr => ({ k: "bin", op: "=", a: x, b: e }))
      .reduce((a, b) => ({ k: "bin", op: "or", a, b }));
  return { k: "bin", op: "in", a: x, b: of };
}

/** `o`'s statements, its slots' among them, each at its indent in `o`. */
function flatLines(o: Out): Line[] {
  return o.entries.flatMap((e) =>
    "text" in e
      ? [{ indent: e.indent, text: e.text }]
      : e.lines.map((l) => ({ indent: e.indent + l.indent, text: l.text })),
  );
}

/** The kinds of mark ({@link MADE}) each of the marks' members a compiled
 * line names reads; a write, what to visit, or a size the marks hold, reads
 * none a binding rests on. Any other mention of the marks, `b` passed to a function of the
 * runtime, reads every kind. */
const READS = new Map<string, number>([
  ...["grid", "known", "value"].map((m): [string, number] => [m, 1 << MADE.value]),
  ...["cands", "cand", "has", "candCount", "candFirst", "candList"].map(
    (m): [string, number] => [m, 1 << MADE.cand],
  ),
  ["edgeCand", 1 << MADE.edgeMark],
  ["markOf", 1 << MADE.cellMark],
  ...["pairOf", "relatedOf"].map((m): [string, number] => [m, 1 << MADE.relation]),
  // The count of placements and cell marks, by which a kept term is kept.
  ["placed", (1 << MADE.value) | (1 << MADE.cellMark)],
  ...[
    "placeAt",
    "strikeAt",
    "edgeStrikeAt",
    "markAt",
    "relateAt",
    "visit",
    "domain",
    "repeat",
    "times",
  ].map((m): [string, number] => [m, 0]),
]);
const EVERY_KIND = (1 << Object.keys(MADE).length) - 1;

/** The kinds of mark a line of compiled code reads: the code names the
 * marks `b` and nothing else so (`compileTechnique`'s signature). */
function kindsRead(line: string): number {
  let kinds = 0;
  for (const m of line.matchAll(/\bb\b(?:\.(\w+))?/g))
    kinds |= m[1] === undefined ? EVERY_KIND : (READS.get(m[1]) ?? EVERY_KIND);
  return kinds;
}

/**
 * Write each binding's check: for each kind of mark read ahead of it, the
 * count of facts that changed that kind is taken in the latest slot in scope
 * that no read of the kind precedes, and a binding whose counts moved reads
 * its binders again; one whose reads no longer hold leaves their scope, its
 * element left to visit again. A technique run on placing is run again, by
 * `rerun`. Whether a left loop marked the run to be run again.
 */
function rechecked(r: Recheck, body: Out, rerun: string | null, env: Env): boolean {
  // A kind of mark the description keeps none of no fact changes.
  const kept =
    (1 << MADE.value) |
    (1 << MADE.cand) |
    (env.edgeMark === null ? 0 : 1 << MADE.edgeMark) |
    (env.cellMark === null ? 0 : 1 << MADE.cellMark) |
    (env.relation === null ? 0 : 1 << MADE.relation);
  const before = readsBefore(body);
  const taken = new Map<string, string>();
  const labels = new Map<Line, string>();
  let stale = false;
  for (const check of r.checks) {
    if (check.reads.length === 0) continue;
    const kinds = (before.get(check.at) ?? EVERY_KIND) & kept;
    const moved = countsMoved(check, kinds, before, taken);
    if (moved.length === 0) continue;
    const again =
      check.visit === null ? "" : `if (_visit !== null) _visit[${check.visit}] = 1; `;
    const lines: Line[] = [{ indent: 0, text: `if (${moved.join(" || ")}) {` }];
    // A read that fails fails for every binding it governs, so its scope is
    // left: its loop goes on to the next, and the function's start is left
    // by returning.
    for (const read of check.reads) {
      if (read.leave !== 0 && rerun !== null) stale = true;
      const leave = leaveOf(read.leave, check.loops, { body, labels, rerun });
      for (const l of read.lines) lines.push({ indent: l.indent + 1, text: l.text });
      lines.push({ indent: 1, text: `if (!(${read.code})) { ${again}${leave} }` });
    }
    lines.push({ indent: 0, text: "}" });
    check.at.lines.push(...lines);
  }
  if (stale) r.chain[0].slot.lines.push({ indent: 0, text: "let _stale = false;" });
  return stale;
}

/** The kinds of mark read before each slot of `body`. */
function readsBefore(body: Out): Map<Slot, number> {
  const before = new Map<Slot, number>();
  let read = 0;
  for (const e of body.entries) {
    if ("text" in e) {
      read |= kindsRead(e.text);
      continue;
    }
    before.set(e, read);
    for (const l of e.lines) read |= kindsRead(l.text);
  }
  return before;
}

/** The comparisons by which a check's counts of the kinds `kinds` moved,
 * each count taken (once, by `taken`) in the latest slot of its chain that
 * no read of the kind precedes. */
function countsMoved(
  check: Recheck["checks"][number],
  kinds: number,
  before: ReadonlyMap<Slot, number>,
  taken: Map<string, string>,
): string[] {
  const moved: string[] = [];
  for (const k of Object.values(MADE)) {
    if ((kinds & (1 << k)) === 0) continue;
    let place = check.chain[0];
    for (let i = check.chain.length - 1; i >= 0; i--)
      if (((before.get(check.chain[i].slot) ?? EVERY_KIND) & (1 << k)) === 0) {
        place = check.chain[i];
        break;
      }
    // Only a loop opened since the count runs another binding, whose
    // facts could move it.
    if (place.loops === check.loops.length) continue;
    const at = place.slot;
    const key = `${at.seq}_${k}`;
    let name = taken.get(key);
    if (name === undefined) {
      name = `${Out.fresh("_m")}_${k}`;
      taken.set(key, name);
      at.lines.push({ indent: 0, text: `const ${name} = b.made[${k}];` });
    }
    moved.push(`b.made[${k}] !== ${name}`);
  }
  return moved;
}

/** How a failed read leaves its scope: the function's start by returning,
 * and a loop by going on to its next, under a label written once. */
function leaveOf(
  depth: number,
  loops: readonly Line[],
  at: {
    readonly body: Out;
    readonly labels: Map<Line, string>;
    readonly rerun: string | null;
  },
): string {
  const { body, labels, rerun } = at;
  if (depth === 0) return rerun === null ? "return fired;" : `return ${rerun} | fired;`;
  const loop = loops[depth - 1];
  let label = labels.get(loop);
  if (label === undefined) {
    // A technique's binders' loops nest in one chain, so the depth names one
    // in the function; a fresh name would renumber the module's others.
    label = `R${depth}`;
    labels.set(loop, label);
    const i = body.entries.indexOf(loop);
    if (i < 0) throw new CompileError("a binder's loop is not the technique's own");
    body.entries.splice(i, 0, { indent: loop.indent, text: `${label}:` });
  }
  return `${rerun === null ? "" : "_stale = true; "}continue ${label};`;
}

/** Write each binding's stale-read guard, after its reads made again: under
 * the runtime's switch, every read of its binders made afresh, each that no
 * longer holds an error. */
function freshChecked(r: Recheck, id: string, env: Env): void {
  for (const check of r.checks) {
    if (check.fresh.length === 0) continue;
    env.used.add("staleChecking");
    env.used.add("freshBinding");
    // The guard is half again the module's size: a build drops it. `DEV` is
    // the module's (`runtimeImport`).
    const lines: Line[] = [{ indent: 0, text: "if (DEV && staleChecking) {" }];
    for (const read of check.fresh)
      for (const l of read.lines) lines.push({ indent: l.indent + 1, text: l.text });
    const holds = check.fresh.map((read) => read.code).join(", ");
    const what = check.fresh.map((read) => JSON.stringify(read.what)).join(", ");
    lines.push(
      {
        indent: 1,
        text: `freshBinding(${JSON.stringify(id)}, [${holds}], [${what}]);`,
      },
      { indent: 0, text: "}" },
    );
    check.at.lines.push(...lines);
  }
}

/** A technique compiled: its function, whether it reads the board's clues,
 * and the bindings that name a clue: each an element's, with the kinds
 * placed at its sort, whose clues are the ones at it (a corner's, not the
 * cell's of the same index), and each a clue's index in its kind's list, by
 * the kind. */
export interface CompiledTechnique {
  readonly code: string;
  readonly clues: boolean;
  /** The terms its firings say that name slots. */
  readonly slotTerms: readonly string[];
  /** The terms its firings say that name a clue, each a clue's index in
   * its kind's list, by the kind. */
  readonly clueTerms: Readonly<Record<string, string>>;
  /** And the mark roles that hold clues, by the kind. */
  readonly clueMarks: Readonly<Record<string, string>>;
  /** Whether it places, strikes nothing and reads no candidate: a walk of
   * notes offers it before the notes are set up. */
  readonly leads: boolean;
  readonly reads: {
    readonly at: Readonly<Record<string, readonly string[]>>;
    readonly clues: Readonly<Record<string, string>>;
  };
}

export function compileTechnique(t: Technique, env: Env): CompiledTechnique {
  const fnName = t.id.includes(".") ? t.id.slice(t.id.indexOf(".") + 1) : t.id;
  return blaming(t, () => Out.own(fnName, () => techniqueFunction(t, fnName, env)));
}

/** The comment over technique `t`'s function: each of its formulas, and each
 * definition they read. */
function techniqueNote(t: Technique, env: Env): string {
  const formulas = [
    t.premise,
    t.conclude,
    ...t.binders.flatMap((b) => [b.of, b.where]),
  ];
  return noted([
    [`techniques.${t.id}.for`, t.binders],
    [`techniques.${t.id}.premise`, t.premise],
    [`techniques.${t.id}.conclude`, t.conclude],
    ...readDefinitions(formulas, env.defs),
  ]);
}

/** What compiling one technique's function shares among its parts: the
 * environments its statements compile in, the body written, and what the
 * body turns out to read, known once it is written. */
interface TechniqueBuild {
  readonly t: Technique;
  readonly fnName: string;
  readonly env: Env;
  /** The technique's statements' environment. */
  readonly tenv: Env;
  /** Its binders' statements' environment, built on `tenv`. */
  readonly benv: Env;
  readonly body: Out;
  /** The body's start, where a placed cell is in scope and reads hoist to. */
  readonly root: Slot;
  readonly recheck: Recheck;
  readonly sorts: readonly { name: string; sort: Sort }[];
  readonly saysType: string;
  readonly readsClues: { yes: boolean };
  readonly readsCands: { yes: boolean };
  readonly memos: Map<string, readonly string[]>;
  readonly scratch: string[];
  readonly held: string[];
  readonly epoch: { used: boolean };
  /** Where the kept candidates are first read, and read again after each
   * firing. */
  readonly keep: Slot;
  readonly refills: Slot[];
  /** The mark roles that hold clues, by the kind. */
  readonly clueMarks: Record<string, string>;
  /** The fields of what a firing says, by group, as the module's type for it. */
  readonly saysFields: { variants: SaysVariant[] };
  readonly foot: ReturnType<typeof footprintOf>;
  readonly visitAt: { slot: Slot | null; groups: Map<string, string> };
}

function techniqueFunction(t: Technique, fnName: string, env: Env): CompiledTechnique {
  // A strike runs no placing technique, so a rung's reads of `value` and
  // `known` hold across one (`hoist` below).
  if (t.on === "strike" && places(t.conclude, env))
    throw new CompileError(`${t.id}: a technique run on striking only strikes`);
  const build = techniqueBuild(t, fnName, env);
  const { tenv, benv, body, recheck, root } = build;
  const fire = (sc: Scope): void => fireBinding(build, sc);
  const params =
    t.on !== null
      ? placedLoops(t, { tenv, benv, env, body, recheck, root }, fire)
      : allLoops(t, benv, body, recheck, fire);
  const growth = finishBody(build);
  const text = [...build.scratch.map((d) => `  ${d}`), ...body.text()];
  if (growth > MAX_GROWTH)
    throw new CompileError(
      `${t.id}: its dearest read grows with the board as ${power(growth)}, past ${power(MAX_GROWTH)}: bind a set once outside the loops that read it, or keep what it reads (docs/descriptions.md § "What a technique compiles to")`,
    );
  if (t.says !== null)
    checkStated(t.id, t.says, build.saysFields.variants, tenv.factSays?.sorts ?? null, {
      ringSorts: env.rings ?? null,
      binders: env.numerals ? t.binders : null,
    });
  const code = techniqueDeclarations(build, { growth, params, text }).join("\n");
  const { slotTerms, clueTerms } = saidTerms(
    [
      ...build.saysFields.variants.map((v) => v.sorts),
      tenv.factSays?.sorts ?? new Map<string, Sort>(),
    ],
    env,
  );
  return {
    code,
    clues: build.readsClues.yes,
    slotTerms: [...slotTerms],
    clueTerms,
    clueMarks: build.clueMarks,
    leads:
      places(t.conclude, env) &&
      !concludes(t.conclude, "strike", env) &&
      !readsCandidatesOf(t, env),
    reads: techniqueReads(t, build.sorts, env),
  };
}

/** Where what `t` says of a fact is collected, if it says anything. */
function factSaysOf(t: Technique, fnName: string): Env["factSays"] {
  if (t.says?.fact == null) return undefined;
  return {
    says: t.says.fact,
    buffer: `${fnName}FactSays`,
    fields: { terms: [], marks: [] },
    sorts: new Map(),
  };
}

/** What a technique's binders are compiled in: `tenv`, sharing terms and
 * rechecking, and visiting by the footprint where the technique has one. */
function binderEnv(t: Technique, env: Env, tenv: Env, recheck: Recheck) {
  // The binders' statements share their terms as a premise's do: no fact is
  // made among them, and one is read again only where `sharedReach` allows.
  // Bridges' `cap(c, y)` reads `has(c, y)` three times in one `where`.
  const benv: Env = { ...tenv, shared: { made: new Map() }, recheck };
  const foot = footprintOf(t, env);
  const visitAt = { slot: null as Slot | null, groups: new Map<string, string>() };
  if (foot !== null) {
    benv.visitBinder = t.binders[foot.sets?.length ?? 0];
    benv.visitAt = visitAt;
    env.used.add("type Footprint");
  }
  return { benv, foot, visitAt };
}

/** The environment a technique's statements are compiled in, which writes what
 * they read and keep to `kept`. A rung reads a cell's candidates many times a
 * scan, so it keeps them; a technique run on placing or striking reads few,
 * each time, and does not. */
function techniqueEnv(
  t: Technique,
  fnName: string,
  env: Env,
  {
    readsClues,
    readsCands,
    memos,
    scratch,
    held,
    epoch,
  }: Pick<
    TechniqueBuild,
    "readsClues" | "readsCands" | "memos" | "scratch" | "held" | "epoch"
  >,
): Env {
  const onPlace = t.on !== null;
  return {
    ...env,
    readsClues,
    readsCands,
    memos: onPlace ? undefined : memos,
    memo: !onPlace,
    scratch,
    ...(onPlace ? {} : { held }),
    hoist: null,
    boardRoot: null,
    epoch: onPlace ? null : epoch,
    factSays: factSaysOf(t, fnName),
  };
}

/** A technique's environments and its function body's start: the facts'
 * counters, the hoisting root, and the slot where kept candidates are read. */
function techniqueBuild(t: Technique, fnName: string, env: Env): TechniqueBuild {
  const kept = {
    readsClues: { yes: false },
    readsCands: { yes: false },
    memos: new Map<string, readonly string[]>(),
    scratch: [],
    held: [],
    epoch: { used: false },
  };
  const tenv = techniqueEnv(t, fnName, env, kept);
  if (t.binders.some((b) => b.kind === "fill"))
    throw new CompileError(`${t.id}: a filling binds in a quantifier, not a technique`);
  const sorts = binderSorts(t, tenv);
  const body = new Out(1);
  body.emit(`const facts = ${fnName}Facts;`);
  body.emit("let fired = 0;");
  body.emit("let changed = false;");
  const recheck: Recheck = {
    binders: [],
    chain: [{ slot: body.slot(0), loops: 0 }],
    loops: [],
    checks: [],
  };
  // A solve makes each fact as it concludes it, so a placement would change
  // a `value` or `known` read before it; a strike changes neither.
  const root = body.slot(0);
  tenv.hoist = {
    root,
    loops: 0,
    marks: !places(t.conclude, env),
    projections: new Map(),
  };
  tenv.boardRoot = root;
  // The facts and the kept candidates live in one buffer each a function,
  // emptied each call: a rung never runs inside its own call (a firing runs
  // only the techniques run on placing and striking), `fire` reads the facts
  // before it returns, and one run on striking, which a strike of its own
  // runs again, has its facts copied before they are made
  // (`strikingRung`). The candidates are kept only by a technique that
  // reads them, which is known once its body is compiled.
  const keep = body.slot(0);
  const { benv, foot, visitAt } = binderEnv(t, env, tenv, recheck);
  return {
    t,
    fnName,
    env,
    tenv,
    benv,
    body,
    root,
    recheck,
    sorts,
    saysType: `${capitalized(fnName)}Says`,
    ...kept,
    keep,
    refills: [],
    clueMarks: {},
    saysFields: { variants: [] },
    foot,
    visitAt,
  };
}

/** The statements one binding runs: its reads made again, its premise, its
 * conclusion, and the firing that hands the facts on. */
function fireBinding(build: TechniqueBuild, sc: Scope): void {
  const { t, tenv, benv, body, recheck } = build;
  const shared: Shared = { made: new Map() };
  // Nothing is moved out of a binding's reads made again, nor shared with
  // what was computed before the facts that made a read stale.
  const readEnv = (): Env => ({
    ...benv,
    hoist: null,
    boardRoot: null,
    shared: { made: new Map() },
    recheck: undefined,
    visitBinder: undefined,
    visitAt: undefined,
  });
  const visited =
    benv.visitBinder === undefined ? undefined : sc.get(benv.visitBinder.name);
  recheck.checks.push({
    at: body.slot(0),
    chain: [...recheck.chain],
    loops: [...recheck.loops],
    visit: visited?.code ?? null,
    reads: rereads(recheck.binders, [t.premise, t.conclude], sc, readEnv()),
    fresh: freshReads(t.binders, [t.premise, t.conclude], sc, readEnv()),
  });
  if (t.premise !== null) {
    const p = compileExpr(t.premise, sc, { ...tenv, shared }, body);
    expect(p, "bool", "premise");
    body.emit(`if (!(${p.code})) continue;`);
  }
  body.emit("facts.length = 0;");
  if (tenv.factSays !== undefined) body.emit(`${tenv.factSays.buffer}.length = 0;`);
  body.emit("changed = false;");
  const c = compileExpr(t.conclude, sc, { ...tenv, concluding: true, shared }, body);
  expect(c, "bool", "conclusion");
  // A conclusion that is false proves the marks inconsistent.
  body.emit(`if (!(${c.code})) return -1;`);
  body.open("if (changed || facts.length > 0) {");
  body.emit("fired = 1;");
  emitFiring(build, sc, shared);
  body.close();
}

/** A binding that changed the marks: what its step speaks of, and the call
 * of `fire`. */
function emitFiring(build: TechniqueBuild, sc: Scope, shared: Shared): void {
  const { t, tenv, body } = build;
  // A set is a buffer the next binding refills, and a reason may keep it
  // past that, as a plan does, so the binding holds a copy.
  const binding = `{ ${build.sorts
    .map((s) => `${s.name}: v_${s.name}${isArray(s.sort) ? ".slice()" : ""}`)
    .join(", ")} }`;
  // What the step speaks of is read here, on the marks before the facts are
  // made, and only on a hint's path: a solve passes no `fire`.
  let said = "";
  if (t.says !== null) {
    said = ", _says";
    body.open("if (fire !== null) {");
    build.saysFields.variants = emitSays({
      t,
      says: t.says,
      sc,
      tenv,
      body,
      shared,
      saysType: build.saysType,
      readsClues: build.readsClues,
      clueMarks: build.clueMarks,
    });
  }
  // A technique run on placing makes every firing; a rung stops at the
  // first unless `fire` asks for the rest.
  if (t.on !== null) {
    body.emit(
      `${t.says === null ? "if (fire !== null) " : ""}fire(${binding}, facts${said});`,
    );
    if (t.says !== null) body.close();
    return;
  }
  body.emit(
    t.says === null
      ? `if (fire !== null && !fire(${binding}, facts)) return 1;`
      : `if (!fire(${binding}, facts${said})) return 1;`,
  );
  if (t.says !== null) body.close();
  // The firing changed the marks the kept candidates were read from.
  build.refills.push(body.slot(0));
  if (build.epoch.used) body.emit("_epoch++;");
}

/** The body's end, once its loops are written: the reads made again, the
 * visit line, the kept candidates and the memos cleared. Its dearest read's
 * growth. */
function finishBody(build: TechniqueBuild): number {
  const { t, fnName, env, body, recheck, keep, refills } = build;
  const end = body.slot(0);
  body.emit("return fired;");
  // A read made again runs only once a fact has moved a count, so it is no
  // part of what a run costs.
  const growth = techniqueGrowth(body.text());
  // Before the `_visit` line, which reads what to visit and no mark.
  // A technique run on placing is not run again by a fixpoint, so where it
  // passed a binding over it runs again on the cell.
  const rerun =
    t.on !== null
      ? `${fnName}(b, sp, ${build.readsClues.yes ? "cl, " : ""}v_${t.binders[0].name}, fire)`
      : null;
  if (rechecked(recheck, body, rerun, env))
    end.lines.push({ indent: 0, text: `if (_stale) return ${rerun} | fired;` });
  freshChecked(recheck, t.id, env);
  if (build.foot !== null)
    emitVisit(t, build.foot, `${fnName}Footprint`, build.visitAt);
  if (build.readsCands.yes) keepCands([keep, ...refills], `${fnName}Cands`, env);
  // A probe of the body's sorts may have called a function the body does
  // not.
  const called = body.text().join("\n");
  const maps = new Set(
    [...build.memos].flatMap(([name, m]) => (called.includes(`${name}(`) ? m : [])),
  );
  for (const m of maps)
    for (const s of [keep, ...refills])
      s.lines.push({ indent: 0, text: `${m}.clear();` });
  return growth;
}

/** The module text of a technique: its binding's and step's types, its
 * buffers, its footprint, and the function around `text`. */
function techniqueDeclarations(
  build: TechniqueBuild,
  fn: { growth: number; params: string; text: readonly string[] },
): string[] {
  const { t, fnName, tenv, saysType, foot } = build;
  const bindingType = `${capitalized(fnName)}Binding`;
  const clueParam = build.readsClues.yes ? "cl: Dealt, " : "";
  // The generated code names nothing else `sp`, so a body that never says it
  // reads no geometry, and the parameter is marked unread.
  const spParam = fn.text.some((l) => /\bsp\b/.test(l)) ? "sp" : "_sp";
  return [
    `export interface ${bindingType} {`,
    ...build.sorts.map((s) => `  ${s.name}: ${tsType(s.sort)};`),
    "}",
    "",
    ...(t.says === null
      ? []
      : saysDeclarations(
          t.says,
          build.saysFields.variants,
          tenv.factSays ?? null,
          saysType,
        )),
    `const ${fnName}Facts: number[] = [];`,
    ...(tenv.factSays === undefined
      ? []
      : [`const ${fnName}FactSays: ${saysType}Fact[] = [];`]),
    ...(build.readsCands.yes ? [`let ${fnName}Cands = new Int32Array(0);`] : []),
    ...build.held,
    ...(foot === null
      ? []
      : [
          "",
          "/** What a binding at one element of its first binder reads. */",
          `const ${fnName}Footprint: Footprint = ${JSON.stringify(foot)};`,
        ]),
    `\n${techniqueNote(t, tenv)}`,
    `/** Its dearest read grows with the board as ${power(fn.growth)}. */`,
    `export function ${fnName}(b: Marks, ${spParam}: GridSpace, ${clueParam}${fn.params}fire: Fire<${bindingType}${t.says === null ? "" : `, ${saysType}`}> | null): number {`,
    ...fn.text,
    "}",
  ];
}

/** What a technique's bindings read: each an element's, with the kinds
 * placed at its sort whose clues it reads, and each a clue's kind. */
function techniqueReads(
  t: Technique,
  sorts: readonly { name: string; sort: Sort }[],
  env: Env,
): CompiledTechnique["reads"] {
  const named = (s: { sort: Sort }): string | null =>
    s.sort.k === "elem" ? s.sort.e : null;
  const readAt = clueReadsAt(t.binders, [t.premise, t.conclude], env.defs);
  const marked = env.markedKinds ?? new Set<string>();
  return {
    at: Object.fromEntries(
      sorts.flatMap((s) => {
        const e = named(s);
        const kinds = [...env.clues]
          .filter(
            ([k, c]) =>
              c.at.k === "elem" &&
              c.at.e === e &&
              (marked.has(k) || readAt.get(s.name)?.has(k) === true),
          )
          .map(([k]) => k);
        return kinds.length === 0 ? [] : [[s.name, kinds]];
      }),
    ),
    clues: Object.fromEntries(
      sorts.flatMap((s) => {
        const e = named(s);
        return e?.startsWith("clue ") ? [[s.name, e.slice("clue ".length)]] : [];
      }),
    ),
  };
}

/** The terms a firing says that name slots, which a fill board marks in its
 * margin, off the cells every other term names; and those that name a clue,
 * which a fill board marks where it draws it, by its kind. */
function saidTerms(
  sortsOf: readonly ReadonlyMap<string, Sort>[],
  env: Env,
): { slotTerms: Set<string>; clueTerms: Record<string, string> } {
  const slotTerms = new Set<string>();
  const clueTerms: Record<string, string> = {};
  for (const sorts of sortsOf)
    for (const [name, s] of sorts) {
      const of = s.k === "set" ? s.of : s;
      if (of.k !== "elem") continue;
      if (of.e === "slot") slotTerms.add(name);
      if (of.e.startsWith("clue ") && env.clues.has(of.e.slice("clue ".length)))
        clueTerms[name] = of.e.slice("clue ".length);
    }
  return { slotTerms, clueTerms };
}

/** Whether technique `t` reads candidates: binds a filling, or mentions
 * `cand` in a binder, its premise or its conclusion. */
function readsCandidatesOf(t: Technique, env: Env): boolean {
  return (
    t.binders.some((b) => b.kind === "fill") ||
    [
      ...t.binders.flatMap((b) => (b.kind === "fill" ? [] : [b.of, b.where])),
      t.premise,
      t.conclude,
    ].some((x) => x !== null && mentions(x, "cand", env.defs, new Set()))
  );
}

/** What compiling a technique's loops writes into. */
interface LoopsEnv {
  readonly tenv: Env;
  readonly benv: Env;
  readonly env: Env;
  readonly body: Out;
  readonly recheck: Recheck;
  /** The function body.s start, where the placed cell is in scope. */
  readonly root: Slot;
}

/** A technique run on placing or striking: its first binder is the placed
 * or struck cell, a parameter, filtered by its `where`, and the rest loop.
 * Its parameter's declaration. */
function placedLoops(t: Technique, l: LoopsEnv, fire: (sc: Scope) => void): string {
  const { tenv, benv, env, body, recheck, root } = l;
  const [first, ...rest] = t.binders;
  if (first === undefined || first.kind !== "in")
    throw new CompileError(
      `${t.id}: a technique run on ${t.on === "strike" ? "striking binds the struck" : "placing binds the placed"} cell first`,
    );
  const of = compileExpr(
    first.of,
    new Map(),
    { ...tenv, hoist: null, boardRoot: null },
    new Out(0),
  );
  const held = env.answerSort;
  if (!isSetOf(of.sort, held))
    throw new CompileError(`${t.id}: its first binder is not over ${held}s`);
  const sc = new Map<string, Val>([
    [first.name, { code: `v_${first.name}`, sort: elem(held), at: root }],
  ]);
  if (first.where !== null) {
    const w = compileExpr(first.where, sc, benv, body);
    expect(w, "bool", `where of ${first.name}`);
    body.emit(`if (!(${w.code})) return 0;`);
  }
  recheck.binders = rest;
  bindingLoops(rest, sc, benv, body, fire);
  return `v_${first.name}: number, `;
}

/** A rung: every binder loops. It has no parameter. */
function allLoops(
  t: Technique,
  benv: Env,
  body: Out,
  recheck: Recheck,
  fire: (sc: Scope) => void,
): string {
  recheck.binders = t.binders;
  bindingLoops(t.binders, new Map(), benv, body, fire);
  return "";
}

/** Write the line that reads which elements of its visited binder a run
 * visits, where the binder was met: a set whose groups are not kept hands
 * none, and its technique visits every element each run. */
function emitVisit(
  t: Technique,
  foot: NonNullable<ReturnType<typeof footprintOf>>,
  footName: string,
  visitAt: { slot: Slot | null; groups: Map<string, string> },
): void {
  if (visitAt.slot === null)
    throw new CompileError(`${t.id}: its visited binder was not met`);
  const groups = (foot.sets ?? []).map(
    (name) => visitAt.groups.get(`v_${name}`) ?? "undefined",
  );
  const args = groups.length === 0 ? footName : `${footName}, [${groups.join(", ")}]`;
  visitAt.slot.lines.push({
    indent: 0,
    text: `const _visit = fire === null ? (b.visit?.(${args}) ?? null) : null;`,
  });
}

/** Write the kept candidates' buffer, sized to the answer, at the first of
 * `slots`, and empty it there and at each other. */
function keepCands(slots: readonly Slot[], buffer: string, env: Env): void {
  const [keep, ...refills] = slots;
  keep.lines.push(
    {
      indent: 0,
      text: `if (${buffer}.length < ${answerCount(env)}) ${buffer} = new Int32Array(${answerCount(env)});`,
    },
    { indent: 0, text: `const cands = ${buffer};` },
    { indent: 0, text: "cands.fill(-1);" },
  );
  for (const s of refills) s.lines.push({ indent: 0, text: "cands.fill(-1);" });
}

/** Whether `e` concludes by `fn` (`place` or `strike`), in a definition it
 * calls included. */
export function concludes(e: Expr, fn: "place" | "strike", env: Env): boolean {
  if (e.k === "call") {
    if (e.fn === fn) return true;
    const def = env.defs.get(e.fn);
    if (def !== undefined && concludes(def.body, fn, env)) return true;
  }
  return children(e).some((x) => concludes(x, fn, env));
}

const places = (e: Expr, env: Env): boolean => concludes(e, "place", env);
