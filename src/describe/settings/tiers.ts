/** A description's tiers, by name. */

import { CompileError } from "../compile-sorts.ts";

/** The index of tier `name`, refused where there is no such tier. */
export function tierIndex(
  tiers: readonly string[],
  name: string,
  where: string,
): number {
  const i = tiers.indexOf(name);
  if (i < 0) throw new CompileError(`${where}: ${name} is no tier`);
  return i;
}
