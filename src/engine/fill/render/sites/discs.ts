/**
 * Each clue on a disc two thirds of a tile across where grid lines cross, a
 * corner or a point, its rim and text red where it breaks, and at a point
 * in the hint's outline color where a step reasons from it. A disc lies
 * over the tiles round it and the hint's marks on them, so it is drawn
 * after both: where its own look moved, where a tile under it repainted, or
 * where a mark, drawn every frame, lies on a cell under it.
 */

import { COL_ERROR, COL_HINT_OUTLINE } from "../../../color/roles.ts";
import { glyphFont } from "../../../render/draw.ts";
import { spaceOf } from "../../board.ts";
import {
  discCells,
  discClueAt,
  discPoint,
  discRange,
  signedText,
} from "../../discs.ts";
import { POINT } from "../../marks.ts";
import { marksSort } from "../../solving.ts";
import { COL_INK } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const discs: FillSite = {
  on: (cx) => cx.disced,
  paint({ dr, ds, cx, lay, state: b, errors, tiles, hint }) {
    const broken = errors.discErrors;
    const { discKinds, discPlace, module, play } = cx;
    const ts = ds.tileSize;
    const { w } = b;
    const sp = spaceOf(module, b);
    const r = Math.floor(ts / 3);
    // The clues a step reasons from, by their place on the grid.
    const reasoned = new Set(
      (marksSort(module, "point") ? hint.marks.of("outline", POINT) : []).map(
        ({ x, y }) => y * (w + 1) + x,
      ),
    );
    for (const k of sp[discPlace]) {
      const clue = discClueAt(discKinds, b, k);
      const err = broken.has(k);
      const { x, y } = discPoint(w, discPlace, k);
      const lit = reasoned.has(y * (w + 1) + x);
      const key =
        clue === null
          ? 0
          : 1 |
            (err ? 2 : 0) |
            (lit ? 4 : 0) |
            (discKinds.indexOf(clue.kind) << 3) |
            (clue.v << 8);
      const under = discCells(sp, discPlace, k).map((c) => tiles[c]);
      const touched = under.some((t) => t !== null && (t.changed || t.hk !== 0));
      if (!ds.discs.changed(k, key) && !touched && !(lit && clue === null)) continue;
      if (clue === null) {
        // A point's mark is its disc's color, so one with none draws nothing.
        if (lit) throw new Error("render: a hint marks a point with no number");
        continue;
      }
      const at = { x: lay.coord(x, ts), y: lay.coord(y, ts) };
      const ink = err ? COL_ERROR : lit ? COL_HINT_OUTLINE : COL_INK;
      dr.drawCircle(at, r, cx.pal.COL_GIVEN, ink);
      const { deal, clueMax } = module;
      if (deal === undefined || clueMax === undefined)
        throw new Error("render: a clue on a disc of a board dealt by no deal");
      const [least, most] = discRange(deal, clueMax, clue.kind, sp, b.dealt);
      const sign = play.signs?.[clue.kind] ?? null;
      const text = signedText(sign, clue.v, least, most);
      // A lone digit has room for half a tile; a number with its sign has not.
      const size = sign === null && text.length === 1 ? Math.floor(ts / 2) : r;
      dr.drawText(at, glyphFont(size), ink, text);
      dr.drawUpdate({ x: at.x - r, y: at.y - r, w: 2 * r + 1, h: 2 * r + 1 });
    }
  },
};
