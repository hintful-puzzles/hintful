/** A fill board's status line, as its description states it (`play.status`). */

import type { FillBoard } from "./board.ts";
import type { FillDeal } from "./game-id.ts";
import { rangeText } from "./params/range.ts";

/** The status line `template` states on board `b`: each `{name}` the
 * board's size of that name, its width or height or one its params give, or
 * the range setting of that name as its field writes it; `{#v}` the number
 * of cells holding the value `v`. */
export function statusLine<C>(
  template: string,
  deal: FillDeal,
  b: FillBoard<C>,
): string {
  const sizes = b.dealt as Readonly<Record<string, number>>;
  const ranged = deal.settings.filter((s) => s.kind === "range");
  return template.replace(/\{(#?)([^}]*)\}/g, (_, count: string, name: string) => {
    if (count !== "") return String(b.values.filter((v) => v === Number(name)).length);
    const range = ranged.find((s) => s.id === name);
    if (range !== undefined) return rangeText(range, { ...b, diff: 0, sizes });
    return String(name === "w" ? b.w : name === "h" ? b.h : sizes[name]);
  });
}
