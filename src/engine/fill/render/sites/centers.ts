/**
 * Each center's clue (`at: center`, Galaxies' dot): a disc a quarter of a
 * tile across its radius, at the middle of the square, the edge or the corner
 * it names, white at its kind's least value and black at any other, its rim
 * red where it breaks; ringed in the drag's color where a drag from a square
 * may aim at it, thicker where it picked it; haloed in the hint's outline
 * color where a step reasons from it. A disc lies over the tiles round it and the hint's
 * marks on them, so it is drawn after both: where its own look moved, where
 * a tile under it repainted, or where a mark, drawn every frame, lies on a
 * cell under it.
 */

import { COL_ERROR, COL_HINT_OUTLINE } from "../../../color/roles.ts";
import type { GameDrawing } from "../../../contract/game.ts";
import type { Point } from "../../../contract/types.ts";
import { RING_PICKED } from "../../aim-drag.ts";
import { spaceOf } from "../../board.ts";
import { listOf } from "../../clues.ts";
import { CENTER } from "../../marks.ts";
import { marksSort } from "../../solving.ts";
import { COL_INK, type FillPalette } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const centers: FillSite = {
  on: (cx) => cx.centered,
  paint({ dr, ds, cx, lay, state: b, ui, errors, tiles, hint }) {
    const broken = errors.centerErrors;
    const { centerKinds, module, pal } = cx;
    const ts = ds.tileSize;
    const sp = spaceOf(module, b);
    const r = Math.floor(ts / 4);
    // Each clue's ring, by the center it sits at.
    const ringAt = new Map<number, number>();
    const aimed = cx.aimClues === null ? null : listOf(b.dealt, cx.aimClues).at;
    for (const [q, ring] of cx.aims?.ringsOf(b, ui) ?? [])
      if (aimed !== null) ringAt.set(aimed[q], ring);
    // A center's place on the half grid, in halves of a tile from the board's
    // corner: a square's middle is odd both ways.
    const across = 2 * b.w - 1;
    // The clues a step reasons from, haloed.
    const reasoned = new Set(
      (marksSort(module, "center") ? hint.marks.of("outline", CENTER) : []).map(
        ({ x, y }) => (y - 1) * across + x - 1,
      ),
    );
    const halo = Math.max(2, Math.floor(ts / 12));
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
      const ring = ringAt.get(p) ?? 0;
      const haloed = reasoned.has(p);
      const key =
        kind === null
          ? 0
          : 1 | (err ? 2 : 0) | (light ? 4 : 0) | (ring << 3) | (haloed ? 32 : 0);
      const under = sp.centerCells[p].map((c) => tiles[c]);
      const touched = under.some((t) => t !== null && (t.changed || t.hk !== 0));
      if (!ds.centers.changed(p, key) && !touched) continue;
      if (kind === null) continue;
      const at = {
        x: lay.coord(((p % across) + 1) / 2, ts),
        y: lay.coord((Math.floor(p / across) + 1) / 2, ts),
      };
      paintCenter(dr, pal, at, { r, halo }, { err, light, ring, haloed });
    }
  },
};

/** One center's clue at `at`, a disc of radius `r`: haloed `halo` wider
 * where a step reasons from it, light at its kind's least value, its rim red
 * where it breaks, and ringed as a drag aims at it. */
function paintCenter(
  dr: GameDrawing,
  pal: FillPalette,
  at: Point,
  { r, halo }: { readonly r: number; readonly halo: number },
  look: {
    readonly err: boolean;
    readonly light: boolean;
    readonly ring: number;
    readonly haloed: boolean;
  },
): void {
  const { err, light, ring, haloed } = look;
  // A filled halo with the disc drawn back over it: a stroke is a
  // hairline however many are stacked.
  if (haloed) dr.drawCircle(at, r + halo, COL_HINT_OUTLINE, COL_HINT_OUTLINE);
  dr.drawCircle(
    at,
    r,
    light ? pal.COL_DOT_LIGHT : pal.COL_DOT,
    err ? COL_ERROR : COL_INK,
  );
  // The ring stays inside the squares round the clue, whose tiles
  // repaint as it comes and goes (`layers/aims.ts`).
  const width = ring === RING_PICKED ? 3 : ring === 0 ? 0 : 1;
  for (let k = 0; k < width; k++) dr.drawCircle(at, r + 2 + k, -1, pal.COL_DRAG);
  const out = Math.max(r + 2 + width, haloed ? r + halo : 0);
  dr.drawUpdate({ x: at.x - out, y: at.y - out, w: 2 * out + 1, h: 2 * out + 1 });
}
