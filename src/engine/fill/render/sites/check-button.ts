/**
 * The button of a board that is checked (`check.ts`), in the top left corner
 * of its rim while the check is offered, and framed where the cursor is on it.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../../../color/roles.ts";
import { CELL } from "../../../contract/hint-words.ts";
import { drawThickRectOutline } from "../../../render/draw.ts";
import { NOTHING_TO_CLEAR } from "../../../render/ring.ts";
import { offersCheck } from "../../probe/check.ts";
import { COL_INK } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const checkButton: FillSite = {
  on: (cx) => cx.play.check !== undefined,
  paint({ dr, ds, cx, lay, state, ui, hint }) {
    const offered = offersCheck(cx.module, state);
    const cursor = ui.cursor.visible && ui.cursor.x === -1 && ui.cursor.y === -1;
    const rung = hint.marks.of("ring", CELL).some((c) => c.x === -1 && c.y === -1);
    const key = (offered ? 1 : 0) | (cursor ? 2 : 0) | (rung ? 4 : 0);
    if (!ds.check.changed(0, key)) return;
    const ts = ds.tileSize;
    const box = { x: lay.coord(-1, ts), y: lay.coord(-1, ts), w: ts, h: ts };
    dr.drawRect(box, COL_BACKGROUND);
    if (offered) {
      const center = { x: box.x + (ts >> 1), y: box.y + (ts >> 1) };
      dr.drawCircle(center, Math.floor(ts * 0.35), cx.pal.COL_CHECK, COL_INK);
      // Round the button, a step's ring where it asks for the check.
      if (rung) dr.drawRing(box, NOTHING_TO_CLEAR, Math.max(2, Math.floor(ts / 16)));
      if (cursor) {
        const thick = Math.max(2, Math.floor(ts / 16));
        drawThickRectOutline(dr, { ...box, w: ts, h: ts }, thick, COL_CURSOR);
      }
    }
    dr.drawUpdate(box);
  },
};
