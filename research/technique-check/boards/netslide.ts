/**
 * The small boards Netslide deals, for the dead-end checker (`DealtBoard` in
 * `../dead-end-check.ts`): 2x2, the one size the game accepts whose positions
 * are few enough to search whole, wrapping and not, each with the barriers
 * its desc can name: every set of them where there are four sites or fewer,
 * and otherwise none, each one alone, and all. The engine's reader of the
 * desc's network deals each its table of sides.
 */

import { descValue } from "../../../src/engine/contract/desc-error.ts";
import { readDesc } from "../../../src/engine/game-id/desc-reader.ts";
import { readNetwork } from "../../../src/engine/position/network.ts";
import type { DealtBoard } from "../dead-end-check.ts";

export function boards(): DealtBoard[] {
  const out: DealtBoard[] = [];
  const [w, h] = [2, 2];
  for (const wrap of [0, 1]) {
    // The barrier sites a desc can name, in its order: after each tile, a
    // wall on its right, then one below it.
    const sites: string[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (wrap === 1 || x < w - 1) sites.push(`${x},${y}v`);
        if (wrap === 1 || y < h - 1) sites.push(`${x},${y}h`);
      }
    const sets: Set<string>[] =
      sites.length <= 4
        ? Array.from(
            { length: 2 ** sites.length },
            (_, k) => new Set(sites.filter((_, i) => (k >> i) & 1)),
          )
        : [new Set(), ...sites.map((s) => new Set([s])), new Set(sites)];
    for (const walls of sets) {
      let desc = "";
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          desc += "0";
          if (walls.has(`${x},${y}v`)) desc += "v";
          if (walls.has(`${x},${y}h`)) desc += "h";
        }
      // `barriers` only tells the boards apart in the results.
      const sizes = { w, h, wrap, barriers: walls.size };
      const network = { across: "beyond", wraps: "wrap" };
      const read = readDesc(desc, (r) => readNetwork(r, network, { w, h, sizes }));
      out.push({ w, h, dealt: { beyond: descValue(read).across }, sizes });
    }
  }
  return out;
}
