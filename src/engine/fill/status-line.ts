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

/** The most squares left to open that the status line counts, where the
 * end is near enough to look for them. */
const FEW_LEFT = 9;

/** How many squares of `board` are still to be opened, those holding
 * `opens`, said while they are few and the player lives. */
function leftStatus<C>(board: FillBoard<C>, opens: number): string[] {
  const { held, dead, fixed } = board;
  if (held === null || dead !== null) return [];
  const left = held.reduce((n, v, c) => (v === opens && !fixed[c] ? n + 1 : n), 0);
  if (left === 0 || left > FEW_LEFT) return [];
  return [left === 1 ? "1 safe square remains" : `${left} safe squares remain`];
}

/** The status line's words for a board squares are opened on: the few left
 * to open, that the player is dead, and how many times they have been. */
export const openingStatus = <C>(
  board: FillBoard<C>,
  opens: number,
  deaths: number,
): string[] => [
  ...leftStatus(board, opens),
  ...(board.dead === null ? [] : ["DEAD!"]),
  ...(deaths > 0 ? [`Deaths: ${deaths}`] : []),
];
