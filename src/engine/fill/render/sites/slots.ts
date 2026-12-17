/**
 * Each slot's clue, in the margin beyond its line's end: red where the rules
 * break it, gray where the player marks it done, hatched where a step
 * stripes its line, outlined where a step reasons from it and ringed where
 * one asks for it. The raised
 * values of the top row and right column reach in over it. Where the slots
 * are probed (`probe.ts`), one with nothing revealed wears a small frame to
 * press, the one the pointer holds or the cursor is on is lit with its twin,
 * the cursor's wears the cursor's frame, and a wrong check's evidence is drawn
 * in the error color.
 */

import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
} from "../../../color/roles.ts";
import { CELL } from "../../../contract/hint-words.ts";
import type { Rect } from "../../../contract/types.ts";
import { drawThickRectOutline, glyphFont } from "../../../render/draw.ts";
import { hatchPeriod } from "../../../render/hatch.ts";
import { NOTHING_TO_CLEAR } from "../../../render/ring.ts";
import { type Clues, spaceOf } from "../../board.ts";
import { isDone } from "../../done.ts";
import { litWith, probedText } from "../../probe.ts";
import { slotAt, slotClueAt, slotPoint } from "../../slots.ts";
import { COL_GRID, COL_INK } from "../palette.ts";
import { paintRaised } from "../three-d.ts";
import type { FillSite, SiteFrame } from "./site.ts";

export const slots: FillSite = {
  on: (cx) => cx.slotted,
  paint(f) {
    const { ds, cx, state: b, ui, errors, hint } = f;
    const { slotErrors } = errors;
    const { stripedLine, marks } = hint;
    const { w, h } = b;
    const sp = spaceOf(cx.module, b);
    // A step names a slot by the square it lies in, off the grid.
    const outlined = new Set(
      marks.of("outline", CELL).map((c) => slotAt(w, h, c.x, c.y)),
    );
    const { probed } = cx.module;
    const cursor = ui.cursor.visible ? slotAt(w, h, ui.cursor.x, ui.cursor.y) : -1;
    const held = ui.lit ?? cursor;
    const lit = new Set(
      probed === undefined || held < 0 ? [] : litWith(probed, b, held),
    );
    // A wrong check's evidence: the clue the marks would give otherwise.
    const { checked } = b;
    const evidence = new Set(
      probed === undefined || checked === null || checked === "right"
        ? []
        : litWith(probed, b, checked.slot),
    );
    // A step's ring on a slot it asks to be probed.
    const rung = new Set(marks.of("ring", CELL).map((c) => slotAt(w, h, c.x, c.y)));
    const revealed = checked !== null && checked !== "right" && checked.revealed;
    for (const s of sp.slots) {
      const clue = slotClueAt(cx.slotClues, b, s);
      const p = slotPoint(w, h, s);
      // The slot's line, as `stripedLine` numbers it: the rows, then the
      // columns.
      const line = p.y >= 0 && p.y < h ? p.y : h + p.x;
      const err = slotErrors.has(s);
      const done = clue !== null && isDone(b, clue.kind, clue.k);
      const written = clue === null ? null : writtenClue(f, s, clue);
      const key =
        (err ? 1 : 0) |
        (stripedLine === line ? 2 : 0) |
        (done ? 4 : 0) |
        (outlined.has(s) ? 8 : 0) |
        (lit.has(s) ? 16 : 0) |
        (cursor === s ? 32 : 0) |
        (evidence.has(s) ? (revealed ? 64 : 128) : 0) |
        (rung.has(s) ? 256 : 0);
      // A probe writes a slot, and its number goes by the order of probes.
      const chars = Array.from(written ?? "").reduce(
        (n, c) => n * 128 + c.charCodeAt(0),
        0,
      );
      if (!ds.slots.changed(s, key, chars)) continue;
      paintSlot({ f, lit, cursor, probed }, s, p, key, written);
    }
  },
};

/** Slot `s`'s clue as the board writes it: what its probe revealed (`null`
 * for nothing yet), its glyph, or its number. */
function writtenClue<C extends Clues<C>>(
  { cx, state: b }: SiteFrame<C>,
  s: number,
  clue: { readonly kind: keyof C & string; readonly v: number },
): string | null {
  const { probed } = cx.module;
  if (probed?.kind === clue.kind) return probedText(probed, b, s);
  return cx.glyphClues.includes(clue.kind) ? cx.glyphOf(b)(clue.v) : String(clue.v);
}

const inBy = (box: Rect, by: number): Rect => ({
  x: box.x + by,
  y: box.y + by,
  w: box.w - 2 * by,
  h: box.h - 2 * by,
});

/** What every slot of one frame is drawn with. */
interface SlotFrame<C extends Clues<C>> {
  readonly f: SiteFrame<C>;
  readonly lit: ReadonlySet<number>;
  readonly cursor: number;
  readonly probed: SiteFrame<C>["cx"]["module"]["probed"];
}

/** Slot `s`, at `p` off the grid, drawn as its change key `key` says:
 * its wash, hatch and frame, its clue `written` in the error, done or
 * plain ink, or a frame to press, the rings and outlines, and the raised
 * values reaching in over it. */
function paintSlot<C extends Clues<C>>(
  { f, lit, cursor, probed }: SlotFrame<C>,
  s: number,
  p: { readonly x: number; readonly y: number },
  key: number,
  written: string | null,
): void {
  const { dr, ds, cx, lay, state: b, raisedInto } = f;
  const { coord } = lay;
  const ts = ds.tileSize;
  const { w, h } = b;
  const box = { x: coord(p.x, ts), y: coord(p.y, ts), w: ts, h: ts };
  dr.drawRect(box, COL_BACKGROUND);
  const thick = Math.max(2, Math.floor(ts / 16));
  const inset = Math.floor(ts / 8);
  if (lit.has(s))
    dr.drawRect(
      { x: box.x + inset, y: box.y + inset, w: ts - 2 * inset, h: ts - 2 * inset },
      cx.pal.COL_LIT,
    );
  if (key & 2) dr.drawHatch(box, hatchPeriod(ts));
  // The grid's frame runs down the first column of a slot right of the
  // board and along the first row of one below it.
  const frame = ds.parts === null ? COL_GRID : cx.pal.COL_WALL;
  if (p.x === w) dr.drawRect({ x: box.x, y: box.y, w: 1, h: ts }, frame);
  if (p.y === h) dr.drawRect({ x: box.x, y: box.y, w: ts, h: 1 }, frame);
  // A clue the check revealed is written in the error color; one the
  // player had already seen is ringed in it.
  const center = { x: box.x + (ts >> 1), y: box.y + (ts >> 1) };
  if (key & 128) {
    const r = (ts >> 1) - inset;
    dr.drawCircle(center, r, COL_ERROR, COL_ERROR);
    const within = lit.has(s) ? cx.pal.COL_LIT : COL_BACKGROUND;
    dr.drawCircle(center, r - thick, within, COL_ERROR);
  }
  if (written !== null)
    dr.drawText(
      center,
      glyphFont(Math.floor(ts / 2)),
      key & (1 | 64) ? COL_ERROR : key & 4 ? cx.pal.COL_DONE : COL_INK,
      written,
    );
  else if (probed !== undefined)
    drawThickRectOutline(dr, inBy(box, 3 * inset), 1, COL_GRID);
  if (key & 256) dr.drawRing(box, NOTHING_TO_CLEAR, thick);
  if (cursor === s) drawThickRectOutline(dr, box, thick, COL_CURSOR);
  if (key & 8) {
    drawThickRectOutline(dr, box, thick, COL_HINT_OUTLINE);
  }
  const raised = raisedInto(p.x, p.y);
  if (raised.length > 0) {
    dr.clip(box);
    for (const r of raised) paintRaised(cx, lay.f.top, dr, r.tile, r, cx.glyphOf(b));
    dr.unclip();
  }
  dr.drawUpdate(box);
}
