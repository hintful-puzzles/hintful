/** The boxes beneath the board (`play.boxes`): a slot's boxes empty until a
 * piece of line fills it, then its letters in the slot's color, which the
 * piece wears on the board (`record-boxes.ts`). */

import { COL_BACKGROUND } from "../../../color/roles.ts";
import { CHAIN_COLORS } from "../../../mechanics/line-chains.ts";
import { glyphFont } from "../../../render/draw.ts";
import { type FieldClue, listOf } from "../../board.ts";
import { BOXES_HEIGHT, boxesLayout, slotLengths } from "../../record-boxes.ts";
import { chainsOf } from "../layers/chains.ts";
import { COL_CELL, COL_GRID } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const boxes: FillSite = {
  on: (cx) => cx.boxed !== null,
  paint({ dr, ds, cx, lay, shown }) {
    const boxed = cx.boxed;
    if (boxed === null) return;
    const slots = chainsOf(cx, shown)?.slots ?? [];
    const letters = listOf(shown.dealt, boxed.letters);
    const words = slots.map(({ filled }) =>
      (filled ?? [])
        .map((c) => cx.numberText(boxed.letters, letters.v[letters.byAt[c]]))
        .join(""),
    );
    const key = words.join(",");
    if (ds.boxes.shown === key) return;
    ds.boxes.shown = key;
    const ts = ds.tileSize;
    const { x, y } = cx.metrics.beneathAt(ts, lay.f.depth, shown.h);
    const across = shown.w * ts;
    // Down to the canvas's foot: the board's margin is beneath it too.
    const area = { x, y, w: across, h: Math.ceil(BOXES_HEIGHT * ts) };
    dr.drawRect(area, COL_BACKGROUND);
    const lengths = slotLengths(
      shown.dealt[boxed.lengths as keyof typeof shown.dealt] as unknown as FieldClue,
    );
    const { box, at } = boxesLayout(lengths, across, ts, x, y);
    lengths.forEach((length, s) => {
      const color = s % CHAIN_COLORS;
      for (let k = 0; k < length; k++) {
        const left = at[s].x + k * box;
        const top = at[s].y;
        dr.drawRect({ x: left, y: top, w: box, h: box }, COL_GRID);
        dr.drawRect(
          { x: left + 1, y: top + 1, w: box - 2, h: box - 2 },
          words[s] === "" ? COL_CELL : cx.pal.COL_CHAIN + color,
        );
        if (words[s] !== "")
          dr.drawText(
            { x: left + box / 2, y: top + box / 2 },
            glyphFont(Math.floor(box * 0.6)),
            cx.pal.COL_CHAIN_TEXT + color,
            words[s][k],
          );
      }
    });
    dr.drawUpdate(area);
  },
};
