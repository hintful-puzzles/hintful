/**
 * The clues a sampled answer deals (`engine/fill/deal/`'s derive step):
 * `clueHolds_<kind>`, whether a clue holds of the whole board, and
 * `deriveClues`, every clue the board deals, with the kinds dealt one in a
 * group, dealt by no deal, or withheld at some values.
 */

import { need, needAt } from "../../engine/contract/need.ts";
import { bindingLoops, compileExpr } from "../compile-expr.ts";
import {
  boundTo,
  type ClueKind,
  CompileError,
  type Env,
  expect,
  Out,
  type Val,
} from "../compile-sorts.ts";
import { freeNames, kindsRead } from "../compile-terms.ts";
import {
  type ClueKind as Declared,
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
import { answerEnv, appendHanded, emitHanded, param } from "./emit.ts";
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
import { recordsBound, recordsDerived, recordsOf } from "./records.ts";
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
    // A board's lamps are wired round its answer (`deal/lamps.ts`).
    json.play?.lamps?.kind === kind ||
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
  const sorts = needAt(env.clues, kind, "the clue kind");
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

/** A kind a ruleset deals: the size its rule reads, and the values at which
 * it is dealt. */
type Rule = { readonly size: string; readonly values: readonly number[] };

/** What deriving every kind shares: the description, the partitions the deal
 * grows, and the code each kind adds to. */
interface Deriving {
  readonly json: DescriptionJson;
  readonly d: Description;
  readonly env: Env;
  readonly measured: (e: Expr) => Expr;
  /** The partition the deal grows round the answer or merges on it, or those
   * it divides apart from it. */
  readonly grown: readonly string[];
  /** The `clueHolds_<kind>` functions, and what goes beside them. */
  readonly holds: string[];
  /** The deriving loops, and the arrays their sets are built in. */
  readonly derive: Out;
  readonly deriveScratch: string[];
  /** Each kind's entry of the clues dealt, in order. */
  readonly dealt: string[];
  readonly oneIn: Readonly<Record<string, Expr>>;
  readonly beside: Readonly<Record<string, string>>;
  /** The kinds dealt one in each group, after the rest, and those beside
   * them after those. */
  readonly once: Out;
  readonly besides: Out;
  readonly outside: string | null;
  readonly tally: string | null;
  readonly never: readonly string[];
  readonly neverValues: ReadonlyMap<string, readonly number[]>;
  /** The kinds whose `clueHolds` reads the answer and the space alone, which
   * a loop sample's `toward` may name. */
  readonly readingAnswer: Set<string>;
}

/** One kind being derived: where it sits, and the rule that deals it. */
interface DerivedKind {
  readonly kind: string;
  readonly c: Declared;
  readonly sorts: ClueKind;
  /** Whether it sits at the dealt partition's parts, whose cells its meaning
   * reads off the partition. */
  readonly parts: boolean;
  /** The space's list of its elements; `null` at parts. */
  readonly universe: string | null;
  readonly rule: Rule | null;
}

/** What a kind's `clueHolds_<kind>` reads, which its deriving reads too. */
interface Holds {
  /** The value a clue one a value is read at its element for. */
  readonly per: string | null;
  readonly henv: Env;
  readonly readsSizes: { yes: boolean };
  /** Whether it is handed the clues dealt before it. */
  readonly before: boolean;
  readonly group: Expr | null;
  readonly by: string | null;
  readonly withheld: readonly number[];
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
  const x = derivingOf(json, d, env, measured);
  const ruled = ruledKinds(json);
  for (const [kind, c] of d.clueKinds)
    if (kind === gapKindOf(json)) gapKind(x, kind, c);
    else deriveKind(x, kind, c, ruled.get(kind) ?? null);
  return deriveCluesLines(x);
}

function derivingOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): Deriving {
  const growing = growOf(json)?.partition ?? mergeOf(json)?.partition;
  const grown =
    growing === undefined ? dividesOf(json).map((x) => x.partition) : [growing];
  // A size the grid is not measured in is the params' (a `settings` choice that gives a size).
  if (dealtPartitions(env).some((r) => !grown.includes(r)))
    throw new CompileError(
      `${json.game}: a sampled deal derives clues and deals a partition, and this board deals more`,
    );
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
  const partKinds = [...d.clueKinds.values()].some((c) => grown.includes(c.at));
  if (partKinds && Object.keys(oneIn).length > 0)
    throw new CompileError("deal oneIn: a kind dealt one a group, and kinds at parts");
  return {
    json,
    d,
    env,
    measured,
    grown,
    holds: [],
    derive: new Out(1),
    deriveScratch: [],
    dealt: [],
    oneIn,
    beside,
    once: new Out(1),
    besides: new Out(1),
    outside: outsideOf(json),
    tally: tallyKindOf(json),
    never,
    neverValues,
    readingAnswer: new Set(),
  };
}

/** The kind the params lay on the squares off the board, `null` where there is
 * no outline or the deal cuts it, its squares then read off the answer. */
function outsideOf({ space: { grid } }: DescriptionJson): string | null {
  const { outline } = grid ?? {};
  return outline === undefined || outline.shape === "dealt" ? null : outline.off;
}

/** Derives one kind, or deals it as none, or as the params hand it in. */
function deriveKind(x: Deriving, kind: string, c: Declared, rule: Rule | null): void {
  const { json, env, dealt } = x;
  const parts = x.grown.includes(c.at);
  if (
    rule !== null &&
    (kind === x.tally ||
      kind === x.outside ||
      x.never.includes(kind) ||
      x.oneIn[kind] !== undefined ||
      parts ||
      env.clues.get(kind)?.list === true)
  )
    throw new CompileError(
      `settings ${rule.size}: deals ${kind}, which is no clue of one value a sampled deal derives at a cell, a line, a slot, an edge or a corner`,
    );
  // The tally is the params', as a size is; and the squares off the board's
  // outline hold its off kind, which the deal hands in as it does the sizes.
  if (kind === x.tally || kind === x.outside) {
    dealt.push(`${kind}: sizes.${kind}`);
    return;
  }
  // A kind only an ID carries, one the sample deals and one the letters
  // spell as the board loads are derived as none.
  const none = emptyOf(json, kind, c, x.never.includes(kind));
  if (none !== null) {
    dealt.push(`${kind}: ${none}`);
    return;
  }
  // A clue at the board deals its records: one a binding where the deal
  // states them, else one a value of its other fields.
  if (c.at === "board") {
    const bound = recordsOf(json)[kind];
    dealt.push(
      bound === undefined
        ? recordsDerived(kind, c, env, x.measured, x.holds, x.derive)
        : recordsBound(kind, c, bound, x),
    );
    return;
  }
  const sorts = needAt(env.clues, kind, "the clue kind");
  const universe = parts ? null : UNIVERSE[c.at];
  if (sorts.list && !sorts.per && universe !== undefined && universe !== null) {
    for (const line of listDerived(kind, c.means, universe, env, x.measured))
      x.derive.emit(line);
    dealt.push(`${kind}: listClues(sp.${universe}, ${kind}_l, sp.${universe}.length)`);
    env.used.add("listClues");
    return;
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
  const k: DerivedKind = { kind, c, sorts, parts, universe, rule };
  const h = clueHolds(x, k);
  if (h.group !== null || h.by !== null) dealtInGroups(x, k, h);
  else derivedLoops(x, k, h);
}

/** The kind dealt in the squares a sampled loop leaves out
 * (`deal.sample.loop.gaps`), or `null`. */
function gapKindOf(json: DescriptionJson): string | null {
  const sample = sampleOf(json);
  return sample !== null && "loop" in sample ? (sample.loop.gaps?.clue ?? null) : null;
}

/** A kind the deal puts in a loop's gaps (`engine/fill/deal/gaps.ts`): derived
 * as none, with whether one of its clues holds beside the others, which its
 * meaning may read. */
function gapKind(x: Deriving, kind: string, c: Declared): void {
  clueHolds(x, {
    kind,
    c,
    sorts: needAt(x.env.clues, kind, "the clue kind"),
    parts: false,
    universe: "cells",
    rule: null,
  });
  x.holds.push(
    "",
    `/** Whether a ${kind} clue in one of the loop's gaps holds beside the others. */`,
    `export const gapHolds = clueHolds_${kind};`,
  );
  x.dealt.push(`${kind}: clueList([], [], sp.cells.length)`);
}

/** Refuse a kind whose meaning reads one dealt after it. */
function checkDealtBefore(x: Deriving, kind: string, c: Declared): void {
  const dealtKinds = new Set(x.dealt.map((s) => s.slice(0, s.indexOf(":"))));
  const late = [...kindsRead(c.means, x.d.defs)].filter((n) => !dealtKinds.has(n));
  if (late.length > 0)
    throw new CompileError(
      `clue ${kind}: its meaning reads ${late.join(", ")}, which a sampled answer deals after it`,
    );
}

/** Emits `clueHolds_<kind>`, whether a clue of the kind at `at` valued `v`
 * holds of the whole board. */
function clueHolds(x: Deriving, k: DerivedKind): Holds {
  const { kind, c, sorts, parts } = k;
  // A clue one a value is read at its element for the value `per`.
  const per = sorts.per ? "per" : null;
  const readsClues = { yes: false };
  // A size the params give is at hand before any clue is dealt (Salad's
  // symbols, which say which value is the empty square).
  const readsSizes = { yes: false };
  const scratch: string[] = [];
  const henv = { ...answerEnv(x.env, readsClues, scratch), readsSizes };
  const out = new Out(1);
  const means = compileExpr(
    x.measured(c.means),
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
  const group = x.oneIn[kind] ?? null;
  const by = x.beside[kind] ?? null;
  const ungrouped = group === null && by === null && kind !== gapKindOf(x.json);
  // A part's cells are read off the partition, which the clues hold; any
  // other kind it reads is dealt before it (Undead's sightlines read its
  // mirrors), and handed it as the clues dealt so far.
  const before = readsClues.yes && ungrouped && !parts;
  if (before) checkDealtBefore(x, kind, c);
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return ${means.code};`,
  ];
  const alone = ungrouped && !parts && !readsSizes.yes && !before;
  if (alone && per === null && c.at === "cell") x.readingAnswer.add(kind);
  x.holds.push(
    "",
    ungrouped
      ? `/** Whether a ${kind} clue at \`at\` valued \`v\` holds of the whole board \`g\`. */`
      : `/** Whether a ${kind} clue at \`at\` valued \`v\` holds of the whole board \`g\`, the clues \`cl\`. */`,
    `export function clueHolds_${kind}(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      ...(alone ? [] : [param("cl", "Dealt", body)]),
      param("at", "number", body),
      ...(per === null ? [] : [param(per, "number", body)]),
      param("v", "number", body),
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  );
  const withheld = withheldOf(x.json, x.neverValues, kind);
  return { per, henv, readsSizes, before, group, by, withheld };
}

/** A kind dealt one in each group, or beside one that is. */
function dealtInGroups(x: Deriving, k: DerivedKind, h: Holds): void {
  const { kind, c, sorts, rule } = k;
  if (h.per !== null)
    throw new CompileError(`deal oneIn: ${kind} is a clue one a value`);
  const dealt = {
    kind,
    c,
    sorts,
    withheld: h.withheld,
    readsDealt: h.henv.readsClues.yes || h.readsSizes.yes,
  };
  if (h.group !== null) {
    onceOf(dealt, h.group, h.henv, x.measured, x.holds, x.once);
    return;
  }
  // A kind a ruleset deals is dealt beside on its boards alone.
  if (rule !== null) x.env.sizes.read.add(rule.size);
  const value = valueLines(`besideValue_${kind}`, dealt, h.henv, x.measured);
  besideDealt(
    kind,
    need(h.by, "the kind a clue is dealt beside"),
    value,
    rule,
    x.holds,
    x.besides,
  );
}

/** How many places a kind's clue list has. */
function placesOf(
  { c, parts, universe }: DerivedKind,
  per: string | null,
  gated: boolean,
): string {
  if (parts) return `cl.${c.at}${gated ? "?" : ""}.parts.length${gated ? " ?? 0" : ""}`;
  const length = `sp.${universe}.length`;
  return per === null ? length : `perPlace(${length}, 0)`;
}

/** Each element in order, then each value in the values' order: a value
 * pushed at this element already is the one that holds first. */
function derivedLoops(x: Deriving, k: DerivedKind, h: Holds): void {
  const { json, env, derive } = x;
  const { kind, c, parts, universe, rule } = k;
  const { per, before } = h;
  const at = `${kind}_at`;
  const vs = `${kind}_v`;
  derive.emit(`const ${at}: number[] = [];`);
  derive.emit(`const ${vs}: number[] = [];`);
  // The clues dealt so far, and the sizes, a kind reading them is handed.
  const handed = before ? `cl_${kind}` : "cl";
  if (before)
    emitHanded(
      derive,
      handed,
      [...x.grown.map((r) => `${r}: grown[${JSON.stringify(r)}]`), ...x.dealt],
      env,
    );
  // A board a variation's partition is not dealt on has no clue at its
  // parts (Solo's cages and their totals, Killer's alone).
  const gated = parts && dealtBy(json, c.at) !== null;
  if (gated) derive.open(`if (cl.${c.at} !== undefined) {`);
  // A kind a ruleset deals is dealt on its boards alone (Salad's border
  // clues, Letters' alone): the size is read, so `Dealt` holds it.
  if (rule !== null) {
    env.sizes.read.add(rule.size);
    derive.open(
      `if (${rule.values.map((n) => `sizes.${rule.size} === ${n}`).join(" || ")}) {`,
    );
  }
  // A kind handed the clues dealt so far reads them in its loops too.
  const loops = before ? new Out(0) : derive;
  bindingLoops(
    derivedBinders(x, k, per),
    new Map(),
    // The loops read the sizes off the `cl` built before them, not
    // through the meaning's call.
    {
      ...h.henv,
      readsClues: { yes: false },
      readsSizes: { yes: false },
      scratch: x.deriveScratch,
    },
    loops,
    (sc) => {
      const el = boundTo(sc, "at").code;
      const d = per === null ? null : boundTo(sc, per).code;
      // A clue one a value sits at its element and value's place.
      const a = d === null ? el : `perPlace(${el}, ${d})`;
      const v = boundTo(sc, "v").code;
      // No clue of another kind sits off the board's outline.
      const within =
        x.outside !== null && universe === "cells"
          ? `sizes.${x.outside}.valueAt[${el}] < 0 && `
          : "";
      // A value only an ID writes, or a hide turns a clue to, is never
      // derived.
      const skip = h.withheld.map((n) => ` && ${v} !== ${n}`);
      loops.emit(
        `if (${within}${at}.at(-1) !== ${a}${skip.join("")} && clueHolds_${kind}(g, sp, ${parts || h.readsSizes.yes || before ? `${handed}, ` : ""}${el}, ${d === null ? "" : `${d}, `}${v})) { ${at}.push(${a}); ${vs}.push(${v}); }`,
      );
    },
  );
  if (before) appendHanded(derive, handed, loops);
  if (gated) derive.close();
  if (rule !== null) derive.close();
  if (per !== null) env.used.add("perPlace");
  const count = placesOf(k, per, gated);
  x.dealt.push(`${kind}: clueList(${at}, ${vs}, ${count})`);
}

/** The deriving loops' binders: each element, each value `per` where the
 * kind is one a value, and each value. */
function derivedBinders(x: Deriving, k: DerivedKind, per: string | null): Binder[] {
  const { c, parts, universe } = k;
  // A meaning `E = v` is solved for `v`: a value at a time would try 9^6
  // products on a cage of six.
  const solved = solvedFor(x.measured(c.means));
  const value = x.measured(need(c.value, "the range of a clue's value"));
  return [
    {
      name: "at",
      kind: "in",
      of: {
        k: "name",
        name: parts ? c.at : need(universe, "the elements a kind is at"),
      },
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
                ? x.measured(x.d.domain)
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
}

/** The module's `oneIn` and `besideKinds`, each where a kind is one. */
function groupedKinds(oneIn: Deriving["oneIn"], beside: Deriving["beside"]): string[] {
  const onceKinds = Object.keys(oneIn);
  return [
    ...(onceKinds.length === 0
      ? []
      : [
          "",
          "/** Each kind dealt one in a group: a clue's group and its value there. */",
          `export const oneIn = { ${onceKinds.map((k) => `${k}: { group: oneInGroup_${k}, value: oneInValue_${k} }`).join(", ")} };`,
        ]),
    ...(Object.keys(beside).length === 0
      ? []
      : [
          "",
          "/** Each kind dealt beside one dealt one in a group: that kind, and its value at a square. */",
          `export const besideKinds = { ${Object.entries(beside)
            .map(
              ([k, of]) =>
                `${k}: { of: ${JSON.stringify(of)}, value: besideValue_${k} }`,
            )
            .join(", ")} };`,
        ]),
  ];
}

/** The module's `oneIn` and `besideKinds`, the loop's sites, and
 * `deriveClues`. */
function deriveCluesLines(x: Deriving): string[] {
  const { env, grown, dealt, holds, oneIn, beside, tally, outside } = x;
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
    ...(tally === null ? [] : [tally]),
    ...(outside === null ? [] : [outside]),
  ];
  // The sizes the techniques and the rules read, as `Dealt` holds them.
  const sizes = [...env.sizes.read].sort();
  for (const n of sizes) dealt.push(`${n}: sizes.${n}`);
  const onceKinds = Object.keys(oneIn);
  const body = deriveBody(x, sizes);
  if (onceKinds.length > 0) env.used.add("clueList");
  holds.push(...groupedKinds(oneIn, beside));
  holds.push(...loopSitesOf(x.json, x.readingAnswer));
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

/** `deriveClues`'s body: the deriving loops, then the kinds dealt one in a
 * group and beside them, read as the only clue of their kind on the board. */
function deriveBody(x: Deriving, sizes: readonly string[]): string[] {
  const { grown, dealt, oneIn, beside } = x;
  const onceKinds = Object.keys(oneIn);
  // A clue reads the partitions off the deal's, a part's its cells and a
  // cell's the size of its area (Seismic's given), and the sizes off the
  // params (ABCD's letters, which a clue a value is one of).
  const derived = [...x.deriveScratch.map((s) => `  ${s}`), ...x.derive.text()];
  if (derived.some((l) => /\bcl\b/.test(l)))
    derived.unshift(
      `  const cl = { ${[
        ...grown.map((r) => `${r}: grown[${JSON.stringify(r)}]`),
        ...sizes.map((n) => `${n}: sizes.${n}`),
      ].join(", ")} } as unknown as Dealt;`,
    );
  if (onceKinds.length === 0) return [...derived, `  return { ${dealt.join(", ")} };`];
  return [
    ...derived,
    // Each kind dealt one in a group is read as the only clue of its kind on
    // the board, beside every other kind.
    `  const cl: Dealt = { ${[
      ...dealt,
      ...[...onceKinds, ...Object.keys(beside)].map(
        (k) => `${k}: clueList([], [], sp.cells.length)`,
      ),
    ].join(", ")} };`,
    ...x.once.text(),
    ...x.besides.text(),
    "  return cl;",
  ];
}
