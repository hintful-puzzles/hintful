/**
 * The hide of a fill game's deal (`engine/fill/deal/hide.ts`), `deal.hide`:
 * the kinds it hides, in its order, and by kind whether it is tried first,
 * the tier it is first hidden at, the boards it is hidden whole on, the
 * formula ranking its clues and the flag it is hidden under; and the
 * symmetry of the clues it leaves.
 */

import { SYMMETRIES, type Symmetry } from "../../engine/board/symmetry.ts";
import { needAt } from "../../engine/contract/need.ts";
import type { Under } from "../../engine/game-id/settings/under.ts";
import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  isSetOf,
  Out,
  type Sort,
  type Val,
} from "../compile-sorts.ts";
import { kindsRead } from "../compile-terms.ts";
import type {
  ClueKind as DescribedKind,
  Description,
  DescriptionJson,
  SizeBoundsJson,
} from "../description.ts";
import { type Expr, isTree, parse } from "../expr.ts";
import { tierIndex } from "../settings/tiers.ts";
import { answerEnv, param } from "./emit.ts";
import { dealFlag, type SettingOut } from "./settings.ts";
import { underOf } from "./under.ts";
import { lowBound, valuesOf } from "./values.ts";

/** A kind the deal hides as `FillDeal.hide` holds it: `by`, `together` and
 * `keep` are compiled into `hideRank`, `hideTogether` and `hideKeep`, and
 * the rest are the deal's. */
export interface HiddenKindOut {
  kind: string;
  first?: true;
  from?: number;
  whole?: {
    below: number;
    bounds: SizeBoundsJson;
    with?: string;
    ruleset?: { setting: string; choice: number };
  };
  when?: string;
  under?: Under;
  to?: number;
  after?: string;
  last?: true;
}

/** What a kind's entry in `deal.hide` may say. */
type HideJson = NonNullable<NonNullable<DescriptionJson["deal"]>["hide"]>;
type HideProps = NonNullable<Exclude<HideJson, string | string[]>[string]>;

/** The settings that are flags only the deal reads. */
const dealFlags = (json: DescriptionJson): string[] =>
  Object.entries(json.settings ?? {}).flatMap(([id, s]) =>
    s.kind === "flag" && s.gives === undefined ? [id] : [],
  );

/** `deal.hide`'s entries, in its order, each with its properties: one kind,
 * a list of them, or by kind its properties (`null` for none). */
function hideEntries(json: DescriptionJson): [string, HideProps][] {
  const h = json.deal?.hide;
  if (h === undefined) return [];
  if (typeof h === "string") return [[h, {}]];
  if (Array.isArray(h)) return h.map((k) => [k, {}]);
  return Object.entries(h).map(([k, v]) => [k, v ?? {}]);
}

/** `deal.hide` as the deal reads it; `null` where it hides nothing. */
export function hideOf(
  json: DescriptionJson,
  d: Description,
  settings: readonly SettingOut[],
): HiddenKindOut[] | null {
  const entries = hideEntries(json);
  if (entries.length === 0) return null;
  const tiers = json.tiers ?? [];
  const out = entries.map(([kind, props]): HiddenKindOut => {
    const c = d.clueKinds.get(kind);
    if (c === undefined) throw new CompileError(`deal hide: no clue kind ${kind}`);
    if (c.complete)
      throw new CompileError(`deal hide: ${kind} is complete, so none of it is hidden`);
    refuseHide(json, d, entries, kind, c, props);
    const { first, from, whole, when, after, last, to, added } = props;
    return {
      kind,
      ...(first === true ? { first: true as const } : {}),
      ...(from === undefined ? {} : { from: fromOf(kind, from, tiers) }),
      ...(whole === undefined
        ? {}
        : { whole: wholeOf(json, settings, kind, whole, tiers) }),
      ...(when === undefined ? {} : whenOf(json, settings, kind, when)),
      ...(to === undefined ? {} : { to }),
      ...(after === undefined ? {} : { after }),
      ...(last === true ? { last: true as const } : {}),
      ...(added === true ? { added: true as const } : {}),
    };
  });
  const firsts = out.filter((h) => h.first === true).length;
  if (firsts === out.length && firsts > 0)
    throw new CompileError("deal hide: every kind first, and none after them");
  const read = readByTechniques(d);
  for (const { kind } of out)
    if (!read.has(kind) && !isGiven(d.clueKinds.get(kind)?.means ?? null))
      throw new CompileError(
        `deal hide: no technique reads ${kind}, so the hide keeps none of it`,
      );
  return out;
}

/** Refuse kind `kind`'s hide where its properties cannot hold together. */
function refuseHide(
  json: DescriptionJson,
  d: Description,
  entries: readonly [string, HideProps][],
  kind: string,
  c: DescribedKind,
  props: HideProps,
): void {
  const {
    first,
    from,
    whole,
    when,
    after,
    last,
    to,
    added,
    keep: _keep,
    ...rest
  } = props;
  if (added === true) {
    if (c.at !== "cell" || entries.length > 1)
      throw new CompileError(`deal hide: ${kind} added, the one kind, at cells`);
    if (
      [first, from, whole, when, after, last, to, ...Object.values(rest)].some(Boolean)
    )
      throw new CompileError(`deal hide: ${kind} added, which says only its keep`);
    if (json.tiers?.includes("Unreasonable") === true)
      throw new CompileError(`deal hide: ${kind} added, and a search tier`);
  }
  if (to !== undefined) refuseTo(d, kind, c, props, to);
  // A record at the board has fields, not one value to keep a clue of.
  if (last === true && c.fields.size > 0)
    throw new CompileError(`deal hide: ${kind} last, a clue at the board's fields`);
  if (after !== undefined) refuseAfter(d, entries, kind, c, after);
}

/** Refuse a hide down `to` a value that is not the least of a clue at a cell,
 * or one hidden after another or last too. */
function refuseTo(
  d: Description,
  kind: string,
  c: DescribedKind,
  { after, last }: HideProps,
  to: number,
): void {
  // The least of its values, which a range from a number states.
  const vs = valuesOf(d, kind);
  if (
    c.at !== "cell" ||
    lowBound(c.value) < 0 ||
    to < lowBound(c.value) ||
    (vs !== null && to > vs[1])
  )
    throw new CompileError(
      `deal hide: ${kind} to ${to}, which is no value of a clue at a cell`,
    );
  if (after !== undefined || last === true)
    throw new CompileError(`deal hide: ${kind} to ${to}, and after or last`);
}

/** Refuse a hide `after` a kind not hidden, at other places, or itself after
 * another. */
function refuseAfter(
  d: Description,
  entries: readonly [string, HideProps][],
  kind: string,
  c: DescribedKind,
  after: string,
): void {
  const by = entries.find(([k]) => k === after && k !== kind);
  if (by === undefined)
    throw new CompileError(`deal hide: ${kind} after ${after}, no other kind hidden`);
  if (d.clueKinds.get(after)?.at !== c.at)
    throw new CompileError(`deal hide: ${kind} after ${after}, at other places`);
  if (by[1].after !== undefined)
    throw new CompileError(`deal hide: ${kind} after ${after}, itself after another`);
}

const GIVEN = JSON.stringify(parse("value(at) = v"));

/** Whether a kind means the answer's value at its cell: a given, which a
 * technique reads as the value placed there. */
const isGiven = (means: Expr | null): boolean => JSON.stringify(means) === GIVEN;

/** The kinds a technique reads, or the domain every tier's notes start
 * from. The hide keeps a clue only where the ladder read it, so a kind none
 * reads is hidden whole, and a fixture of it tests nothing of its deal. */
function readByTechniques(d: Description): Set<string> {
  const read = kindsRead(d.domain, d.defs);
  for (const t of d.techniques)
    for (const e of [
      ...t.binders.flatMap((b) => [b.of, b.where]),
      t.premise,
      t.conclude,
    ])
      if (e !== null) kindsRead(e, d.defs, read);
  return read;
}

/** A kind's `when`: a flag of the deal's, or a ruleset or a variation. */
function whenOf(
  json: DescriptionJson,
  settings: readonly SettingOut[],
  kind: string,
  when: string,
): { when: string } | { under: Under } {
  const where = `deal hide: ${kind}'s when`;
  if (settings.some((s) => s.id === when && s.kind === "flag" && s.gives === undefined))
    return { when: dealFlag(settings, when, where) };
  return { under: underOf(json, settings, when, where) };
}

/** A kind's `from`: the tier, by its index, below which it is kept whole. */
function fromOf(kind: string, tier: string, tiers: readonly string[]): number {
  const i = tierIndex(tiers, tier, "deal hide");
  if (i === 0)
    throw new CompileError(`deal hide: ${kind} from the lowest tier is every tier`);
  return i;
}

/** A kind's `whole`: hidden whole on a board below a tier, by the tier's
 * index (past the last where none is named), with a variation on or of a
 * ruleset where one is named, within the bounds. */
function wholeOf(
  json: DescriptionJson,
  settings: readonly SettingOut[],
  kind: string,
  spec: NonNullable<HideProps["whole"]>,
  tiers: readonly string[],
): NonNullable<HiddenKindOut["whole"]> {
  const { below, with: named, ...bounds } = spec;
  const under =
    named === undefined
      ? {}
      : underOf(json, settings, named, `deal hide: ${kind} whole with`);
  if (below === undefined && named === undefined)
    throw new CompileError(
      `deal hide: ${kind} whole below a tier, or with a variation or ruleset`,
    );
  const at = below === undefined ? tiers.length : tierIndex(tiers, below, "deal hide");
  if (at === 0)
    throw new CompileError(
      `deal hide: ${kind} whole below the lowest tier is no board`,
    );
  return {
    below: at,
    bounds,
    ...under,
  };
}

/**
 * The hide's formulas of a clue `at`, read on the clues as dealt and the
 * board's sizes:
 * `hideRank(sp, cl, kind, at, tier)`, where the hide puts a clue of `kind`
 * (its `by`, or the one of it for the tier asked for: a higher one is hidden
 * first), `hideTogether`, the squares whose
 * clues are tried with it (its `together`), and `hideKeep`, whether it keeps
 * one (its `keep`). Each is written where some kind states it.
 */
export function hideFormulasOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  return [
    ...hideFormulaOf(json, env, measured, {
      prop: "by",
      name: "hideRank",
      sort: "number",
      none: "0",
      doc: [
        "/** Where the hide puts a clue of `kind` at `at` (its `by` in `deal.hide`):",
        " * a higher one is hidden first. */",
      ],
    }),
    ...hideFormulaOf(json, env, measured, {
      prop: "together",
      name: "hideTogether",
      sort: "readonly number[]",
      none: "[]",
      doc: [
        "/** The squares whose clues of `kind` are tried together with the one at",
        " * `at` (its `together` in `deal.hide`). */",
      ],
    }),
    ...hideFormulaOf(json, env, measured, {
      prop: "keep",
      name: "hideKeep",
      sort: "boolean",
      none: "false",
      doc: [
        "/** Whether the hide keeps a clue of `kind` at `at` (its `keep` in",
        " * `deal.hide`). */",
      ],
    }),
  ];
}

/** A formula `deal.hide` states of a kind, and the function it makes. */
interface HideFormula {
  prop: "by" | "together" | "keep";
  name: string;
  sort: "number" | "boolean" | "readonly number[]";
  none: string;
  doc: readonly string[];
}

/** A formula's code, ending in its return, `depth` deep. */
function hideReturn(
  formula: Expr,
  depth: number,
  {
    kind,
    at,
    f,
    henv,
  }: {
    readonly kind: string;
    readonly at: Sort;
    readonly f: HideFormula;
    readonly henv: Env;
  },
): string[] {
  const out = new Out(depth);
  const e = compileExpr(
    formula,
    new Map([["at", { code: "at", sort: at }]]),
    henv,
    out,
  );
  const [is, noun, returned] =
    f.sort === "number"
      ? [e.sort.k === "int" || e.sort.k === "num", "number", `Number(${e.code})`]
      : f.sort === "boolean"
        ? [e.sort.k === "bool", "truth", `Boolean(${e.code})`]
        : [isSetOf(e.sort, "cell"), "set of squares", `Array.from(${e.code})`];
  if (!is) throw new CompileError(`deal hide: ${kind}'s ${f.prop} is not a ${noun}`);
  return [...out.text(), `${"  ".repeat(depth)}return ${returned};`];
}

function hideFormulaOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
  f: HideFormula,
): string[] {
  const tiers = json.tiers ?? [];
  const stated = hideEntries(json).flatMap(([kind, props]) => {
    const src = props[f.prop];
    return src === undefined ? [] : [{ kind, src }];
  });
  if (stated.length === 0) return [];
  const scratch: string[] = [];
  // The deal hands the formulas the sizes beside the clues, so a size one
  // reads is not one the clues as dealt carry.
  const read = new Set<string>();
  const henv = {
    ...answerEnv(env, { yes: false }, scratch),
    // The deal's flags are read as the sizes are: 1 on, 0 off.
    sizes: { names: new Set([...env.sizes.names, ...dealFlags(json)]), read },
  };
  const lines: string[] = [];
  let tiered = false;
  for (const { kind, src } of stated) {
    const { at } = needAt(env.clues, kind, "the clue kind");
    const returning = (formula: Expr, depth: number): string[] =>
      hideReturn(measured(formula), depth, { kind, at, f, henv });
    let code: string[];
    if (isTree(src)) code = returning(src, 2);
    else {
      const byTier = Object.entries(src).map(([tier, formula]) => ({
        i: tierIndex(tiers, tier, `deal hide: ${kind}'s ${f.prop}`),
        formula,
      }));
      if (byTier.length !== tiers.length)
        throw new CompileError(
          `deal hide: ${kind}'s ${f.prop}, a formula a tier, and not every tier has one`,
        );
      tiered = true;
      code = byTier.flatMap(({ i, formula }) => [
        `    if (tier === ${i}) {`,
        ...returning(formula, 3),
        "    }",
      ]);
    }
    lines.push(`  if (kind === ${JSON.stringify(kind)}) {`, ...code, "  }");
  }
  const body = [...scratch.map((s) => `  ${s}`), ...lines, `  return ${f.none};`];
  return [
    "",
    ...f.doc,
    `export function ${f.name}(${[
      param("sp", "GridSpace", body),
      param("cl", clueType(read), body),
      param("kind", "string", body),
      param("at", "number", body),
      ...(tiered ? [param("tier", "number", body)] : []),
    ].join(", ")}): ${f.sort} {`,
    ...body,
    "}",
  ];
}

/** `deal.move` as the deal reads it, `onto` compiled into `moveOnto`;
 * `null` where nothing is moved. */
export function moveOf(
  json: DescriptionJson,
  d: Description,
  settings: readonly SettingOut[],
  hidden: readonly HiddenKindOut[] | null,
): { from: string; to: string; under: Under } | null {
  const move = json.deal?.move;
  if (move === undefined) return null;
  const { from, to, when } = move;
  for (const kind of [from, to])
    if (d.clueKinds.get(kind)?.at !== "cell")
      throw new CompileError(`deal move: ${kind} is no clue kind at a cell`);
  if (from === to)
    throw new CompileError(`deal move: ${from} moved as itself, not another kind`);
  if (hidden?.some((h) => h.kind === from) !== true)
    throw new CompileError(
      `deal move: ${from} is not hidden on the boards it is not moved on`,
    );
  if (json.tiers?.includes("Unreasonable") === true)
    throw new CompileError("deal move: a search tier");
  return { from, to, under: underOf(json, settings, when, "deal move: when") };
}

/** `moveOnto(sp, cl, at)`, the squares a clue at `at` may be moved onto
 * (`deal.move.onto`); nothing where nothing is moved. */
export function moveOntoOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const move = json.deal?.move;
  if (move === undefined) return [];
  const scratch: string[] = [];
  const read = new Set<string>();
  const menv = {
    ...answerEnv(env, { yes: false }, scratch),
    sizes: { names: env.sizes.names, read },
  };
  const out = new Out(1);
  const e = compileExpr(
    measured(move.onto),
    new Map<string, Val>([
      ["at", { code: "at", sort: needAt(env.clues, move.from, "the clue kind").at }],
    ]),
    menv,
    out,
  );
  if (!isSetOf(e.sort, "cell"))
    throw new CompileError("deal move: onto is not a set of squares");
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return Array.from(${e.code});`,
  ];
  return [
    "",
    "/** The squares the clue at `at` may be moved onto (`deal.move`). */",
    `export function moveOnto(${[
      param("sp", "GridSpace", body),
      param("cl", clueType(read), body),
      param("at", "number", body),
    ].join(", ")}): readonly number[] {`,
    ...body,
    "}",
  ];
}

/** The clues a formula of the deal reads, beside the sizes `read` it reads. */
const clueType = (read: ReadonlySet<string>): string =>
  read.size === 0
    ? "Dealt"
    : `Dealt & Readonly<Record<${[...read]
        .sort()
        .map((n) => JSON.stringify(n))
        .join(" | ")}, number>>`;

/** `deal.symmetric` as the deal reads it: a symmetry by its name, or the
 * setting whose choices name them; `null` where the deal keeps none. */
export function symmetricOf(
  symmetric: unknown,
  settings: readonly SettingOut[],
): Symmetry | { option: string } | null {
  if (symmetric === undefined) return null;
  if ((SYMMETRIES as readonly unknown[]).includes(symmetric))
    return symmetric as Symmetry;
  const s = settings.find((x) => x.id === symmetric);
  if (
    (s?.kind === "choice" && s.choices.every((c) => c.symmetry !== undefined)) ||
    (s?.kind === "flag" && s.symmetry !== undefined)
  )
    return { option: s.id };
  throw new CompileError(
    `deal symmetric: ${String(symmetric)} is no symmetry (${SYMMETRIES.join(", ")}) nor a setting of them`,
  );
}
