/**
 * The button of a board that is checked (`check.ts`), in the top left corner
 * of its rim while the check is offered, and framed where the cursor is on it.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../../../color/roles.ts";
import { drawThickRectOutline } from "../../../render/draw.ts";
import { offersCheck } from "../../check.ts";
import { COL_INK } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const checkButton: FillSite = {
  on: (cx) => cx.play.check === true,
  paint({ dr, ds, cx, lay, state, ui }) {
    const offered = offersCheck(cx.module, state);
    const cursor = ui.cursor.visible && ui.cursor.x === -1 && ui.cursor.y === -1;
    if (!ds.check.changed(0, (offered ? 1 : 0) | (cursor ? 2 : 0))) return;
    const ts = ds.tileSize;
    const box = { x: lay.coord(-1, ts), y: lay.coord(-1, ts), w: ts, h: ts };
    dr.drawRect(box, COL_BACKGROUND);
    if (offered) {
      const center = { x: box.x + (ts >> 1), y: box.y + (ts >> 1) };
      dr.drawCircle(center, Math.floor(ts * 0.35), cx.pal.COL_CHECK, COL_INK);
      if (cursor) {
        const thick = Math.max(2, Math.floor(ts / 16));
        drawThickRectOutline(dr, box.x, box.y, ts, ts, thick, COL_CURSOR);
      }
    }
    dr.drawUpdate(box);
  },
};
