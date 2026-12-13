/**
 * The win flash on a board whose lines make one (`play.lines.one`): the
 * highlight runs round the loop, or along the line from its first exit,
 * lighting each square's lines as it reaches it (`engine/render/win-wave.ts`),
 * and no square's ground.
 */

import { loopSteps, walkLoop } from "../../../render/win-wave.ts";
import { type Clues, type FillBoard, spaceOf } from "../../board.ts";
import { exitsOn } from "../../exits.ts";
import { isLineValue } from "../../play.ts";
import type { FillSetup } from "../setup.ts";

/** Each square's step along the line board `b`'s lines make: from the first
 * exit where it leaves the board, else round the loop from the square nearest
 * the bottom-left corner, clockwise; -1 for a square off it. */
export function loopOrder<C extends Clues<C>>(
  { module, play, ends }: FillSetup<C>,
  b: FillBoard<C>,
): Int32Array {
  const sp = spaceOf(module, b);
  const links: [number, number][] = [];
  for (const e of sp.edges)
    if (isLineValue(play, b.values[e]))
      links.push([sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]);
  const from = ends === null ? undefined : exitsOn(ends, b)[0]?.cell;
  if (from !== undefined) return stepsFrom(from, links, b.w * b.h);
  const walk = walkLoop(links).nodes;
  const steps = loopSteps(walk.map((c) => ({ x: c % b.w, y: Math.floor(c / b.w) })));
  const out = new Int32Array(b.w * b.h).fill(-1);
  walk.forEach((c, n) => {
    out[c] = steps[n];
  });
  return out;
}

/** Each square's distance from `from` along the links, -1 where none reaches
 * it. */
function stepsFrom(
  from: number,
  links: readonly (readonly [number, number])[],
  n: number,
): Int32Array {
  const next = Array.from({ length: n }, (): number[] => []);
  for (const [a, b] of links) {
    next[a].push(b);
    next[b].push(a);
  }
  const out = new Int32Array(n).fill(-1);
  out[from] = 0;
  const queue = [from];
  for (const c of queue)
    for (const d of next[c])
      if (out[d] < 0) {
        out[d] = out[c] + 1;
        queue.push(d);
      }
  return out;
}
