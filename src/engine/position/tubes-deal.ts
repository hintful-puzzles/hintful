/** A planning game's start of balls in tubes: every color as many balls as a
 * tube holds, shuffled into the first tubes, the rest of the tubes empty. */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { RandomState } from "../random/index.ts";

/** The start a deal shuffles: layer `tubes` holds balls, a column a tube
 * whose bottom row is the grid's last. */
export interface Tubes {
  readonly tubes: string;
}

/** The balls of `colors` colors, `h` of each, shuffled into the first
 * `colors` tubes of a board `w` tubes across and `h` slots high, as a layer
 * (a ball its color from 1, 0 an empty slot; the tubes dealt into
 * are full, so strings are dealt alike).
 * Dealt again while a tube comes out of one color. */
export function tubesStart(
  w: number,
  h: number,
  colors: number,
  rng: RandomState,
): Int32Array {
  const attempt = retryLimit("position: balls shuffled with no tube of one color");
  for (;;) {
    attempt();
    const balls: number[] = [];
    for (let c = 1; c <= colors; c++) for (let k = 0; k < h; k++) balls.push(c);
    shuffle(balls, rng);
    const layer = new Int32Array(w * h);
    balls.forEach((v, i) => {
      layer[(i % h) * w + Math.floor(i / h)] = v;
    });
    const sorted = Array.from({ length: colors }, (_, t) => t).some((t) =>
      balls.slice(t * h, t * h + h).every((v) => v === balls[t * h]),
    );
    if (!sorted) return layer;
    drawRejected("position: a tube dealt already sorted");
  }
}
