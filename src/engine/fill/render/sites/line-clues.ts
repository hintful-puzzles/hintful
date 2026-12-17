/** Each line's clue past its end, red where its line breaks it and hatched
 * where a step stripes its line. Where lines leave the board, the clue is in
 * the margin across from its axis's exits. */

import { COL_BACKGROUND, COL_ERROR } from "../../../color/roles.ts";
import { hatchPeriod } from "../../../render/hatch.ts";
import { clueAt } from "../../../solve/describe-runtime.ts";
import type { ClueKind } from "../../board.ts";
import { type FillBoard, listOf } from "../../board.ts";
import { COL_INK } from "../palette.ts";
import type { FillSite } from "./site.ts";

/** The clue of line `k`, the first of the line clue kinds it has, or
 * `-1`. */
const lineClue = (lineClues: readonly ClueKind[], b: FillBoard, k: number): number => {
  for (const kind of lineClues) {
    const v = clueAt(listOf(b.dealt, kind), k);
    if (v >= 0) return v;
  }
  return -1;
};

export const lineClues: FillSite = {
  on: (cx) => cx.lineClues.length > 0,
  paint({ dr, ds, cx, lay, state, errors, hint }) {
    const { lineErrors } = errors;
    const { stripedLine } = hint;
    const { coord } = lay;
    const ts = ds.tileSize;
    const { w, h } = state;
    const end = lay.m.end(ts);
    const size = Math.floor(ts / 2);
    for (let k = 0; k < w + h; k++) {
      const v = lineClue(cx.lineClues, state, k);
      const hatched = stripedLine === k;
      const err = lineErrors.has(k);
      const key = (err ? 1 : 0) | (hatched ? 2 : 0);
      if (!ds.clues.changed(k, key)) continue;
      const row = k < h;
      // Before the line's start where its exits are past its end.
      const before = row ? cx.ends?.rows === 4 : cx.ends?.columns === 2;
      const at = before ? coord(0, ts) - end : coord(row ? w : h, ts) + 1;
      const box = row
        ? { x: at, y: coord(k, ts), w: end - 1, h: ts }
        : { x: coord(k - h, ts), y: at, w: ts, h: end - 1 };
      dr.drawRect(box, COL_BACKGROUND);
      if (hatched) dr.drawHatch(box, hatchPeriod(ts));
      if (v >= 0) {
        // Past the end it hugs the far edge of its margin, which may be
        // narrow; in a whole tile's margin it sits in the middle.
        const half = Math.floor(ts / 2);
        const centered = cx.ends !== null;
        const middle = { x: box.x + half, y: box.y + half };
        dr.drawText(
          centered
            ? middle
            : row
              ? { x: coord(w + 1, ts), y: middle.y }
              : { x: middle.x, y: coord(h + 1, ts) },
          {
            align: row && !centered ? "right" : "center",
            baseline: row || centered ? "mathematical" : "alphabetic",
            fontType: "variable",
            size,
          },
          err ? COL_ERROR : COL_INK,
          String(v),
        );
      }
      dr.drawUpdate(box);
    }
  },
};
