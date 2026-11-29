/** What every deal of a board of pieces lays out alike: the layers beside the
 * pieces, and the limit a dealt board is held to. */

import { NONE } from "../game-id/settings/number.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** A set of cells of a grid. */
export type CellsOf = (sp: GridSpace) => readonly number[];

/** Each layer but the pieces', 1 on the cells it gives and 0 elsewhere. */
export type LaidLayers = Readonly<Record<string, CellsOf>>;

/** The position with the pieces of a layer, `layers` laid out beside them. */
export function piecesOn<P extends Layers>(
  layers: LaidLayers,
  pieces: string,
  sp: GridSpace,
): (layer: Int32Array) => P {
  const bare: Record<string, Int32Array> = {};
  for (const [name, cells] of Object.entries(layers)) {
    bare[name] = new Int32Array(sp.cells.length);
    for (const c of cells(sp)) bare[name][c] = 1;
  }
  // The compiler holds `layers` to be every layer but the pieces'.
  return (layer) => ({ ...bare, [pieces]: layer }) as unknown as P;
}

/** The most journeys a board of `p` may take, by the number setting `limit`;
 * nothing where there is none, or it is none. */
export function limitOf(
  limit: string | null,
  deal: SettingDeal,
  p: BoardParams,
): { readonly limit?: number } {
  const most = limit === null ? NONE : settingOf(deal, p, limit);
  return most === NONE ? {} : { limit: most };
}
