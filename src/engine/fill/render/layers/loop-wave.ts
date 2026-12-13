/**
 * The win flash on a board of one drawn loop (`play.trace` with `loops`): the
 * highlight runs round the loop, lighting each square's lines as it reaches
 * it (`engine/render/win-wave.ts`), and no square's ground.
 */

import { loopSteps, walkLoop } from "../../../render/win-wave.ts";
import { type Clues, type FillBoard, spaceOf } from "../../board.ts";
import type { FillSetup } from "../setup.ts";

/** Each square's step round the loop board `b`'s lines make, from the square
 * nearest the bottom-left corner, clockwise; -1 for a square off it. */
export function loopOrder<C extends Clues<C>>(
  { module, play }: FillSetup<C>,
  b: FillBoard<C>,
): Int32Array {
  const sp = spaceOf(module, b);
  const links: [number, number][] = [];
  for (const e of sp.edges)
    if (b.values[e] === play.primary)
      links.push([sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]);
  const walk = walkLoop(links).nodes;
  const steps = loopSteps(walk.map((c) => ({ x: c % b.w, y: Math.floor(c / b.w) })));
  const out = new Int32Array(b.w * b.h).fill(-1);
  walk.forEach((c, n) => {
    out[c] = steps[n];
  });
  return out;
}
