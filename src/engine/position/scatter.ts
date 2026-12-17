/**
 * The start a deal scatters on a board of pieces: pieces of given shapes put
 * down at random, and then, of all the positions they reach, one furthest from
 * finishing. Starting from a furthest position is Michael Fogleman's idea, as
 * he describes it of his sliding-block database
 * (https://www.michaelfogleman.com/rush/); none of his code or boards is used.
 */

import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { journeySearch } from "./journey-search.ts";
import { type CellsOf, type LaidLayers, limitOf, piecesOn } from "./laid.ts";
import type { JourneysMove } from "./planners/journeys.ts";

/** The start a deal scatters. */
export interface Scatter {
  readonly scatter: JourneysMove;
  /** The number setting that is the most journeys a dealt board may take. */
  readonly limit: string | null;
  /** The cells the main piece is put on. */
  readonly main: CellsOf;
  /** The cells the other pieces are put on. */
  readonly open: CellsOf;
  /** The cells no piece but the main one covers two of. */
  readonly crossed: CellsOf;
  /** The shapes a piece may have, turned and reflected every way: each its
   * rows with `/` between them, `#` a cell of the piece and `.` none. */
  readonly shapes: readonly string[];
  /** How much of `open` is to be covered, where pieces still fit. */
  readonly fill: number;
  /** The fewest journeys a dealt board may take, or the limit where that is
   * lower. */
  readonly least: number;
  /** The value of the ruleset's size under which a dealt board takes
   * strictly fewer journeys. */
  readonly harder: number;
  readonly layers: LaidLayers;
}

/** `shape` turned and reflected every way, each way once, as its rows. */
function waysOf(shape: string): string[][] {
  const ways = new Map<string, string[]>();
  let rows = shape.split("/");
  for (let turn = 0; turn < 4; turn++) {
    // A quarter turn clockwise.
    rows = [...rows[0]].map((_, x) =>
      rows
        .map((row) => row[x])
        .reverse()
        .join(""),
    );
    for (const way of [rows, rows.toReversed()]) ways.set(way.join("/"), way);
  }
  return [...ways.values()];
}

/** Pieces put down at random on the `open` cells, beside the main piece on
 * `mainCells`, no piece on more than one of the `crossed` cells. */
export function scattered(
  sp: GridSpace,
  main: number,
  {
    mainCells,
    open,
    crossed,
  }: {
    readonly mainCells: readonly number[];
    readonly open: readonly number[];
    readonly crossed: ReadonlySet<number>;
  },
  { shapes, fill }: Pick<Scatter, "shapes" | "fill">,
  rng: RandomState,
): Int32Array {
  const { w, h } = sp;
  const pieces = new Int32Array(w * h);
  for (const c of mainCells) pieces[c] = main;
  const free = new Set(open.filter((c) => pieces[c] === 0));
  const least = fill * free.size;
  // Every place a piece could be put down, in a random order.
  const places: number[][] = [];
  for (const rows of shapes.flatMap(waysOf))
    for (let top = 0; top + rows.length <= h; top++)
      for (let left = 0; left + rows[0].length <= w; left++)
        places.push(
          rows.flatMap((row, y) =>
            [...row].flatMap((cell, x) =>
              cell === "#" ? [(top + y) * w + left + x] : [],
            ),
          ),
        );
  shuffle(places, rng);
  let next = main + 1;
  let covered = 0;
  for (const place of places) {
    if (covered >= least) break;
    if (!place.every((c) => free.has(c))) continue;
    if (place.filter((c) => crossed.has(c)).length > 1) continue;
    for (const c of place) {
      pieces[c] = next;
      free.delete(c);
    }
    covered += place.length;
    next++;
  }
  return pieces;
}

/**
 * A start scattered on a board of params `p`, and its par. `rules` are the
 * board's, and `easier` those it is to be harder than. A board either search
 * gives up on is dealt again, so the hint can search every board dealt from
 * its opening.
 */
export function scatteredStart<P extends Layers, M extends { readonly move: string }>(
  start: Scatter,
  deal: SettingDeal,
  p: BoardParams,
  {
    rules,
    easier,
  }: { readonly rules: PositionRules<P, M>; readonly easier: PositionRules<P, M> },
  sp: GridSpace,
  rng: RandomState,
): { readonly position: P; readonly par: number } {
  const { journeys, main, budget } = start.scatter;
  const withPieces = piecesOn<P>(start.layers, journeys.pieces, sp);
  const empty = withPieces(new Int32Array(sp.cells.length));
  const search = journeySearch(journeys, main, rules, sp, empty);
  const freer = journeySearch(journeys, main, easier, sp, empty);
  const { limit } = limitOf(start.limit, deal, p);
  const bounds = { budget, ...(limit === undefined ? {} : { limit }) };
  // A player's lower limit is what they asked for.
  const least = Math.min(start.least, limit ?? start.least);
  const where = {
    mainCells: start.main(sp),
    open: start.open(sp),
    crossed: new Set(start.crossed(sp)),
  };
  const attempt = retryLimit("position: a scattered board that needs its rule");
  for (;;) {
    attempt();
    const pieces = scattered(sp, main, where, start, rng);
    const found = search.furthest(withPieces(pieces), bounds);
    if (found === null || found.journeys < least) continue;
    const { position, journeys: par } = found;
    // A line as long as the par is no shorter, so it is not looked for.
    if (freer.fewest(position, { budget, limit: par - 1 }).kind !== "found") continue;
    const fewest = search.fewest(position, { budget });
    if (fewest.kind !== "found" || fewest.line.length !== par)
      throw new Error("position: a journey that cannot be taken back");
    return { position, par };
  }
}
