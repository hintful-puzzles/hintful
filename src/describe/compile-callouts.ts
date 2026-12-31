/**
 * The compiler from a description's callouts (`help.callouts`) to finders:
 * one function a callout, giving the elements it marks at the first binding
 * that holds on a solved board, or `null` where none does. A fill game's
 * reads the whole grid, as the answer check does, and a planning game's its
 * position.
 */

import { adjectiveDefect, unboundDefect } from "../engine/contract/wording-rules.ts";
import { calloutPieces } from "../engine/hint/stated-clauses.ts";
import { bindingLoops, compileExpr } from "./compile-expr.ts";
import {
  CompileError,
  type Env,
  moduleJson,
  NUM,
  Out,
  type Scope,
  setOf,
  show,
  type Val,
} from "./compile-sorts.ts";
import type { CalloutJson, DescriptionJson } from "./description.ts";
import type { Binder, Expr } from "./expr.ts";

const ROLES = ["outline", "stripes"] as const;

/** Refuse words that name a mark the callout does not state, a mark no words
 * name, and words a hint's sentence could not say. */
function checkWords(where: string, callout: CalloutJson): void {
  let pieces: ReturnType<typeof calloutPieces>;
  try {
    pieces = calloutPieces(callout.says);
  } catch (e) {
    throw new CompileError(`${where} says: ${(e as Error).message}`);
  }
  const named = new Set<string>();
  for (const p of pieces) {
    const why =
      p.ref === null ? unboundDefect(p.text) : adjectiveDefect(p.ref.role, p.text);
    if (why !== null) throw new CompileError(`${where} says: ${why}`);
    if (p.ref === null) continue;
    const { role, name } = p.ref;
    // The help page says them with no mark beside them.
    if (unboundDefect(p.text) !== null)
      throw new CompileError(
        `${where} says "${p.text}", which reads only beside its mark`,
      );
    if (!Object.hasOwn(callout.marks[role] ?? {}, name))
      throw new CompileError(
        `${where} says {${role} ${name}}, which it marks nothing as`,
      );
    named.add(`${role} ${name}`);
  }
  for (const role of ROLES)
    for (const name of Object.keys(callout.marks[role] ?? {}))
      if (!named.has(`${role} ${name}`))
        throw new CompileError(`${where} marks ${role} ${name}, which no words name`);
}

/** The fields of what a callout's finder returns, a role each, its sets read
 * by `read`; each set's sort of element is kept in `sorts`. */
function markFields(
  where: string,
  callout: {
    readonly marks: Partial<
      Record<(typeof ROLES)[number], Readonly<Record<string, Expr>>>
    >;
  },
  sorts: Record<string, Record<string, string>>,
  read: (role: string, name: string, src: Expr) => Val,
): string[] {
  const roles = ROLES.filter((role) => callout.marks[role] !== undefined);
  return roles.map((role) => {
    sorts[role] = {};
    const sets = Object.entries(callout.marks[role] ?? {}).map(([name, src]) => {
      const v = read(role, name, src);
      const of = v.sort.k === "set" ? v.sort.of : null;
      if (of?.k !== "elem")
        throw new CompileError(
          `${where} marks ${role} ${name} is not a set of elements, but ${show(v.sort)}`,
        );
      sorts[role][name] = of.e;
      return `${JSON.stringify(name)}: ${v.code}`;
    });
    return `${role}: { ${sets.join(", ")} }`;
  });
}

/** Whether a board has the part a callout is `on`, as code: a variation it has,
 * or its ruleset, where a size gives that. */
function boardHas(
  where: string,
  on: string,
  {
    variations = {},
    settings = {},
    sizes = {},
  }: Pick<DescriptionJson, "settings"> & {
    readonly variations?: Readonly<Record<string, unknown>>;
    readonly sizes?: Readonly<Record<string, { readonly min: number }>>;
  },
): string {
  if (Object.hasOwn(variations, on))
    return `variations.includes(${JSON.stringify(on)})`;
  for (const [id, s] of Object.entries(settings)) {
    if (s.kind !== "choice" || s.gives !== "size" || s.kw !== undefined) continue;
    const at = s.choices.findIndex((c) => c.name === on);
    if (at >= 0) return `cl.${id} === ${(sizes[id]?.min ?? 0) + at}`;
  }
  throw new CompileError(`${where} is on ${on}, which is no variation or ruleset`);
}

/** A callout's formulas as a finder's lines, which return its marks at the
 * first binding that holds, and the sort of each mark by role and name. */
function calloutCode(
  where: string,
  i: number,
  callout: Parameters<typeof markFields>[1] & { readonly for: readonly Binder[] },
  {
    env,
    measured,
    domain,
  }: {
    readonly env: Env;
    readonly measured: (e: Expr) => Expr;
    readonly domain: readonly string[] | null;
  },
) {
  const sorts: Record<string, Record<string, string>> = {};
  const scratch: string[] = [];
  const out = new Out(2);
  // A least fixed point a formula reads is computed once, at the top.
  const prelude = {
    out: new Out(2),
    fixed: new Map<string, string>(),
    fixing: null,
  };
  const cenv: Env = { ...env, scratch, ...(env.position ? { prelude } : {}) };
  Out.own(`callout${i}`, () => {
    const binders = callout.for.map((b) => ({
      ...b,
      of: measured(b.of),
      where: b.where === null ? null : measured(b.where),
    }));
    const named: Scope = new Map(
      domain === null ? [] : [["domain", { code: "_domain", sort: setOf(NUM) }]],
    );
    bindingLoops(binders, named, cenv, out, (scope) => {
      const fields = markFields(where, callout, sorts, (role, name, src) =>
        compileExpr(
          measuredPart(`${where} marks ${role} ${name}`, src, measured),
          scope,
          cenv,
          out,
        ),
      );
      out.emit(`return { ${fields.join(", ")} };`);
    });
  });
  const lines = [
    ...(/\b_domain\b/.test([...scratch, ...out.text()].join("\n"))
      ? (domain ?? []).map((l) => `      ${l}`)
      : []),
    ...scratch.map((s) => `      ${s}`),
    ...[...(env.position ? prelude.out.text() : []), ...out.text()].map(
      (l) => `  ${l}`,
    ),
  ];
  return { sorts, lines };
}

/** `measured(src)`, a refusal of it naming the part of the callout. */
function measuredPart(part: string, src: Expr, measured: (e: Expr) => Expr): Expr {
  try {
    return measured(src);
  } catch (e) {
    throw new CompileError(`${part}: ${(e as Error).message}`);
  }
}

/** The finders' parameters, one they do not read marked so. */
function finderParams(params: readonly string[], text: string, env: Env): string[] {
  // An answer game's module deals nothing where nothing reads it, so a last
  // parameter no finder reads may have no type to name. A planning game's
  // always names its deal, and its `rules` passes every parameter.
  const read = params.map((p) =>
    new RegExp(`\\b${p.slice(0, p.indexOf(":"))}\\b`).test(text),
  );
  return params
    .slice(0, env.position ? params.length : read.lastIndexOf(true) + 1)
    .map((p, i) => (read[i] ? p : `_${p}`));
}

/** What the module holds of its callouts: their words with each mark's sort,
 * and the finders, a function of `params` (what `env`'s formulas read) and
 * the board's variations. `domain` makes `_domain`, where the answer's
 * elements share one. */
export function calloutsBlock(
  json: Pick<DescriptionJson, "game" | "help"> & Parameters<typeof boardHas>[2],
  env: Env,
  reads: readonly string[],
  measured: (e: Expr) => Expr,
  domain: readonly string[] | null = null,
): string[] {
  const { game, help } = json;
  const callouts = help?.callouts ?? [];
  if (callouts.length === 0) return [];
  const params = [...reads, "variations: readonly string[]"];
  const table: string[] = [];
  const finders: string[] = [];
  for (const [i, callout] of callouts.entries()) {
    const where = `${game} callout ${i}`;
    checkWords(where, callout);
    const { on } = callout;
    const has = on === undefined ? null : boardHas(where, on, json);
    const { sorts, lines } = calloutCode(where, i, callout, { env, measured, domain });
    table.push(`  ${moduleJson({ says: callout.says, sorts })},`);
    finders.push(
      "    () => {",
      ...(has === null ? [] : [`      if (!(${has})) return null;`]),
      ...lines,
      "      return null;",
      "    },",
    );
  }
  const named = finderParams(params, finders.join("\n"), env);
  return [
    "/** Each callout's words, and the sort of each element it marks, by role",
    " * and name. */",
    "export const CALLOUTS = [",
    ...table,
    "] as const;",
    "",
    "/** What each callout marks on a solved board, at the first binding that",
    " * holds; `null` where none does. */",
    `export function callouts(${named.join(", ")}): (CalloutMarks | null)[] {`,
    "  const finders: (() => CalloutMarks | null)[] = [",
    ...finders,
    "  ];",
    "  return finders.map((find) => find());",
    "}",
    "",
  ];
}
