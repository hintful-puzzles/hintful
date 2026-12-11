/**
 * The small boards Cube deals, for the dead-end checker (`DealtBoard` in
 * `../dead-end-check.ts`): every solid on every arena of sides up to four the
 * game accepts, each with the roll tables its description deals it
 * (`deal.rolls`), read off the solid's geometry by the engine, and its sizes. The checker
 * keeps those whose positions are few enough to search whole.
 */

import { paramsError } from "../../../src/engine/game-id/params.ts";
import { rolledTables } from "../../../src/engine/position/rolls.ts";
import { SOLIDS } from "../../../src/engine/position/solids.ts";
import { play } from "../../../src/generated/games/cube/cube.compiled.ts";
import { game } from "../../../src/generated/games/cube/cube.game.ts";
import type { DealtBoard } from "../dead-end-check.ts";

export function boards(): DealtBoard[] {
  const out: DealtBoard[] = [];
  const codes = play.settings[0].choices.map((c) => c.code);
  for (const [solid, code] of codes.entries())
    for (let d1 = 0; d1 <= 4; d1++)
      for (let d2 = 0; d2 <= 4; d2++) {
        const p = game.decodeParams(`${code}${d1}x${d2}`);
        if (paramsError(game, p, true) !== null) continue;
        // The rules read the sizes, the faces' count among them, from what
        // the board deals.
        const sizes = { ...p.sizes, nfaces: SOLIDS[solid].nfaces };
        out.push({
          w: p.w,
          h: p.h,
          dealt: { ...rolledTables(play, p), ...sizes },
          sizes,
        });
      }
  return out;
}
