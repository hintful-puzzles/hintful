/**
 * The clues a fill board draws on discs where its grid lines cross: at the
 * points inside the grid where four cells meet (`at: corner`, Mathrax's),
 * or at every point, the rim's among them (`at: point`, Slant's numbers).
 * Which clue is at one, and the text it is drawn as, for the renderer and
 * the text format alike. Each is numbered as the space numbers it
 * (`describe-runtime/space.ts`), in reading order: the corners over the
 * `(w - 1) × (h - 1)` points inside the grid, the points over all
 * `(w + 1) × (h + 1)`.
 *
 * A disc's other parts: the site that draws its clues,
 * `render/sites/discs.ts`, and the compiler's check of its signs,
 * `describe/fill/locations.ts`.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";
import { type Clues, type FillBoard, listOf } from "./board.ts";
import { type ClueMax, type FillDeal, kindsAt } from "./game-id.ts";

/** Where a board's discs sit; the compiler refuses clues at both. */
export type DiscPlace = "corners" | "points";

export const discPlaceOf = (deal?: FillDeal): DiscPlace =>
  kindsAt("points", deal).length > 0 ? "points" : "corners";

/** The clue kinds drawn on discs. */
export const discKindsOf = (deal?: FillDeal): string[] =>
  kindsAt(discPlaceOf(deal), deal);

/** The squares that meet at disc `k`. */
export const discCells = (
  sp: GridSpace,
  place: DiscPlace,
  k: number,
): readonly number[] => (place === "points" ? sp.pointCells : sp.cornerCells)[k];

/** Disc `k`'s point on the grid of a board `w` wide: how many squares it
 * stands right of the board's left edge and below its top. */
export function discPoint(
  w: number,
  place: DiscPlace,
  k: number,
): { readonly x: number; readonly y: number } {
  return place === "points"
    ? { x: k % (w + 1), y: Math.floor(k / (w + 1)) }
    : { x: (k % (w - 1)) + 1, y: Math.floor(k / (w - 1)) + 1 };
}

/** The least and the most value of a clue of `kind` on a disc of the board
 * on `sp`, read at its first disc: a signed kind's values do not move. */
export function discRange<C>(
  deal: FillDeal,
  clueMax: ClueMax<C>,
  kind: keyof C & string,
  sp: GridSpace,
  dealt: C,
): readonly [number, number] {
  const most = clueMax[kind];
  if (most === undefined) throw new Error(`discs: ${kind} has no values`);
  return [deal.least?.[kind] ?? 0, most(sp, 0, dealt)];
}

/** The clue at disc `k` of board `b`, the first of `kinds` that has one,
 * with its index in its kind's list; `null` where none does. */
export function discClueAt<C extends Clues<C>>(
  kinds: readonly (keyof C)[],
  b: FillBoard<C>,
  k: number,
): { readonly kind: keyof C & string; readonly i: number; readonly v: number } | null {
  for (const kind of kinds) {
    const list = listOf(b.dealt, kind);
    const i = list.byAt[k];
    if (i >= 0) return { kind: kind as keyof C & string, i, v: list.v[i] };
  }
  return null;
}

/**
 * The text of a clue valued `v` whose kind's sign is `sign` (`play.signs`)
 * and whose values run from `least` to `most`: a word a value where the
 * sign is a list, the sign alone where the kind has one value (Mathrax's
 * `=`), and else the number and its sign (`6×`).
 */
export function signedText(
  sign: string | readonly string[] | null,
  v: number,
  least: number,
  most: number,
): string {
  if (sign === null) return String(v);
  if (typeof sign !== "string") return sign[v - least] ?? String(v);
  return least === most ? sign : `${v}${sign}`;
}
