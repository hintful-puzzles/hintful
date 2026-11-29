/** A planning game's deal: the relations its board deals, and the starting
 * position, scrambled from the finished one. */

import { retryLimit } from "../contract/retry-limit.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type {
  Layers,
  PositionRules,
  RelationDeal,
  RelationSource,
} from "../solve/position-runtime.ts";

/** The start a deal scrambles: each legal move named `move` is played with
 * `odds`. */
export interface Scramble {
  readonly move: string;
  readonly odds: number;
}

/** The resolution a move's odds are drawn at. */
const ODDS = 1 << 16;

/** Each relation `relations` says how to make, on a board of `size` cells. */
export function dealRelations(
  relations: Readonly<Record<string, RelationDeal>>,
  deal: SettingDeal,
  p: BoardParams,
  size: number,
  rng: RandomState,
): Record<string, number[][]> {
  return Object.fromEntries(
    Object.entries(relations).map(([name, { by, sources }]) => [
      name,
      setsOf(sources[by === null ? 0 : settingOf(deal, p, by)], size, rng),
    ]),
  );
}

function setsOf(source: RelationSource, size: number, rng: RandomState): number[][] {
  const cells = Array.from({ length: size }, (_, c) => c);
  if ("each" in source) return cells.map((c) => [...source.each(c)]);
  const attempt = retryLimit("position: a different set for each cell");
  for (;;) {
    attempt();
    const sets = grown(source, cells, rng).map((set) => set.sort((a, b) => a - b));
    if (!source.distinct || new Set(sets.map(String)).size === size) return sets;
  }
}

/**
 * Each cell's set, grown: each time, of the pairs of a set and a cell that
 * may join it, those whose cell is in the fewest sets, then of these those
 * whose set is the smallest, then one at random. Upstream's `flip.c` grows
 * its random patterns so.
 */
function grown(
  source: Extract<RelationSource, { grow: unknown }>,
  cells: readonly number[],
  rng: RandomState,
): number[][] {
  const sets = cells.map((c) => [...source.grow(c)]);
  const within = cells.map((c) => new Set(source.within(c)));
  const beside = cells.map((d) => source.beside(d));
  const holders = cells.map((d) => sets.filter((set) => set.includes(d)).length);
  // The cells that may join each set, each once.
  const open = cells.map(() => new Set<number>());
  const reach = (c: number, d: number): void => {
    for (const e of beside[d])
      if (within[c].has(e) && !sets[c].includes(e)) open[c].add(e);
  };
  for (const c of cells) for (const d of sets[c]) reach(c, d);

  for (let left = source.add; left > 0; left--) {
    let best: { c: number; d: number }[] = [];
    let least: readonly [number, number] = [
      Number.POSITIVE_INFINITY,
      Number.POSITIVE_INFINITY,
    ];
    for (const c of cells)
      for (const d of open[c]) {
        const order = holders[d] - least[0] || sets[c].length - least[1];
        if (order > 0) continue;
        if (order < 0) {
          best = [];
          least = [holders[d], sets[c].length];
        }
        best.push({ c, d });
      }
    if (best.length === 0) break;
    const { c, d } = best[randomUpto(rng, best.length)];
    sets[c].push(d);
    holders[d]++;
    open[c].delete(d);
    reach(c, d);
  }
  return sets;
}

/** A position `scramble` reaches from the finished one, itself unfinished. */
export function scrambled<P extends Layers, M extends { readonly move: string }>(
  { move, odds }: Scramble,
  finished: P,
  rules: PositionRules<P, M>,
  rng: RandomState,
): P {
  const moves = rules.moves(finished).filter((m) => m.move === move);
  const attempt = retryLimit("position: an unfinished start");
  for (;;) {
    attempt();
    let p = finished;
    for (const m of moves)
      if (randomUpto(rng, ODDS) < odds * ODDS && rules.legal(p, m))
        p = rules.play(p, m);
    if (!rules.finished(p)) return p;
  }
}
