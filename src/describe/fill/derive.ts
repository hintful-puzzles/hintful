/**
 * The clues a sampled answer deals (`engine/fill/deal/`'s derive step):
 * `clueHolds_<kind>`, whether a clue holds of the whole board, and
 * `deriveClues`, every clue the board deals, with the kinds dealt one in a
 * group, dealt by no deal, or withheld at some values.
 */

import { bindingLoops, compileExpr } from "../compile-expr.ts";
import {
  type ClueKind,
  CompileError,
  type Env,
  expect,
  Out,
  type Val,
} from "../compile-sorts.ts";
import { freeNames, kindsRead } from "../compile-terms.ts";
import {
  type Description,
  type DescriptionJson,
  dividesOf,
  growOf,
  mergeOf,
  sampleOf,
  spelledKindsOf,
  tallyKindOf,
} from "../description.ts";
import type { Binder, Expr } from "../expr.ts";
import { parse } from "../expr.ts";
import { exchangedOf, latinOf } from "./clue-steps.ts";
import { answerEnv, param } from "./emit.ts";
import { UNIVERSE } from "./locations.ts";
import {
  besideDealt,
  besideOf,
  onceOf,
  oneInOf,
  valueLines,
  withheldOf,
} from "./one-in.ts";
import { dealtBy, dealtPartitions } from "./partitions.ts";
import { recordsBound, recordsOf } from "./records.ts";
import { ruledKinds } from "./settings.ts";

/** What `deriveClues` deals of a kind it does not derive, because only an ID
 * carries it (`never`), the sample deals it or the letters spell it; `null`
 * of any other. */
function emptyOf(
  json: DescriptionJson,
  kind: string,
  c: { at: string; fields: ReadonlyMap<string, unknown> },
  never: boolean,
): string | null {
  const sample = sampleOf(json);
  const words = sample !== null && "words" in sample ? sample.words : null;
  const spanned = sample !== null && "spans" in sample ? sample.spans.number : null;
  // A trail lays its arrows and the numbers along it.
  const trailed =
    sample !== null && "trail" in sample ? Object.values(json.play?.follow ?? {}) : [];
  // Turned pieces lay their pieces and walls.
  const turns =
    sample !== null && "turned" in sample
      ? [json.play?.turns?.piece, json.play?.turns?.wall]
      : [];
  const laid =
    turns.includes(kind) ||
    kind === words?.letters ||
    kind === words?.lengths ||
    kind === spanned ||
    trailed.includes(kind);
  // The player's rows score a probed kind at the board.
  const rowed = json.clues?.[kind]?.probed?.row !== undefined;
  if (!never && !laid && !rowed && !(kind in spelledKindsOf(json))) return null;
  if (c.at === "board")
    return `{ n: 0, ${[...c.fields.keys()].map((f) => `${f}: []`).join(", ")} }`;
  return `clueList([], [], sp.${UNIVERSE[c.at] ?? "cells"}.length)`;
}

/** What `deal.never` says no deal deals, which only an ID carries: whole
 * kinds (Pattern's given squares, which only upstream's pictures hold), and
 * values of a kind at cells or centers (Boats' segment of a shape not given,
 * Galaxies' black dot). It is a
 * kind, a list of them, or by kind its values, or `all`. */
function neverOf(
  json: DescriptionJson,
  d: Description,
): { kinds: string[]; values: ReadonlyMap<string, readonly number[]> } {
  const never = json.deal?.never;
  const byKind: Readonly<Record<string, "all" | number[]>> =
    never === undefined
      ? {}
      : typeof never === "string"
        ? { [never]: "all" }
        : Array.isArray(never)
          ? Object.fromEntries(never.map((k) => [k, "all"]))
          : never;
  const kinds: string[] = [];
  const values = new Map<string, number[]>();
  for (const [k, v] of Object.entries(byKind)) {
    if (!d.clueKinds.has(k)) throw new CompileError(`deal never: ${k} is no clue kind`);
    if (v === "all") kinds.push(k);
    else if (!["cell", "center"].includes(d.clueKinds.get(k)?.at ?? ""))
      throw new CompileError(
        `deal never: ${k}'s values, and it is no clue kind at a cell or a center`,
      );
    else values.set(k, v);
  }
  return { kinds, values };
}

/** The kinds a sample of paths lays itself: their numbers, and the walls. */
function pathKinds(json: DescriptionJson): string[] {
  const sample = sampleOf(json);
  if (sample === null || !("paths" in sample)) return [];
  const { number, single } = sample.paths;
  return single?.walls === undefined ? [number] : [number, single.walls.kind];
}

/** `E` where a meaning is `E = v` or `v = E`, alone or a term of a
 * conjunction, and `E` does not read `v`: the one value the clue can hold,
 * which a derive takes without trying each. `null` where it is not. */
export function solvedFor(means: Expr): Expr | null {
  if (means.k !== "bin") return null;
  if (means.op === "and") return solvedFor(means.a) ?? solvedFor(means.b);
  if (means.op !== "=") return null;
  const isV = (e: Expr): boolean => e.k === "name" && e.name === "v";
  const freeOfV = (e: Expr): boolean => {
    const names = new Set<string>();
    freeNames(e, names, new Set());
    return !names.has("v");
  };
  if (isV(means.b) && freeOfV(means.a)) return means.a;
  if (isV(means.a) && freeOfV(means.b)) return means.b;
  return null;
}

/**
 * `<kind>_l`, the list a list kind deals at each element of `universe`, its
 * meaning `T = v` (either way round) with `T` read off the answer: the list
 * is `T`, so every element holds one, an empty one included. A meaning of
 * any other shape is refused.
 */
function listDerived(
  kind: string,
  means: Expr,
  universe: string,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const isV = (e: Expr) => e.k === "name" && e.name === "v";
  const term =
    means.k !== "bin" || means.op !== "="
      ? null
      : isV(means.b)
        ? means.a
        : isV(means.a)
          ? means.b
          : null;
  if (term === null)
    throw new CompileError(
      `clue ${kind}: a sampled deal derives a list whose meaning is a list of the answer = v`,
    );
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const sorts = env.clues.get(kind) as ClueKind;
  const t = compileExpr(
    measured(term),
    new Map<string, Val>([["at", { code: "at", sort: sorts.at }]]),
    answerEnv(env, readsClues, scratch),
    out,
  );
  if (t.sort.k !== "list" || readsClues.yes)
    throw new CompileError(
      `clue ${kind}: a sampled deal derives a list whose meaning is a list of the answer = v`,
    );
  return [
    `const ${kind}_l = sp.${universe}.map((at) => {`,
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return Array.from(${t.code});`,
    "});",
  ];
}

/** `e` with each `f(k)` of a field `f` in `fields` read as the name `rename(f)`. */
export function fieldsAsNames(
  e: Expr,
  fields: ReadonlySet<string>,
  rename: (f: string) => string,
): Expr {
  const go = (x: Expr): Expr => fieldsAsNames(x, fields, rename);
  const goB = (b: Binder): Binder => ({
    ...b,
    of: go(b.of),
    where: b.where === null ? null : go(b.where),
  });
  switch (e.k) {
    case "num":
    case "name":
      return e;
    case "call": {
      const [a] = e.args;
      if (fields.has(e.fn) && e.args.length === 1 && a.k === "name" && a.name === "k")
        return { k: "name", name: rename(e.fn) };
      return { ...e, args: e.args.map(go) };
    }
    case "set":
      return { ...e, elems: e.elems.map(go) };
    case "size":
    case "not":
    case "neg":
      return { ...e, of: go(e.of) };
    case "bin":
      return { ...e, a: go(e.a), b: go(e.b) };
    case "quant":
      return { ...e, binders: e.binders.map(goB), body: go(e.body) };
    case "agg":
      return {
        ...e,
        binders: e.binders.map(goB),
        where: e.where === null ? null : go(e.where),
        term: e.term === null ? null : go(e.term),
      };
    case "with":
      return { ...e, cell: go(e.cell), value: go(e.value), body: go(e.body) };
  }
}

/**
 * The records a clue at the board deals (Undead's totals): one for each
 * value of every field but the last, in their values' order, the last read
 * off the answer by the meaning `E = f(k)` (either way round), `f` the last
 * field and `E` reading the others' `g(k)` alone of the record.
 * `record_<kind>(g, sp, …)` is `E`; the lines build `<kind>_<field>` for each
 * field, and the result is the `Dealt` entry. A meaning of any other shape is
 * refused.
 */
function recordsDerived(
  kind: string,
  c: Description["clueKinds"] extends ReadonlyMap<string, infer K> ? K : never,
  env: Env,
  measured: (e: Expr) => Expr,
  holds: string[],
  derive: Out,
): string {
  const fields = [...c.fields];
  const refuse = (why: string): never => {
    throw new CompileError(
      `clue ${kind}: a sampled deal derives a clue at the board ${why}`,
    );
  };
  if (fields.length < 2) refuse("of two fields or more");
  if (fields.some(([, f]) => f.list || f.at !== null))
    refuse("whose fields are numbers");
  const keys = fields.slice(0, -1).map(([n]) => n);
  const last = (fields.at(-1) as (typeof fields)[number])[0];
  const isLast = (e: Expr): boolean =>
    e.k === "call" &&
    e.fn === last &&
    e.args.length === 1 &&
    e.args[0].k === "name" &&
    e.args[0].name === "k";
  const m = c.means;
  const term =
    m.k !== "bin" || m.op !== "=" ? null : isLast(m.b) ? m.a : isLast(m.a) ? m.b : null;
  if (term === null) refuse(`whose meaning is E = ${last}(k)`);
  const named = (f: string): string => `_r_${f}`;
  const read = fieldsAsNames(term as Expr, new Set(keys), named);
  const free = new Set<string>();
  freeNames(read, free, new Set());
  if (free.has("k")) refuse(`whose meaning reads ${last}(k) of the other fields alone`);
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(read),
    new Map<string, Val>(
      keys.map((f) => [named(f), { code: named(f), sort: { k: "num" } }]),
    ),
    answerEnv(env, readsClues, scratch),
    out,
  );
  if (readsClues.yes) refuse("whose meaning reads no clue");
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return Number(${v.code});`,
  ];
  holds.push(
    "",
    `/** The ${last} of the ${kind} record of ${keys.join(", ")} the whole board \`g\` deals. */`,
    `export function record_${kind}(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      ...keys.map((f) => param(named(f), "number", body)),
    ].join(", ")}): number {`,
    ...body,
    "}",
  );
  for (const [f] of fields) derive.emit(`const ${kind}_${f}: number[] = [];`);
  bindingLoops(
    fields.slice(0, -1).map(([f, x]) => ({
      name: named(f),
      kind: "in" as const,
      of: measured(x.value),
      where: null,
    })),
    new Map(),
    { ...answerEnv(env, { yes: false }, []), readsClues: { yes: false } },
    derive,
    (sc) => {
      const at = keys.map((f) => (sc.get(named(f)) as Val).code);
      for (const [i, f] of keys.entries()) derive.emit(`${kind}_${f}.push(${at[i]});`);
      derive.emit(`${kind}_${last}.push(record_${kind}(g, sp, ${at.join(", ")}));`);
    },
  );
  return `${kind}: { n: ${kind}_${last}.length, ${fields.map(([f]) => `${f}: ${kind}_${f}`).join(", ")} }`;
}

/** `loopSites(g, sp, at)`, how many of the sites a loop sample is grown
 * toward (`deal.sample.loop.toward`) the answer `g` holds at cell `at`. */
function loopSitesOf(
  json: DescriptionJson,
  readingAnswer: ReadonlySet<string>,
): string[] {
  const sample = sampleOf(json);
  if (sample === null || !("loop" in sample)) return [];
  const toward = Object.entries(sample.loop.toward ?? {});
  if (toward.length === 0) return [];
  for (const [kind] of toward)
    if (!readingAnswer.has(kind))
      throw new CompileError(
        `deal sample loop: ${kind}'s meaning reads more than the answer`,
      );
  return [
    "",
    "/** How many of the sites the loop is grown toward are at cell `at`. */",
    "export function loopSites(g: ArrayLike<number>, sp: GridSpace, at: number): number {",
    `  return ${toward
      .flatMap(([k, v]) =>
        [v].flat().map((one) => `Number(clueHolds_${k}(g, sp, at, ${one}))`),
      )
      .join(" + ")};`,
    "}",
  ];
}

/**
 * For a description whose deal samples an answer: `clueHolds_<kind>(g, sp,
 * at, v)`, whether a clue of each kind at `at` valued `v` holds of the whole
 * board `g`, and `deriveClues(g, sp)`, the clues `g` deals, each kind at
 * each element where one of its values holds, the first in its values'
 * order. Nothing for any other description. A clue the board's answer alone
 * cannot decide (one whose meaning reads other clues, a clue at the board,
 * a list, one a value) cannot be derived, and is refused.
 */
export function derivedClues(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (sampleOf(json) === null) {
    // Only a derive deals a kind on some boards alone.
    for (const [kind, { size }] of ruledKinds(json))
      throw new CompileError(
        `settings ${size}: deals ${kind}, and the deal samples no answer`,
      );
    return [];
  }
  // The partition the deal grows round the answer or merges on it, or those
  // it divides apart from it.
  const growing = growOf(json)?.partition ?? mergeOf(json)?.partition;
  const grown =
    growing === undefined ? dividesOf(json).map((x) => x.partition) : [growing];
  // A size the grid is not measured in is the params' (a `settings` choice that gives a size).
  if (dealtPartitions(env).some((r) => !grown.includes(r)))
    throw new CompileError(
      `${json.game}: a sampled deal derives clues and deals a partition, and this board deals more`,
    );
  const holds: string[] = [];
  const derive = new Out(1);
  /** The arrays the deriving loops' sets are built in. */
  const deriveScratch: string[] = [];
  const dealt: string[] = [];
  const oneIn = oneInOf(json);
  for (const k of Object.keys(oneIn))
    if (d.clueKinds.get(k)?.at !== "cell")
      throw new CompileError(`deal oneIn: ${k} is no clue kind at a cell`);
  const beside = besideOf(json);
  for (const [k, of] of Object.entries(beside))
    if (
      d.clueKinds.get(k)?.at !== "cell" ||
      oneIn[of] === undefined ||
      oneIn[k] !== undefined
    )
      throw new CompileError(
        `deal beside: ${k} beside ${of}, not a clue kind at a cell beside one dealt one in a group`,
      );
  /** The kinds dealt one in each group, after the rest, and those beside
   * them after those. */
  const once = new Out(1);
  const besides = new Out(1);
  const outside = json.space.grid?.outline?.off;
  const latinKind = latinOf(json, d)?.kind;
  const { kinds: neverKinds, values: neverValues } = neverOf(json, d);
  const onceEach = exchangedOf(json, d, "onceEach");
  const everySet = exchangedOf(json, d, "everySet");
  const never = [
    ...neverKinds,
    ...(latinKind === undefined ? [] : [latinKind]),
    ...(onceEach === null ? [] : [onceEach]),
    ...(everySet === null ? [] : [everySet]),
    ...pathKinds(json),
  ];
  const tally = tallyKindOf(json) ?? undefined;
  /** The kinds whose `clueHolds` reads the answer and the space alone, which
   * a loop sample's `toward` may name. */
  const readingAnswer = new Set<string>();
  /** Whether a kind sits at the dealt partition's parts, whose cells its
   * meaning reads off the partition. */
  const atParts = (c: { at: string }): boolean => grown.includes(c.at);
  const partKinds = [...d.clueKinds.values()].some(atParts);
  if (partKinds && Object.keys(oneIn).length > 0)
    throw new CompileError("deal oneIn: a kind dealt one a group, and kinds at parts");
  const ruled = ruledKinds(json);
  for (const [kind, c] of d.clueKinds) {
    const rule = ruled.get(kind);
    if (
      rule !== undefined &&
      (kind === tally ||
        kind === outside ||
        never.includes(kind) ||
        oneIn[kind] !== undefined ||
        atParts(c) ||
        env.clues.get(kind)?.list === true)
    )
      throw new CompileError(
        `settings ${rule.size}: deals ${kind}, which is no clue of one value a sampled deal derives at a cell, a line, a slot, an edge or a corner`,
      );
    // The tally is the params', as a size is.
    if (kind === tally) {
      dealt.push(`${kind}: sizes.${kind}`);
      continue;
    }
    // The squares off the board's outline hold its off kind, which the deal
    // hands in as it does the sizes.
    if (kind === outside) {
      dealt.push(`${kind}: sizes.${kind}`);
      continue;
    }
    // A kind only an ID carries, one the sample deals and one the letters
    // spell as the board loads are derived as none.
    const none = emptyOf(json, kind, c, never.includes(kind));
    if (none !== null) {
      dealt.push(`${kind}: ${none}`);
      continue;
    }
    // A clue at the board deals its records: one a binding where the deal
    // states them, else one a value of its other fields.
    if (c.at === "board") {
      const bound = recordsOf(json)[kind];
      dealt.push(
        bound === undefined
          ? recordsDerived(kind, c, env, measured, holds, derive)
          : recordsBound(kind, c, bound, dealt, env, measured, derive),
      );
      continue;
    }
    const sorts = env.clues.get(kind) as ClueKind;
    const parts = atParts(c);
    const universe = parts ? null : UNIVERSE[c.at];
    if (sorts.list && !sorts.per && universe !== undefined && universe !== null) {
      for (const line of listDerived(kind, c.means, universe, env, measured))
        derive.emit(line);
      dealt.push(
        `${kind}: listClues(sp.${universe}, ${kind}_l, sp.${universe}.length)`,
      );
      env.used.add("listClues");
      continue;
    }
    if (
      c.value === null ||
      sorts.list ||
      universe === undefined ||
      (sorts.per && universe === null)
    )
      throw new CompileError(
        `clue ${kind}: a sampled deal derives a clue of one value at a cell, a line, a slot, an edge, a corner, a center or a part, or one a value at any but a part`,
      );
    // A clue one a value is read at its element for the value `per`.
    const per = sorts.per ? "per" : null;
    const readsClues = { yes: false };
    // A size the params give is at hand before any clue is dealt (Salad's
    // symbols, which say which value is the empty square).
    const readsSizes = { yes: false };
    const scratch: string[] = [];
    const henv = { ...answerEnv(env, readsClues, scratch), readsSizes };
    const out = new Out(1);
    const means = compileExpr(
      measured(c.means),
      new Map<string, Val>([
        ["at", { code: "at", sort: sorts.at }],
        ["v", { code: "v", sort: sorts.v }],
        ...(per === null
          ? []
          : [[per, { code: per, sort: { k: "num" } }] as [string, Val]]),
      ]),
      henv,
      out,
    );
    expect(means, "bool", `clue ${kind}`);
    const group = oneIn[kind];
    const by = beside[kind];
    // A part's cells are read off the partition, which the clues hold; any
    // other kind it reads is dealt before it (Undead's sightlines read its
    // mirrors), and handed it as the clues dealt so far.
    const before = readsClues.yes && group === undefined && by === undefined && !parts;
    if (before) {
      const dealtKinds = new Set(dealt.map((s) => s.slice(0, s.indexOf(":"))));
      const late = [...kindsRead(c.means, d.defs)].filter((k) => !dealtKinds.has(k));
      if (late.length > 0)
        throw new CompileError(
          `clue ${kind}: its meaning reads ${late.join(", ")}, which a sampled answer deals after it`,
        );
    }
    const body = [
      ...scratch.map((s) => `  ${s}`),
      ...out.text(),
      `  return ${means.code};`,
    ];
    if (
      group === undefined &&
      by === undefined &&
      !parts &&
      !readsSizes.yes &&
      !before &&
      per === null &&
      c.at === "cell"
    )
      readingAnswer.add(kind);
    holds.push(
      "",
      group === undefined && by === undefined
        ? `/** Whether a ${kind} clue at \`at\` valued \`v\` holds of the whole board \`g\`. */`
        : `/** Whether a ${kind} clue at \`at\` valued \`v\` holds of the whole board \`g\`, the clues \`cl\`. */`,
      `export function clueHolds_${kind}(${[
        "g: ArrayLike<number>",
        param("sp", "GridSpace", body),
        ...(group === undefined &&
        by === undefined &&
        !parts &&
        !readsSizes.yes &&
        !before
          ? []
          : [param("cl", "Dealt", body)]),
        param("at", "number", body),
        ...(per === null ? [] : [param(per, "number", body)]),
        param("v", "number", body),
      ].join(", ")}): boolean {`,
      ...body,
      "}",
    );
    const withheld = withheldOf(json, neverValues, kind);
    if (group !== undefined || by !== undefined) {
      if (per !== null)
        throw new CompileError(`deal oneIn: ${kind} is a clue one a value`);
      if (group !== undefined)
        onceOf(kind, c, group, sorts, henv, measured, withheld, holds, once);
      else {
        // A kind a ruleset deals is dealt beside on its boards alone.
        if (rule !== undefined) env.sizes.read.add(rule.size);
        const value = valueLines(
          `besideValue_${kind}`,
          kind,
          c,
          sorts,
          henv,
          measured,
          withheld,
        );
        besideDealt(kind, by as string, value, rule ?? null, holds, besides);
      }
      continue;
    }
    // Each element in order, then each value in the values' order: a value
    // pushed at this element already is the one that holds first.
    const at = `${kind}_at`;
    const vs = `${kind}_v`;
    derive.emit(`const ${at}: number[] = [];`);
    derive.emit(`const ${vs}: number[] = [];`);
    // The clues dealt so far, and the sizes, a kind reading them is handed.
    const handed = before ? `cl_${kind}` : "cl";
    if (before)
      derive.emit(
        `const ${handed} = { ${[...grown.map((r) => `${r}: grown[${JSON.stringify(r)}]`), ...dealt, ...[...env.sizes.read].map((n) => `${n}: sizes.${n}`)].join(", ")} } as unknown as Dealt;`,
      );
    // A board a variation's partition is not dealt on has no clue at its
    // parts (Solo's cages and their totals, Killer's alone).
    const gated = parts && dealtBy(json, c.at) !== null;
    if (gated) derive.open(`if (cl.${c.at} !== undefined) {`);
    // A kind a ruleset deals is dealt on its boards alone (Salad's border
    // clues, Letters' alone): the size is read, so `Dealt` holds it.
    if (rule !== undefined) {
      env.sizes.read.add(rule.size);
      derive.open(
        `if (${rule.values.map((n) => `sizes.${rule.size} === ${n}`).join(" || ")}) {`,
      );
    }
    // A meaning `E = v` is solved for `v`: a value at a time would try 9^6
    // products on a cage of six.
    const solved = solvedFor(measured(c.means));
    const value = measured(c.value);
    const binders: Binder[] = [
      {
        name: "at",
        kind: "in",
        of: { k: "name", name: parts ? c.at : (universe as string) },
        where: null,
      },
      ...(per === null
        ? []
        : [
            {
              name: per,
              kind: "in",
              // A kind one a value of some values is derived at those alone.
              of:
                c.perOf === null
                  ? measured(d.domain)
                  : parse(`{${c.perOf.join(", ")}}`),
              where: null,
            } as Binder,
          ]),
      solved === null
        ? { name: "v", kind: "in", of: value, where: null }
        : {
            name: "v",
            kind: "let",
            of: solved,
            where: { k: "bin", op: "in", a: { k: "name", name: "v" }, b: value },
          },
    ];
    // A kind handed the clues dealt so far reads them in its loops too.
    const loops = before ? new Out(0) : derive;
    bindingLoops(
      binders,
      new Map(),
      // The loops read the sizes off the `cl` built before them, not
      // through the meaning's call.
      {
        ...henv,
        readsClues: { yes: false },
        readsSizes: { yes: false },
        scratch: deriveScratch,
      },
      loops,
      (sc) => {
        const el = (sc.get("at") as Val).code;
        const d = per === null ? null : (sc.get(per) as Val).code;
        // A clue one a value sits at its element and value's place.
        const a = d === null ? el : `perPlace(${el}, ${d})`;
        const v = (sc.get("v") as Val).code;
        // No clue of another kind sits off the board's outline.
        const within =
          outside !== undefined && universe === "cells"
            ? `sizes.${outside}.valueAt[${el}] < 0 && `
            : "";
        // A value only an ID writes, or a hide turns a clue to, is never
        // derived.
        const skip = withheld.map((n) => ` && ${v} !== ${n}`);
        loops.emit(
          `if (${within}${at}.at(-1) !== ${a}${skip.join("")} && clueHolds_${kind}(g, sp, ${parts || readsSizes.yes || before ? `${handed}, ` : ""}${el}, ${d === null ? "" : `${d}, `}${v})) { ${at}.push(${a}); ${vs}.push(${v}); }`,
        );
      },
    );
    if (loops !== derive) {
      for (const e of loops.entries)
        for (const line of "text" in e ? [e] : e.lines)
          line.text = line.text.replace(/\bcl\b/g, handed);
      derive.append(loops);
    }
    if (gated) derive.close();
    if (rule !== undefined) derive.close();
    if (per !== null) env.used.add("perPlace");
    dealt.push(
      `${kind}: clueList(${at}, ${vs}, ${parts ? `cl.${c.at}${gated ? "?" : ""}.parts.length${gated ? " ?? 0" : ""}` : per === null ? `sp.${universe}.length` : `perPlace(sp.${universe}.length, 0)`})`,
    );
  }
  if (dealt.length > 0) env.used.add("clueList");
  // A board of parts' partition is divided as its squares (`parts.ts`).
  dealt.unshift(
    ...grown.map(
      (r) =>
        `${r}: grown[${JSON.stringify(r)}]${r === env.squares ? " as Squares" : ""}`,
    ),
  );
  // The off kind is handed in as the tally is.
  const handedIn = [
    ...(tally === undefined ? [] : [tally]),
    ...(outside === undefined ? [] : [outside]),
  ];
  // The sizes the techniques and the rules read, as `Dealt` holds them.
  const sizes = [...env.sizes.read].sort();
  for (const n of sizes) dealt.push(`${n}: sizes.${n}`);
  const onceKinds = Object.keys(oneIn);
  // A clue reads the partitions off the deal's, a part's its cells and a
  // cell's the size of its area (Seismic's given), and the sizes off the
  // params (ABCD's letters, which a clue a value is one of).
  const derived = [...deriveScratch.map((x) => `  ${x}`), ...derive.text()];
  if (derived.some((l) => /\bcl\b/.test(l)))
    derived.unshift(
      `  const cl = { ${[
        ...grown.map((r) => `${r}: grown[${JSON.stringify(r)}]`),
        ...sizes.map((n) => `${n}: sizes.${n}`),
      ].join(", ")} } as unknown as Dealt;`,
    );
  const body =
    onceKinds.length === 0
      ? [...derived, `  return { ${dealt.join(", ")} };`]
      : [
          ...derived,
          // Each kind dealt one in a group is read as the only clue of its
          // kind on the board, beside every other kind.
          `  const cl: Dealt = { ${[
            ...dealt,
            ...[...onceKinds, ...Object.keys(beside)].map(
              (k) => `${k}: clueList([], [], sp.cells.length)`,
            ),
          ].join(", ")} };`,
          ...once.text(),
          ...besides.text(),
          "  return cl;",
        ];
  if (onceKinds.length > 0) {
    env.used.add("clueList");
    holds.push(
      "",
      "/** Each kind dealt one in a group: a clue's group and its value there. */",
      `export const oneIn = { ${onceKinds.map((k) => `${k}: { group: oneInGroup_${k}, value: oneInValue_${k} }`).join(", ")} };`,
    );
  }
  if (Object.keys(beside).length > 0)
    holds.push(
      "",
      "/** Each kind dealt beside one dealt one in a group: that kind, and its value at a square. */",
      `export const besideKinds = { ${Object.entries(beside)
        .map(
          ([k, of]) => `${k}: { of: ${JSON.stringify(of)}, value: besideValue_${k} }`,
        )
        .join(", ")} };`,
    );
  holds.push(...loopSitesOf(json, readingAnswer));
  return [
    ...holds,
    "",
    "/** The clues the whole board `g` deals: each kind at each element where",
    " * one of its values holds, the first in its values' order; the",
    " * partition the deal grew round it; and the sizes the params give. */",
    `export function deriveClues(${[
      param("g", "ArrayLike<number>", body),
      param("sp", "GridSpace", body),
      // A board with no partition imports no `Partition`, and is grown none.
      grown.length === 0
        ? "_grown: object = {}"
        : param("grown", "Readonly<Record<string, Partition>>", body),
      sizes.length === 0 && handedIn.length === 0
        ? "_sizes: object = {}"
        : `sizes: ${[
            ...(sizes.length === 0
              ? []
              : [
                  `Readonly<Record<${sizes.map((n) => JSON.stringify(n)).join(" | ")}, number>>`,
                ]),
            ...handedIn.map((k) => `{ readonly ${k}: Dealt["${k}"] }`),
          ].join(" & ")}`,
      ...(onceKinds.length === 0 ? [] : ["pick: (n: number) => number = () => 0"]),
    ].join(", ")}): Dealt {`,
    ...body,
    "}",
  ];
}
