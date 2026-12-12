/** The finished cells, which `surface.ts` paints: on a board of numbers
 * those `play.finished` reads off the values, and on a board of walls those of
 * each group the walls close off that its module says is one region
 * (`play.closed`), with no rule broken in it. */

import { wallGroups } from "../../../solve/described-rules.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  listOf,
  ruledValues,
  spaceOf,
} from "../../board.ts";
import { breaksAlone } from "../../claims.ts";
import { kindsAt } from "../../game-id.ts";

/** Each board's finished cells, a board being immutable. */
const finishedBoards = new WeakMap<object, Uint8Array>();

/**
 * Per cell of board `b`, 1 where it lies in a finished region. A group is
 * judged on its own: its rules are read with every edge it does not touch
 * undecided, so a wall it shares with a group in error is no break of its
 * own, as a clue on a square outside it is none.
 */
export function finishedOf<C extends Clues<C>>(
  module: FillModule<C>,
  b: FillBoard<C>,
): Uint8Array | null {
  const { oneRegion, finishedCell } = module;
  if (finishedCell !== undefined) {
    let read = finishedBoards.get(b);
    if (read === undefined) {
      const sp = spaceOf(module, b);
      read = Uint8Array.from(sp.cells, (c) =>
        finishedCell(b.values, sp, b.dealt, c) ? 1 : 0,
      );
      finishedBoards.set(b, read);
    }
    return read;
  }
  const wall = module.play?.primary;
  if (oneRegion === undefined || wall === undefined) return null;
  const known = finishedBoards.get(b);
  if (known !== undefined) return known;
  const sp = spaceOf(module, b);
  const g = ruledValues(module, b);
  const out = new Uint8Array(sp.cells.length);
  for (const G of wallGroups(g, sp, wall).cells.values())
    if (oneRegion(G, sp, b.dealt) && !breaksAlone(module, b, sp, g, G))
      for (const c of G) out[c] = 1;
  finishedBoards.set(b, out);
  return out;
}

/**
 * Per cell of board `b`, 1 where it lies in a finished region holding a
 * dark clue at a center, one of a value past its kind's least (upstream
 * Galaxies' black dot); `null` where the board has no such kind.
 */
export function darkOf<C extends Clues<C>>(
  module: FillModule<C>,
  b: FillBoard<C>,
): Uint8Array | null {
  const kinds = kindsAt("centers", module.deal) as (keyof C & string)[];
  const finished = kinds.length === 0 ? null : finishedOf(module, b);
  const wall = module.play?.primary;
  if (finished === null || wall === undefined) return null;
  const sp = spaceOf(module, b);
  const groupOf = new Map<number, readonly number[]>();
  for (const G of wallGroups(ruledValues(module, b), sp, wall).cells.values())
    for (const c of G) groupOf.set(c, G);
  const out = new Uint8Array(sp.cells.length);
  for (const kind of kinds) {
    const list = listOf(b.dealt, kind);
    const least = module.deal?.least?.[kind] ?? 0;
    list.at.forEach((p, k) => {
      const first = sp.centerCells[p][0];
      if (list.v[k] === least || finished[first] !== 1) return;
      for (const c of groupOf.get(first) ?? []) out[c] = 1;
    });
  }
  return out;
}
