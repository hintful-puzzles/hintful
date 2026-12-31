/** A planning game's deal: the relations its board deals, its start, as the
 * start's kind makes it (`starts.ts`), and the ID they are written as. */

import { retryLimit } from "../contract/retry-limit.ts";
import { variationsOf } from "../game-id/settings/flag.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import { encodePosition } from "./desc.ts";
import type { Layers, RelationDeal, RelationSource } from "./position-runtime.ts";
import { rolledTables } from "./rolls.ts";
import { type DealingModule, startModule } from "./start.ts";
import { startKind } from "./starts.ts";

/** Each relation `relations` says how to make, on a board of `size` cells. */
function dealRelations(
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

/** What a deal reads of a module beside what its start does: the relations the
 * board deals, and the start. */
interface DealtModule<P extends Layers, M, B, D extends string>
  extends DealingModule<P, M, B, D> {
  relations(sp: GridSpace): Readonly<Record<string, RelationDeal>>;
  readonly start: object;
}

/** How `module` deals a board: its desc, and what Solve reads of the deal. */
export function positionDeal<P extends Layers, M, B, D extends string>(
  module: DealtModule<P, M, B, D>,
): (p: BoardParams, rng: RandomState) => { desc: string; aux?: string } {
  const { play, start } = module;
  const of = startModule(module);
  const kind = startKind(start);
  return (p, rng) => {
    const { w, h } = p;
    const variations = variationsOf(p);
    const sp = describedSpace(module.units, w, h);
    const relations = dealRelations(module.relations(sp), play, p, w * h, rng);
    const dealt = { ...p.sizes, ...rolledTables(play, p), ...relations };
    const rulesWith = (more: object = {}) =>
      of.rules(sp, { ...dealt, ...more }, variations);
    const d = { module: of, p, sp, dealt, variations, rng, rulesWith };
    const { position, dealt: own, aux } = kind.deal(start, d);
    const board = { position, dealt: { ...dealt, ...own }, variations };
    const desc = encodePosition(play.id, w, board);
    return aux === undefined ? { desc } : { desc, aux };
  };
}
