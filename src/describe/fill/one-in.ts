/**
 * The kinds a sampled deal deals one in a group (`deal.oneIn`) and beside
 * them (`deal.beside`), as `derive.ts` emits them: each kind's value at a
 * square, its group, and the loops `deriveClues` runs after the other
 * kinds; and the values a kind is never derived as.
 */

import { need } from "../../engine/contract/need.ts";
import { bindingLoops } from "../compile-expr.ts";
import { boundTo, type ClueKind, type Env, Out, type Val } from "../compile-sorts.ts";
import type { DescriptionJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { param } from "./emit.ts";

/** `deal.oneIn`: by clue kind, the cells a clue at `at` is the one of, so
 * the deal shows one in each such group, at a random member. */
export function oneInOf(json: DescriptionJson): Readonly<Record<string, Expr>> {
  return json.deal?.oneIn ?? {};
}

/** `deal.beside`: by clue kind at a cell, the kind dealt one in a group on
 * each of whose clues' squares it is dealt too. */
export function besideOf(json: DescriptionJson): Readonly<Record<string, string>> {
  return json.deal?.beside ?? {};
}

/** The values a kind's clue is never derived as: those only an ID writes
 * (`deal.never`), and the one its hidden clues are turned to (`hide.to`). */
export function withheldOf(
  json: DescriptionJson,
  neverValues: ReadonlyMap<string, readonly number[]>,
  kind: string,
): number[] {
  const hide = json.deal?.hide;
  const props =
    hide === undefined || typeof hide === "string" || Array.isArray(hide)
      ? undefined
      : hide[kind];
  return [
    ...(neverValues.get(kind) ?? []),
    ...(props?.to === undefined ? [] : [props.to]),
  ];
}

/** A clue kind dealt by its values: where it sits, and the values it is never
 * derived as. */
export interface ValuedKind {
  readonly kind: string;
  readonly c: { readonly value: Expr | null };
  readonly sorts: ClueKind;
  readonly withheld: readonly number[];
  /** Whether its meaning reads what is dealt, its own kind's clues or a size
   * among them, and not the answer alone. */
  readonly readsDealt: boolean;
}

/** The lines of `<name>(g, sp, cl, at)`: the first of the kind's values, but
 * those it withholds, whose clue at `at` holds as the only one of its kind
 * beside the clues `cl`; `null` where none does. */
export function valueLines(
  name: string,
  { kind, c, sorts, withheld, readsDealt }: ValuedKind,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  return Out.own(name, () => {
    const out = new Out(1);
    bindingLoops(
      [
        {
          name: "v",
          kind: "in",
          of: measured(need(c.value, "the range of a clue's value")),
          where: null,
        },
      ],
      new Map<string, Val>([["at", { code: "at", sort: sorts.at }]]),
      { ...env, readsClues: { yes: false } },
      out,
      (sc) => {
        const v = boundTo(sc, "v").code;
        const skip = withheld.map((n) => `${v} !== ${n} && `).join("");
        // The clue is dealt to its meaning only where that would read it: a
        // list made for every value was three quarters of a deal of clumps at
        // 10x10 (2026-12-31).
        const dealt = readsDealt
          ? `{ ...cl, ${kind}: clueList([at], [${v}], sp.cells.length) }`
          : "cl";
        out.emit(
          `if (${skip}clueHolds_${kind}(g, sp, ${dealt}, at, ${v})) return ${v};`,
        );
      },
    );
    out.emit("return null;");
    return out.text();
  });
}

/**
 * The deal of kind `kind` one in each group: for each cell no group so far
 * holds, its group's cells (`oneInGroup_`), one of them at random, and there
 * the first of its values whose clue holds as the only one of its kind
 * (`oneInValue_`). The two are emitted into `holds`, where the deal's mend
 * reads them too (`oneIn`), and the deal into `once`, which `deriveClues`
 * runs after the other kinds.
 */
export function onceOf(
  dealt: ValuedKind,
  group: Expr,
  env: Env,
  measured: (e: Expr) => Expr,
  holds: string[],
  once: Out,
): void {
  const { kind, sorts } = dealt;
  const groupLines = Out.own(`oneInGroup_${kind}`, () => {
    const out = new Out(1);
    out.emit("const out: number[] = [];");
    bindingLoops(
      [{ name: "_p", kind: "in", of: measured(group), where: null }],
      new Map<string, Val>([["at", { code: "at", sort: sorts.at }]]),
      { ...env, readsClues: { yes: false } },
      out,
      (sc) => out.emit(`out.push(${boundTo(sc, "_p").code});`),
    );
    out.emit("return out;");
    return out.text();
  });
  const value = valueLines(`oneInValue_${kind}`, dealt, env, measured);
  holds.push(
    "",
    `/** The cells a ${kind} clue at \`at\` is the one of on the whole board \`g\`. */`,
    `export function oneInGroup_${kind}(${["g: ArrayLike<number>", param("sp", "GridSpace", groupLines), "at: number"].join(", ")}): number[] {`,
    ...groupLines,
    "}",
    "",
    `/** The value of a ${kind} clue at \`at\`, the only one of its kind beside the clues \`cl\`, on the whole board \`g\`; \`null\` where none holds. */`,
    `export function oneInValue_${kind}(g: ArrayLike<number>, sp: GridSpace, cl: Dealt, at: number): number | null {`,
    ...value,
    "}",
  );
  const covered = Out.fresh("_covered");
  const members = Out.fresh("_members");
  const at = Out.fresh("_at");
  const vs = Out.fresh("_v");
  const pickAt = Out.fresh("_pick");
  const v = Out.fresh("_value");
  once.emit(`const ${covered} = new Uint8Array(sp.cells.length);`);
  once.emit(`const ${at}: number[] = [];`);
  once.emit(`const ${vs}: number[] = [];`);
  once.open("for (const _c of sp.cells) {");
  once.emit(`if (${covered}[_c]) continue;`);
  once.emit(`const ${members} = oneInGroup_${kind}(g, sp, _c);`);
  once.emit(`if (${members}.length === 0) continue;`);
  once.emit(`for (const _m of ${members}) ${covered}[_m] = 1;`);
  once.emit(`const ${pickAt} = ${members}[pick(${members}.length)];`);
  once.emit(`const ${v} = oneInValue_${kind}(g, sp, cl, ${pickAt});`);
  once.emit(`if (${v} !== null) { ${at}.push(${pickAt}); ${vs}.push(${v}); }`);
  once.close();
  // The clues in cell order, as a list holds them.
  once.emit(
    `const _order_${kind} = ${at}.map((_x, _i) => _i).sort((_a, _b) => ${at}[_a] - ${at}[_b]);`,
  );
  once.emit(
    `cl.${kind} = clueList(_order_${kind}.map((_i) => ${at}[_i]), _order_${kind}.map((_i) => ${vs}[_i]), sp.cells.length);`,
  );
}

/**
 * The deal of kind `kind` beside kind `of`, dealt one in a group: at each
 * square holding a clue of `of`, the first of its values whose clue holds
 * there (`besideValue_`), on a board of the ruleset `rule` deals it on
 * alone where one does. The value is emitted into `holds`, where the deal's
 * mend reads it too (`besideKinds`), and the deal into `besides`, which
 * `deriveClues` runs after the kinds dealt one in a group.
 */
export function besideDealt(
  kind: string,
  of: string,
  value: readonly string[],
  rule: { readonly size: string; readonly values: readonly number[] } | null,
  holds: string[],
  besides: Out,
): void {
  holds.push(
    "",
    `/** The value of a ${kind} clue at \`at\`, the square of a ${of} clue, beside the clues \`cl\`, on the whole board \`g\`; \`null\` where none holds. */`,
    `export function besideValue_${kind}(g: ArrayLike<number>, sp: GridSpace, cl: Dealt, at: number): number | null {`,
    ...value,
    "}",
  );
  const at = Out.fresh("_at");
  const vs = Out.fresh("_v");
  const x = Out.fresh("_value");
  if (rule !== null)
    besides.open(
      `if (${rule.values.map((n) => `sizes.${rule.size} === ${n}`).join(" || ")}) {`,
    );
  besides.emit(`const ${at}: number[] = [];`);
  besides.emit(`const ${vs}: number[] = [];`);
  besides.open(`for (const _a of cl.${of}.at) {`);
  besides.emit(`const ${x} = besideValue_${kind}(g, sp, cl, _a);`);
  besides.emit(`if (${x} !== null) { ${at}.push(_a); ${vs}.push(${x}); }`);
  besides.close();
  besides.emit(`cl.${kind} = clueList(${at}, ${vs}, sp.cells.length);`);
  if (rule !== null) besides.close();
}
