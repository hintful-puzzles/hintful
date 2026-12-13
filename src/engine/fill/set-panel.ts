/**
 * The sets the deal deals as a reference aid (`play.sets`, Dominosa's): every
 * set of values a part holds (`deal.everySet`), each placed where an edge
 * holding the value an edge holds alone has it at its two squares, and in
 * conflict where two do. A pick lights every pair of squares side by side
 * that holds the set. It reads the board's numbers and the player's own
 * placements, never the answer.
 */

import { type ReferenceAid, UI_UPDATE } from "../contract/game.ts";
import type { ReferenceItem, ReferenceModel } from "../contract/types.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  listOf,
  spaceOf,
} from "./board.ts";
import type { DealtFillModule } from "./deal/context.ts";
import { setsOf } from "./deal/every-set.ts";
import type { Edit } from "./edit.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { maxOf } from "./segments/segment.ts";

/** A pair's set as the panel keys it, its values ascending. */
const keyOf = (a: number, b: number): string => `${Math.min(a, b)}-${Math.max(a, b)}`;

/** The set the two squares of edge `e` hold, by its key. */
function setAt(sp: GridSpace, valueAt: ArrayLike<number>, e: number): string {
  return keyOf(valueAt[sp.edgeEnds[2 * e]], valueAt[sp.edgeEnds[2 * e + 1]]);
}

/** Every square of a pair side by side on board `b` whose numbers of kind
 * `kind` are the set `key`. */
export function squaresOfSet<C extends Clues<C>>(
  module: FillModule<C>,
  b: FillBoard<C>,
  kind: string,
  key: string,
): number[] {
  const sp = spaceOf(module, b);
  const { valueAt } = listOf(b.dealt, kind as keyof C);
  return sp.edges
    .filter((e) => setAt(sp, valueAt, e) === key)
    .flatMap((e) => [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]);
}

/** The reference aid of the sets `words.of` holds on boards of `module`,
 * each placed by an edge holding `alone`. */
export function setPanel<C extends Clues<C>>(
  module: DealtFillModule<C>,
  words: NonNullable<FillPlay["sets"]>,
  alone: number,
): ReferenceAid<FillBoard<C>, FillUi, Edit> {
  const kind = words.of as keyof C;
  const record = words.record.charAt(0).toUpperCase() + words.record.slice(1);

  /** Board `b`'s sets, by their higher value and then their lower. */
  function setsOn(b: FillBoard<C>): number[][] {
    const sp = spaceOf(module, b);
    const least = module.deal?.least?.[words.of] ?? 0;
    const most = maxOf(module.clueMax, kind, sp, sp.cells[0], b.dealt);
    return setsOf(least, most, 2).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  }

  function model(b: FillBoard<C>, ui: FillUi): ReferenceModel {
    const sp = spaceOf(module, b);
    const { valueAt } = listOf(b.dealt, kind);
    const placed = new Map<string, number>();
    for (const e of sp.edges)
      if (b.values[e] === alone) {
        const key = setAt(sp, valueAt, e);
        placed.set(key, (placed.get(key) ?? 0) + 1);
      }
    const items = setsOn(b).map(([lo, hi]): ReferenceItem => {
      const key = keyOf(lo, hi);
      const n = placed.get(key) ?? 0;
      return {
        key,
        label: `${record} ${lo}–${hi}`,
        pips: [lo, hi],
        status: n === 0 ? "outstanding" : n === 1 ? "placed" : "conflict",
      };
    });
    return {
      instructions: `Tap a ${words.record} to highlight where it can go.`,
      search: false,
      filters: [],
      sections: [{ heading: null, group: null, items }],
      selected: ui.spotItem ?? null,
      hinted: [],
    };
  }

  return {
    title: words.title,
    model,
    watches: (ui) => `${ui.spotItem}`,
    select(b, ui, key) {
      if (key !== null && !setsOn(b).some(([lo, hi]) => keyOf(lo, hi) === key))
        return null;
      if ((ui.spotItem ?? null) === key) return null;
      ui.spotItem = key;
      return UI_UPDATE;
    },
  };
}
