/**
 * A board on a tiling (`space.tiling` by a setting, Loopy's grid types): the
 * size choice saying which tiling, and the grid its game ID describes. The
 * ID carries the grid's own description before the clues, `<grid>_<clues>`,
 * since an aperiodic tiling's patch is drawn at random; a tiling that takes
 * none writes the clues alone.
 *
 * Such a board holds its `Grid` (`FillBoard.tiling`), which `spaceOf` reads it
 * on: its `w` and `h` are the params' own, counting the tiling's repeating
 * units, not squares.
 */

import {
  type Grid,
  GridTrimmedAwayError,
  type GridType,
  gridNew,
  gridValidateDesc,
} from "../board/grid/index.ts";
import { DESC_EMPTY_PATCH, type DescParse } from "../contract/desc-error.ts";
import { type Choice, choiceOf } from "../game-id/settings/choice.ts";
import { sizeChoices } from "../game-id/settings/settings.ts";
import type { FillDeal, FillParams } from "./game-id.ts";

/** What separates a grid's description from the clues; no tiling's own
 * description holds it. */
const SEPARATOR = "_";

/** Element `e` of a tiling (a dot, an edge or a face) as the point a hint's
 * mark or target names it by: a tiling has no grid of squares to lie on. */
export const tiledPoint = (e: number): { x: number; y: number } => ({ x: e, y: 0 });

/** The face `f` of a tiling as the point a step asks a mark of it by, beside
 * the edges it asks a value of. */
export const askedFacePoint = (f: number): { x: number; y: number } => ({ x: f, y: 1 });

/** The face {@link askedFacePoint} named, `-1` where the point is an edge's. */
export const askedFaceOf = (p: { x: number; y: number }): number =>
  p.y === 1 ? p.x : -1;

/** The choice of the params `p`, which says the board's tiling. */
export function tilingChoice(deal: FillDeal, p: FillParams): Choice {
  const by = deal.tiling?.by;
  const setting = sizeChoices(deal).find((s) => s.id === by);
  if (setting === undefined) throw new Error(`tiling: no size choice ${by}`);
  return setting.choices[choiceOf(setting, p)];
}

/** The tiling of the params `p`. */
export function tilingType(deal: FillDeal, p: FillParams): GridType {
  const type = tilingChoice(deal, p).tiling;
  if (type === undefined) throw new Error("tiling: a choice with none");
  return type;
}

/** The last grid built, so that the reading that judges an ID and the one that
 * loads it share one: an aperiodic patch is generated and trimmed to build. */
let last: { readonly key: string; readonly grid: Grid | null } | null = null;

/** The grid `type` describes at `w` by `h`, or `null` where its patch trims
 * away to nothing, which a hand-written ID can ask for. */
function gridOf(
  type: GridType,
  w: number,
  h: number,
  gridDesc: string | null,
): Grid | null {
  const key = `${type}|${w}|${h}|${gridDesc ?? ""}`;
  if (last?.key === key) return last.grid;
  let grid: Grid | null;
  try {
    grid = gridNew(type, w, h, gridDesc);
  } catch (e) {
    if (!(e instanceof GridTrimmedAwayError)) throw e;
    grid = null;
  }
  last = { key, grid };
  return grid;
}

/** The grid of a game ID's desc and what is left of it, the clues. */
export function readTiling(
  type: GridType,
  w: number,
  h: number,
  desc: string,
): DescParse<{ readonly grid: Grid; readonly clues: string }> {
  const cut = desc.indexOf(SEPARATOR);
  const gridDesc = cut < 0 ? null : desc.slice(0, cut);
  const refused = gridValidateDesc(type, w, h, gridDesc);
  if (refused !== null) return { ok: false, error: refused };
  const grid = gridOf(type, w, h, gridDesc);
  if (grid === null) return { ok: false, error: DESC_EMPTY_PATCH };
  return { ok: true, value: { grid, clues: desc.slice(cut + 1) } };
}

/** The desc of the clues `clues` on a grid described by `gridDesc`. */
export const writeTiling = (gridDesc: string | null, clues: string): string =>
  gridDesc === null ? clues : `${gridDesc}${SEPARATOR}${clues}`;
