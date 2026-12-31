/** The row of counts beneath the board (`play.counts`): each record its
 * value's piece and its count, read in the player's style, the count red
 * where the rules break it and gray where its value is all placed. */

import { COL_BACKGROUND, COL_ERROR } from "../../color/roles.ts";
import type { Rect } from "../../contract/types.ts";
import { glyphFont } from "../../render/draw.ts";
import { COL_INK } from "../render/palette.ts";
import type { SiteFrame } from "../render/sites/site.ts";
import {
  type CountedKind,
  countBoxes,
  countRecords,
  countStyleOf,
  countsAcross,
  countsLayout,
  countText,
} from "./counts.ts";

/** A record's value as its glyph, in the middle of where its piece would be. */
function paintGlyph(dr: SiteFrame["dr"], piece: Rect, glyph: string): void {
  const middle = {
    x: piece.x + Math.floor(piece.w / 2),
    y: piece.y + Math.floor(piece.h / 2),
  };
  dr.drawText(middle, glyphFont(Math.floor((piece.h * 3) / 4)), COL_INK, glyph);
}

export function paintCounts(
  { dr, ds, cx, lay, state: b, ui, errors }: SiteFrame,
  counted: CountedKind,
): void {
  const records = countRecords(b, counted);
  const { recordErrors: countErrors } = errors;
  // A board of numbers draws a record's piece where its values are drawn
  // as pictures, and its glyph otherwise.
  const pieces = !cx.typed || cx.pictured(ui);
  const style = countStyleOf(cx.play, ui);
  const texts = records.map((r) => countText(style, r));
  const done = records.map((r) => r.placed === r.count);
  const key = `${pieces}|${style}|${records
    .map(
      (r, i) =>
        `${r.value}:${texts[i]}:${countErrors.has(i) ? 1 : 0}:${done[i] ? 1 : 0}`,
    )
    .join(",")}`;
  if (ds.beneath.shown === key) return;
  ds.beneath.shown = key;
  const ts = ds.tileSize;
  const { x, y } = cx.metrics.beneathAt(ts, lay.f.depth, b.h);
  const across = countsAcross(b.w);
  const area = { x, y, w: Math.ceil(across * ts), h: ts };
  dr.drawRect(area, COL_BACKGROUND);
  const row = countsLayout(records, across);
  const font = Math.max(1, Math.floor(row.font(style) * ts));
  const glyph = cx.glyphOf(b);
  // The palette has a done gray on a board of numbers alone.
  const gray = cx.typed ? cx.pal.COL_DONE : COL_INK;
  for (const [i, r] of records.entries()) {
    const { piece, count } = countBoxes(row, x, y, i, ts);
    const placed = pieces ? cx.pal.byValue.get(r.value) : undefined;
    if (placed !== undefined) placed.painter.paint(dr, piece, placed.slot, false);
    else paintGlyph(dr, piece, glyph(r.value));
    dr.drawText(
      { x: count.x, y: count.y + Math.floor(ts / 2) },
      { ...glyphFont(font), align: "left" },
      countErrors.has(i) ? COL_ERROR : done[i] ? gray : COL_INK,
      texts[i],
    );
  }
  dr.drawUpdate(area);
}
