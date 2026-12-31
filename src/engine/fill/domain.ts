/**
 * What each element of a fill board may hold, by its module's domain: a mask
 * of candidates, or, past what a mask holds (`wide: true`), two questions.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";
import type { FillModule } from "./board.ts";
import type { Clues } from "./clues.ts";

/** The elements of `sp` the answer's values sit on, by the module's sort. */
export const elementsOf = (
  module: { readonly answerSort: "cell" | "edge" },
  sp: GridSpace,
): readonly number[] => (module.answerSort === "edge" ? sp.edges : sp.cells);

/** The bits `mask` holds one of, as that value, or 0 where it holds more or
 * none. */
const onlyValue = (mask: number): number =>
  mask !== 0 && (mask & (mask - 1)) === 0 ? 31 - Math.clz32(mask) : 0;

/** A wide domain's two questions, which its module must answer. */
export function wideOf(module: FillModule) {
  const { domainHolds: holds, domainMost: mostAt } = module;
  if (holds === undefined || mostAt === undefined)
    throw new Error("fill: a wide domain is read by `domainHolds` and `domainMost`");
  return { holds, mostAt };
}

/** The most any element of the board may hold, on a wide domain. */
export function wideMost(module: FillModule, sp: GridSpace, dealt: Clues): number {
  const { mostAt } = wideOf(module);
  let most = 0;
  for (const c of elementsOf(module, sp)) most = Math.max(most, mostAt(sp, dealt, c));
  return most;
}

/** Each element's one value where its domain leaves it one, else 0. */
export function onlyValues(
  module: FillModule,
  sp: GridSpace,
  dealt: Clues,
): (c: number) => number {
  if (module.wideDomain !== true)
    return (c) => onlyValue(module.domainOf(sp, dealt, c));
  const { holds, mostAt } = wideOf(module);
  return (c) => {
    let only = 0;
    for (let d = mostAt(sp, dealt, c); d > 0; d--) {
      if (!holds(sp, dealt, c, d)) continue;
      if (only !== 0) return 0;
      only = d;
    }
    return only;
  };
}

/** The largest value a board on the space `sp` dealt `dealt` holds: the
 * top of its domain over every cell. */
export function topValue(module: FillModule, sp: GridSpace, dealt: Clues): number {
  let mask = 0;
  for (const c of sp.cells) mask |= module.domainOf(sp, dealt, c);
  return 31 - Math.clz32(mask);
}

/** The values a clue one a value is dealt for at each element on a board
 * dealt `dealt` (the desc's `values`), 0 where no kind is one a value: the
 * largest a kind lists (`per: [1, 3]`), where each lists its own, which the
 * params alone give where the domain reads the dealt partition (Magnets'
 * lone square); else the domain's top, a size's, so the sizes alone give
 * it. */
export function perValuesOf(module: FillModule, sp: GridSpace, dealt: Clues): number {
  const kinds = module.deal?.perValue;
  if (kinds === undefined) return 0;
  const lists = kinds.map((k) => module.deal?.perOf?.[k]);
  if (lists.every((l) => l !== undefined)) return Math.max(...lists.flat());
  return topValue(module, sp, dealt);
}

/** Every value any element of the board may hold, as a bitmask. */
export function domainMask(module: FillModule, sp: GridSpace, dealt: Clues): number {
  let mask = 0;
  for (const c of elementsOf(module, sp)) mask |= module.domainOf(sp, dealt, c);
  return mask;
}

/**
 * The keypad's last value on a board of `size`, which the params alone
 * give: the top of the domain, the same at every cell; or where a cell's is
 * the numbers 1 to its part's size, the largest part the deal divides
 * (Seismic's), as the compiler holds it. A key past it would type nothing
 * on any board dealt. Where the deal alone places some values (Undead's
 * mirrors), the value below them, on every board.
 */
export function keypadTop(
  module: FillModule,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
): number {
  const dealOnly = Object.keys(module.play?.given ?? {}).map(Number);
  if (dealOnly.length > 0) return Math.min(...dealOnly) - 1;
  const divide = module.deal?.divide?.find((d) => "sizes" in d);
  if (divide === undefined || !("sizes" in divide))
    // The compiler refuses any other domain that differs from cell to cell.
    // A domain read off a size reads it among the clues, where a deal keeps
    // the sizes the params give.
    return topValue(module, sp, sizes);
  const { by } = divide;
  const list = divide.sizes[by === undefined ? 0 : (sizes[by.size] ?? by.min) - by.min];
  return Math.max(...(list ?? []));
}
