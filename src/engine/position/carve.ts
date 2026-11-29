/**
 * The start a deal carves on a board of pieces: pieces of one cell on every
 * open cell, taken away until the main piece can get out, and then merged
 * with their neighbors while it still can. Upstream's `slide.c`
 * (`generate_board`) deals so, and this makes its choices in its order.
 */

import { shuffle } from "../board/shuffle.ts";
import { NONE } from "../game-id/settings/number.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { JourneysMove } from "./journey-plan.ts";
import { journeySearch } from "./journey-search.ts";

/** A set of cells of a grid. */
type CellsOf = (sp: GridSpace) => readonly number[];

/** The start a deal carves: the main piece stands on `main`, each of
 * `singles` starts under a piece of one cell, and each other layer is 1 on the
 * cells `layers` gives it and 0 elsewhere. The number setting `limit`, where
 * there is one, is the most journeys the dealt board may take. */
export interface Carve {
  readonly carve: JourneysMove;
  readonly limit: string | null;
  readonly main: CellsOf;
  readonly singles: CellsOf;
  readonly layers: Readonly<Record<string, CellsOf>>;
}

/**
 * A start carved on a board of params `p`, and its par. A board the search
 * gives up on counts as one nothing finishes, so the hint can search every
 * board dealt from its opening.
 */
export function carvedStart<P extends Layers, M extends { readonly move: string }>(
  start: Carve,
  deal: SettingDeal,
  p: BoardParams,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  rng: RandomState,
): { readonly position: P; readonly par: number } {
  const { journeys, main, budget } = start.carve;
  const { limit } = start;
  const bare: Record<string, Int32Array> = {};
  for (const [name, cells] of Object.entries(start.layers)) {
    bare[name] = new Int32Array(sp.cells.length);
    for (const c of cells(sp)) bare[name][c] = 1;
  }
  // The compiler holds `layers` to be every layer but the pieces', which
  // `withPieces` adds.
  const withPieces = (pieces: Int32Array): P =>
    ({ ...bare, [journeys.pieces]: pieces }) as unknown as P;
  const empty = withPieces(new Int32Array(sp.cells.length));
  // The search asks the rules once of each shape, for every board it is given.
  const search = journeySearch(journeys, main, rules, sp, empty);
  const most = limit === null ? NONE : settingOf(deal, p, limit);
  const bounds = { budget, ...(most === NONE ? {} : { limit: most }) };
  const { pieces, fewest } = carved(
    sp,
    main,
    start.main(sp),
    start.singles(sp),
    (tried) => {
      const found = search(withPieces(tried), bounds);
      return found.kind === "found" ? found.line.length : null;
    },
    rng,
  );
  if (fewest === 0) throw new Error("position: a carved board starts finished");
  return { position: withPieces(pieces), par: fewest };
}

/** A carved start: the layer of pieces, and the fewest journeys that finish
 * it. */
export interface Carved {
  readonly pieces: Int32Array;
  readonly fewest: number;
}

/**
 * Carves the pieces of a board whose main piece, numbered `main`, stands on
 * `mainCells`, and where each cell of `open` starts under a piece of its own.
 * `fewest` is how few journeys finish the board with those pieces, or `null`
 * where the deal is to count it as one nothing finishes.
 */
export function carved(
  sp: GridSpace,
  main: number,
  mainCells: readonly number[],
  open: readonly number[],
  fewest: (pieces: Int32Array) => number | null,
  rng: RandomState,
): Carved {
  const { w, h } = sp;
  let pieces = new Int32Array(w * h);
  let next = main + 1;
  for (const c of open) pieces[c] = next++;
  for (const c of mainCells) pieces[c] = main;

  // Singles go a column at a time, from the last cell of the last column.
  let best = fewest(pieces);
  for (let x = w - 1; x >= 0 && best === null; x--)
    for (let y = h - 1; y >= 0 && best === null; y--) {
      const c = y * w + x;
      if (pieces[c] === 0 || pieces[c] === main) continue;
      pieces[c] = 0;
      best = fewest(pieces);
    }
  if (best === null) throw new Error("position: no carved board can be finished");

  // Each pair of cells side by side, then each pair one above the other.
  const pairs: (readonly [number, number])[] = [];
  for (let x = 0; x + 1 < w; x++)
    for (let y = 0; y < h; y++) pairs.push([y * w + x, y * w + x + 1]);
  for (let y = 0; y + 1 < h; y++)
    for (let x = 0; x < w; x++) pairs.push([y * w + x, (y + 1) * w + x]);
  shuffle(pairs, rng);

  // The pieces each piece has been found not to merge with, both ways, those
  // of the pieces it was merged from included.
  const refused = new Map<number, Set<number>>();
  const refusedBy = (piece: number): Set<number> => {
    const had = refused.get(piece) ?? new Set();
    refused.set(piece, had);
    return had;
  };
  for (const [c, d] of pairs.reverse()) {
    const [a, b] = [pieces[c], pieces[d]];
    if (a === 0 || b === 0 || a === main || b === main || a === b) continue;
    if (refusedBy(a).has(b)) continue;
    const merged = pieces.map((piece) => (piece === b ? a : piece));
    const now = fewest(merged);
    if (now === null) {
      refusedBy(a).add(b);
      refusedBy(b).add(a);
      continue;
    }
    pieces = merged;
    best = now;
    for (const other of refusedBy(b)) {
      refusedBy(a).add(other);
      refusedBy(other).add(a);
    }
  }
  return { pieces, fewest: best };
}
