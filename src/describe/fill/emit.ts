/**
 * What every part of the fill compiler (`compile-fill.ts`) writes its
 * functions and objects with.
 */

import { compileExpr } from "../compile-expr.ts";
import { CompileError, type Env, Out } from "../compile-sorts.ts";
import type { Expr } from "../expr.ts";

/** A compiling environment that reads a whole board `g`, as the answer
 * check does. */
export function answerEnv(
  env: Env,
  readsClues: { yes: boolean },
  scratch: string[],
): Env {
  return {
    ...env,
    answer: { repeats: false },
    readsClues,
    scratch,
    memo: false,
    hoist: null,
    boardRoot: null,
    epoch: null,
    concluding: false,
  };
}

/** `text` with its reads of the clues made of `handed` (`emitHanded`). */
export const handedTo = (text: string, handed: string): string =>
  text.replace(/\bcl\b/g, handed);

/** Emits `handed`, the clues `dealt` so far and the sizes: what a kind that
 * reads clues is dealt by in `deriveClues`, which holds no `cl`. */
export function emitHanded(
  derive: Out,
  handed: string,
  dealt: readonly string[],
  env: Env,
): void {
  const sizes = [...env.sizes.read].map((n) => `${n}: sizes.${n}`);
  derive.emit(
    `const ${handed} = { ${[...dealt, ...sizes].join(", ")} } as unknown as Dealt;`,
  );
}

/** Appends `code`, its reads of the clues made of `handed`. */
export function appendHanded(derive: Out, handed: string, code: Out): void {
  for (const e of code.entries)
    for (const line of "text" in e ? [e] : e.lines)
      line.text = handedTo(line.text, handed);
  derive.append(code);
}

/**
 * A module function `name(sp, cl)` of the board's space and sizes, `doc` its
 * JSDoc, returning what `returned` writes of its terms: each a number, a
 * formula of the sizes, or absent (`null`); of a `boolean` function, each a
 * truth of the sizes. A formula of another sort is refused, `where` naming
 * it. `more` are parameters after the two, which `returned` may read.
 */
export function sizesFunction(
  env: Env,
  fn: {
    readonly where: string;
    readonly doc: string;
    readonly name: string;
    readonly type: string;
  },
  returned: (term: (v?: number | Expr) => string) => string,
  more: readonly string[] = [],
): string[] {
  const { where, doc, name, type } = fn;
  const read = new Set<string>();
  const scratch: string[] = [];
  const out = new Out(1);
  const genv = {
    ...answerEnv(env, { yes: false }, scratch),
    // Asked of the params, where `w` and `h` are numbers on a tiling too.
    tiling: false,
    sizes: { names: env.sizes.names, read },
  };
  const term = (v?: number | Expr): string => {
    if (v === undefined) return "null";
    if (typeof v === "number") return String(v);
    const got = compileExpr(v, new Map(), genv, out);
    if (
      type === "boolean"
        ? got.sort.k !== "bool"
        : got.sort.k !== "int" && got.sort.k !== "num"
    )
      throw new CompileError(
        `${where}: not ${type === "boolean" ? "a truth" : "a number"}`,
      );
    return got.code;
  };
  const value = returned(term);
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${value};`];
  const sizes = [...read].sort().map((n) => JSON.stringify(n));
  return [
    "",
    doc,
    `export function ${name}(${[
      param("sp", "GridSpace", body),
      sizes.length === 0
        ? "_cl: object"
        : `cl: Readonly<Record<${sizes.join(" | ")}, number>>`,
      ...more,
    ].join(", ")}): ${type} {`,
    ...body,
    "}",
  ];
}

/** A function's parameter, `_`-prefixed where its body leaves it unread. */
export const param = (name: string, type: string, body: readonly string[]): string =>
  body.some((l) => new RegExp(`\\b${name}\\b`).test(l))
    ? `${name}: ${type}`
    : `_${name}: ${type}`;

/** `{ [key]: value }` to spread into a module's object, or nothing where
 * `value` is absent, so the module holds no `null` field. */
export function present<K extends string, V>(
  key: K,
  value: V | null,
): Partial<Record<K, V>> {
  return value === null ? {} : ({ [key]: value } as Record<K, V>);
}
