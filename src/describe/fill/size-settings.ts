/** The settings that size a board, each naming sizes the rules read
 * (`settings.ts` gathers them). */

import { CompileError, type Env } from "../compile-sorts.ts";
import type { DescriptionJson, SettingJson } from "../description.ts";
import { type Expr, isName } from "../expr.ts";
import type { Letters } from "../settings/letters.ts";
import type { SettingOut } from "./settings.ts";

/** A fewest and a most, each a size beyond the grid's, within its range
 * (`engine/fill/params/range.ts`). */
export function rangeOut(
  json: DescriptionJson,
  env: Env,
  id: string,
  s: Extract<SettingJson, { kind: "range" }>,
  letters: Letters,
): SettingOut {
  for (const n of s.sizes) {
    const range = json.sizes[n];
    if (range === undefined || !env.sizes.names.has(n))
      throw new CompileError(`settings ${id}: gives no size beyond the grid's`);
    // The rules are checked sound on the size's range, so the params give
    // no value past it.
    if (s.min < range.min || (range.max !== undefined && s.max > range.max))
      throw new CompileError(`settings ${id}: a range past ${n}'s`);
  }
  if (s.default < s.min || s.default > s.max)
    throw new CompileError(`settings ${id}: the default is out of range`);
  for (const letter of s.letters) letters.claim(letter, `settings ${id}`);
  // The schema holds each to two.
  const [fewest, most] = s.sizes as [string, string];
  const [low, high] = s.letters as [string, string];
  return { ...s, id, sizes: [fewest, most], letters: [low, high] };
}

/** A size the grid is measured in alone, each side it and a number: a board
 * of one number (`engine/fill/params/span.ts`). */
export function spanOut(
  json: DescriptionJson,
  id: string,
  s: Extract<SettingJson, { kind: "span" }>,
  letters: Letters,
): SettingOut {
  const offset = (side: Expr): number => {
    if (isName(side, id)) return 0;
    if (side.k === "bin" && side.op === "+" && isName(side.a, id) && side.b.k === "num")
      return side.b.v;
    throw new CompileError(`settings ${id}: the grid's sides are ${id} and a number`);
  };
  const { grid } = json.space;
  if (grid === undefined) throw new CompileError(`settings ${id}: no grid`);
  letters.claim(s.letter, `settings ${id}`);
  return { ...s, id, wide: offset(grid.w), high: offset(grid.h) };
}
