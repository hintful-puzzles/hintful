/** The extras' own drawing (`extra.ts`): what one draws over the gaps between
 * the squares, the rings of what a step asks of one, and what one draws beneath the board. */

import type { FillSite } from "./site.ts";

export const extrasOverGaps: FillSite = {
  on: (cx) => cx.extras.some(({ drawn }) => drawn.overGaps !== undefined),
  paint(f) {
    for (const { drawn } of f.cx.extras) {
      const tiles = f.ds.overGaps.get(drawn);
      if (tiles !== undefined) drawn.overGaps?.paint(f, tiles);
    }
  },
};

export const extrasBeneath: FillSite = {
  on: (cx) => cx.extras.some(({ drawn }) => drawn.beneath !== undefined),
  paint(f) {
    for (const { drawn } of f.cx.extras) drawn.beneath?.paint(f);
  },
};

export const extrasRings: FillSite = {
  on: (cx) => cx.extras.some(({ drawn }) => drawn.rings !== undefined),
  paint(f) {
    for (const { drawn } of f.cx.extras) drawn.rings?.(f);
  },
};
