/** The blocks a board's grid is cut into by a formula of its sizes. */

import { CompileError } from "../compile-sorts.ts";
import type { PlanningJson } from "../description.ts";
import { isName } from "../expr.ts";

/**
 * The width and height of the blocks the partition among the units is cut
 * into, where a formula and not a deal gives it: `blocks(a, b)`, each a
 * number or a size the params give. `null` where the partition is dealt or
 * there is none. A partition stated by any other formula, or one that is no
 * unit, is refused: nothing builds it.
 */
export function blocksOf(
  json: Pick<PlanningJson, "space" | "sizes">,
  boxes: string | null,
): [number | string, number | string] | null {
  let out: [number | string, number | string] | null = null;
  for (const [name, how] of Object.entries(json.space.regions ?? {})) {
    if (isName(how, "dealt")) continue;
    if (name !== boxes)
      throw new CompileError(`${name}: a partition by formula is one among the units`);
    const e = how;
    const args =
      e.k === "call" && e.fn === "blocks" && e.args.length === 2
        ? e.args.map((a) =>
            a.k === "num"
              ? a.v
              : a.k === "name" && a.name in json.sizes
                ? a.name
                : null,
          )
        : [];
    const [bw, bh] = args;
    if (args.length !== 2 || bw === null || bh === null)
      throw new CompileError(
        `${name}: a partition by formula is blocks(a, b), each a number or a size`,
      );
    out = [bw, bh];
  }
  return out;
}
