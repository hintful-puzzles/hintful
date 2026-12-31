/** The band of every value beneath the board (`play.band`): each value's
 * text, gray once a square holds it, red where more than one does, framed
 * where its squares are spotlit, and struck where the square in focus rules
 * it out. A placed value is not struck, as a
 * list's record is: a strike through a set's `_` reads as another glyph, and
 * the band's strike is what the square in focus rules out. */

import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
} from "../../color/roles.ts";
import type { DrawTextOptions, Rect } from "../../contract/types.ts";
import { drawBoxCorners } from "../../render/draw.ts";
import { drawMarkSides, MARK_ALL } from "../../render/hint-mark.ts";
import { textBox } from "../../render/ring.ts";
import { COL_INK } from "../render/palette.ts";
import type { SiteFrame } from "../render/sites/site.ts";
import { bandUi, canHold, placedCounts } from "./band.ts";
import type { BandLaid } from "./extra.ts";

/** A value's state: placed, red, spotlit, ruled out of the square in
 * focus. */
const PLACED = 1;
const BROKEN = 2;
const SPOTLIT = 4;
const RULED = 8;
const CURSOR = 16;
const HINTED = 32;

/** The state of each of `values`. */
function statesOf(
  { ds, state: b, ui }: SiteFrame,
  values: readonly number[],
): readonly number[] {
  const { spotlit, focus = -1, at: cursor } = bandUi.peek(ui);
  const open = focus >= 0 && b.values[focus] === 0;
  // What the hint's step strikes from any square and the square still
  // holds, packed by the hint pass before the sites paint: a strike made is
  // no longer shown.
  let hinted = 0;
  for (const [c, m] of ds.struck.struck.entries()) hinted |= m & (b.pencil?.[c] ?? 0);
  return placedCounts(b, values).map(
    (n, k) =>
      (n > 1 ? BROKEN : n === 1 ? PLACED : 0) |
      (values[k] === spotlit ? SPOTLIT : 0) |
      (open && !canHold(b, focus, values[k]) ? RULED : 0) |
      (k === cursor ? CURSOR : 0) |
      (hinted & (1 << values[k]) ? HINTED : 0),
  );
}

export function paintBand(
  f: SiteFrame,
  { values, texts, area, pixels }: BandLaid,
): void {
  const { dr, ds } = f;
  const states = statesOf(f, values);
  const key = states.join(",");
  if (ds.beneath.shown === key) return;
  ds.beneath.shown = key;
  dr.drawRect(area, COL_BACKGROUND);
  for (const [k, at] of pixels.origins.entries())
    paintValue(f, states[k], { text: texts[k], at, font: pixels.font });
  dr.drawUpdate(area);
}

/** A value's text as the band lays it. */
interface Written {
  readonly text: string;
  /** Its baseline's start and its width. */
  readonly at: BandLaid["pixels"]["origins"][number];
  readonly font: number;
}

function paintValue(
  { dr, ds, cx }: SiteFrame,
  s: number,
  { text, at: o, font }: Written,
): void {
  const opts: DrawTextOptions = {
    align: "left",
    baseline: "alphabetic",
    fontType: "fixed",
    size: font,
  };
  const pad = Math.max(2, Math.round(font * 0.15));
  const box: Rect = {
    x: o.x - pad,
    y: Math.round(o.y - font * 0.85),
    w: o.w + 2 * pad,
    h: Math.round(font * 1.1),
  };
  const thick = Math.max(2, Math.round(font / 8));
  // The value spotlit is framed in the second color, as a list's record
  // a hint reasons from is.
  if (s & SPOTLIT)
    drawMarkSides(dr, { box, outer: thick, inner: 0 }, MARK_ALL, COL_HINT_OUTLINE);
  // The keyboard cursor, as the board's: corners, at the value's box,
  // which the band's area holds.
  if (s & CURSOR) drawBoxCorners(dr, box, COL_CURSOR, Math.max(1, ds.tileSize >> 4));
  const ink = s & BROKEN ? COL_ERROR : s & PLACED ? cx.pal.COL_DONE : COL_INK;
  dr.drawText(o, opts, ink, text);
  // A value the hint's step strikes is crossed out from corner to corner
  // in its own ink, as every strike is (docs/hints-marks.md): a strike no
  // letters' halves make is read here.
  if (s & HINTED) paintCross(dr, textBox(o, opts, text), ink, thick);
  // Struck through the letters' middle, in the player's ink: a mark
  // they made, as a note is.
  if (s & RULED) {
    const y = Math.round(o.y - font * 0.35);
    const w = Math.max(2, Math.round(font / 10));
    dr.drawLine({ x: box.x, y }, { x: box.x + box.w, y }, cx.pal.COL_ENTRY, w);
  }
}

/** A cross from corner to corner of `t`. */
function paintCross(dr: SiteFrame["dr"], t: Rect, ink: number, w: number): void {
  dr.drawLine({ x: t.x, y: t.y }, { x: t.x + t.w, y: t.y + t.h }, ink, w);
  dr.drawLine({ x: t.x, y: t.y + t.h }, { x: t.x + t.w, y: t.y }, ink, w);
}
