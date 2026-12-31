/** The boxes beneath the board (`play.boxes`): a slot's boxes empty until a
 * piece of line fills it, then its letters in the slot's color, which the
 * piece wears on the board (`record-boxes.ts`). */

import { COL_BACKGROUND, COL_ERROR } from "../../../color/roles.ts";
import { CHAIN_COLORS } from "../../../mechanics/line-chains.ts";
import { glyphFont } from "../../../render/draw.ts";
import { type FieldClue, listOf } from "../../board.ts";
import {
  BOXES_HEIGHT,
  boxesLayout,
  lengthFields,
  slotLengths,
} from "../../record-boxes.ts";
import { chainsOf } from "../layers/chains.ts";
import { COL_CELL, COL_GRID } from "../palette.ts";
import type { FillSite } from "./site.ts";

export const boxes: FillSite = {
  on: (cx) => cx.boxed !== null,
  paint({ dr, ds, cx, lay, shown, errors }) {
    const boxed = cx.boxed;
    if (boxed === null) return;
    const slots = chainsOf(cx, shown)?.slots ?? [];
    const letters = listOf(shown.dealt, boxed.letters);
    const words = slots.map(({ filled }) =>
      (filled ?? [])
        .map((c) => cx.numberText(boxed.letters, letters.v[letters.byAt[c]]))
        .join(""),
    );
    const listed = shown.dealt[
      boxed.lengths as keyof typeof shown.dealt
    ] as unknown as FieldClue;
    // A broken length's boxes are drawn in error.
    const [len] = lengthFields(listed);
    const broken = new Set([...errors.recordErrors].map((k) => len[k]));
    const key = `${words.join(",")};${[...broken].sort().join(",")}`;
    if (ds.beneath.shown === key) return;
    ds.beneath.shown = key;
    const ts = ds.tileSize;
    const { x, y } = cx.metrics.beneathAt(ts, lay.f.depth, shown.h);
    const across = shown.w * ts;
    // Down to the canvas's foot: the board's margin is beneath it too.
    const area = { x, y, w: across, h: Math.ceil(BOXES_HEIGHT * ts) };
    dr.drawRect(area, COL_BACKGROUND);
    const lengths = slotLengths(listed);
    const { box, at } = boxesLayout(lengths, across, ts, x, y);
    // A broken length's border is thick enough to read as red at a glance.
    const thick = Math.max(2, Math.floor(box / 12));
    lengths.forEach((length, s) => {
      const color = s % CHAIN_COLORS;
      const edge = broken.has(length) ? thick : 1;
      for (let k = 0; k < length; k++) {
        const left = at[s].x + k * box;
        const top = at[s].y;
        dr.drawRect(
          { x: left, y: top, w: box, h: box },
          broken.has(length) ? COL_ERROR : COL_GRID,
        );
        dr.drawRect(
          { x: left + edge, y: top + edge, w: box - 2 * edge, h: box - 2 * edge },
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
