/**
 * Each center's clue (`at: center`, Galaxies' dot): a disc a quarter of a
 * tile across its radius, at the middle of the square, the edge or the corner
 * it names, white at its kind's least value and black at any other, its rim
 * red where it breaks. A disc lies over the tiles round it and the hint's
 * marks on them, so it is drawn after both: where its own look moved, where
 * a tile under it repainted, or where a mark, drawn every frame, lies on a
 * cell under it.
 */

import { COL_ERROR } from "../../../color/roles.ts";
import { listOf, spaceOf } from "../../board.ts";
import { COL_INK } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const centers: FillSite = {
  on: (cx) => cx.centered,
  paint({ dr, ds, cx, lay, state: b, errors, tiles }) {
    const broken = errors.centerErrors;
    const { centerKinds, module, pal } = cx;
    const ts = ds.tileSize;
    const sp = spaceOf(module, b);
    const r = Math.floor(ts / 4);
    // A center's place on the half grid, in halves of a tile from the board's
    // corner: a square's middle is odd both ways.
    const across = 2 * b.w - 1;
    const valueAt = new Int16Array(sp.centers.length);
    const kindAt = new Int8Array(sp.centers.length);
    centerKinds.forEach((kind, i) => {
      const list = listOf(b.dealt, kind);
      list.at.forEach((p, k) => {
        valueAt[p] = list.v[k];
        kindAt[p] = i + 1;
      });
    });
    for (const p of sp.centers) {
      const kind = kindAt[p] === 0 ? null : centerKinds[kindAt[p] - 1];
      const err = broken.has(p);
      const light = kind !== null && valueAt[p] === (module.deal?.least?.[kind] ?? 0);
      const key = kind === null ? 0 : 1 | (err ? 2 : 0) | (light ? 4 : 0);
      const under = sp.centerCells[p].map((c) => tiles[c]);
      const touched = under.some((t) => t !== null && (t.changed || t.hk !== 0));
      if (!ds.centers.changed(p, key) && !touched) continue;
      if (kind === null) continue;
      const at = {
        x: lay.coord(((p % across) + 1) / 2, ts),
        y: lay.coord((Math.floor(p / across) + 1) / 2, ts),
      };
      dr.drawCircle(
        at,
        r,
        light ? pal.COL_DOT_LIGHT : pal.COL_DOT,
        err ? COL_ERROR : COL_INK,
      );
      dr.drawUpdate({ x: at.x - r, y: at.y - r, w: 2 * r + 1, h: 2 * r + 1 });
    }
  },
};
