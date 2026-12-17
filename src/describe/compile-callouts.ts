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
  NUM,
  Out,
  type Scope,
  setOf,
  show,
  type Val,
} from "./compile-sorts.ts";
import { type CalloutJson, type DescriptionJson, parseBinders } from "./description.ts";
import { type Expr, parse } from "./expr.ts";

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
  callout: { readonly marks: Partial<Record<(typeof ROLES)[number], object>> },
  sorts: Record<string, Record<string, string>>,
  read: (role: string, name: string, src: string) => Val,
): string[] {
  const roles = ROLES.filter((role) => callout.marks[role] !== undefined);
  return roles.map((role) => {
    sorts[role] = {};
    const sets = Object.entries(callout.marks[role] ?? {}).map(([name, src]) => {
      const v = read(role, name, src as string);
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

/** What the module holds of its callouts: their words with each mark's sort,
 * and the finders, a function of `params` (what `env`'s formulas read) and
 * the board's variations. `domain` makes `_domain`, where the answer's
 * elements share one. */
export function calloutsBlock(
  {
    game,
    help,
    variations,
  }: Pick<DescriptionJson, "game" | "help"> & {
    readonly variations?: Readonly<Record<string, unknown>>;
  },
  env: Env,
  reads: readonly string[],
  measured: (e: Expr) => Expr,
  domain: readonly string[] | null = null,
): string[] {
  const callouts = help?.callouts ?? [];
  if (callouts.length === 0) return [];
  const params = [...reads, "variations: readonly string[]"];
  const table: string[] = [];
  const finders: string[] = [];
  for (const [i, callout] of callouts.entries()) {
    const where = `${game} callout ${i}`;
    checkWords(where, callout);
    const { on } = callout;
    if (on !== undefined && !Object.hasOwn(variations ?? {}, on))
      throw new CompileError(`${where} is on ${on}, which is no variation`);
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
      const at = (part: string, src: string): Expr => {
        try {
          return measured(parse(src));
        } catch (e) {
          throw new CompileError(`${where} ${part}: ${(e as Error).message}`);
        }
      };
      const binders = parseBinders(callout.for).map((b) => ({
        ...b,
        of: measured(b.of),
        where: b.where === null ? null : measured(b.where),
      }));
      const named: Scope = new Map(
        domain === null ? [] : [["domain", { code: "_domain", sort: setOf(NUM) }]],
      );
      bindingLoops(binders, named, cenv, out, (scope) => {
        const fields = markFields(where, callout, sorts, (role, name, src) =>
          compileExpr(at(`marks ${role} ${name}`, src), scope, cenv, out),
        );
        out.emit(`return { ${fields.join(", ")} };`);
      });
    });
    table.push(`  ${JSON.stringify({ says: callout.says, sorts })},`);
    finders.push(
      "    () => {",
      ...(on === undefined
        ? []
        : [`      if (!variations.includes(${JSON.stringify(on)})) return null;`]),
      ...(/\b_domain\b/.test([...scratch, ...out.text()].join("\n"))
        ? (domain ?? []).map((l) => `      ${l}`)
        : []),
      ...scratch.map((s) => `      ${s}`),
      ...[...(env.position ? prelude.out.text() : []), ...out.text()].map(
        (l) => `  ${l}`,
      ),
      "      return null;",
      "    },",
    );
  }
  // An answer game's module deals nothing where nothing reads it, so a last
  // parameter no finder reads may have no type to name. A planning game's
  // always names its deal, and its `rules` passes every parameter.
  const text = finders.join("\n");
  const read = params.map((p) =>
    new RegExp(`\\b${p.slice(0, p.indexOf(":"))}\\b`).test(text),
  );
  const named = params
    .slice(0, env.position ? params.length : read.lastIndexOf(true) + 1)
    .map((p, i) => (read[i] ? p : `_${p}`));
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
