/**
 * The ring round each arrow a step asks for (`play.links` aimed at a clue at
 * a center), with the arrow inside it: the square it stands in is all of
 * it, as a cell's ring is.
 */

import { NOTHING_TO_CLEAR } from "../../../render/ring.ts";
import { aimStep, drawAim } from "../layers/aims.ts";
import type { FillSite } from "./site.ts";

export const aimRings: FillSite = {
  on: (cx) => cx.aimClues !== null,
  paint({ dr, ds, lay, state, hint }) {
    const ts = ds.tileSize;
    const { w } = state;
    for (const { cell, to } of hint.askedAims) {
      const [x, y] = [cell % w, Math.floor(cell / w)];
      const band = lay.markBand(ts, [x, y, 0], null);
      dr.drawRing(band.box, NOTHING_TO_CLEAR, Math.max(2, band.outer + band.inner), {
        room: band.box,
        inside: (ink) =>
          drawAim(
            dr,
            ts,
            lay.coord(x, ts),
            lay.coord(y, ts),
            aimStep(w, cell, to),
            ink,
          ),
      });
    }
  },
};
