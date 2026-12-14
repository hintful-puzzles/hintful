/**
 * A board probed by rows (`row-probe.ts`) as it is drawn: the row being
 * written in a band above the grid, a square over each of the grid's columns,
 * and past them the button that submits it. The grid is drawn below the band
 * by the renderer any fill board has.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../../color/roles.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline, glyphFont } from "../../render/draw.ts";
import { shiftedDrawing } from "../../render/shifted.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { type Clues, type FillBoard, spaceOf } from "../board.ts";
import { boardGlyphs } from "../glyphs.ts";
import type { FillDrawState, FillRender } from "../render.ts";
import { COL_CELL, COL_GRID, COL_INK } from "./palette.ts";
import type { FillRenderModule } from "./setup.ts";

/** Where a press lands on such a board: a square of the row, the submit
 * button, or the grid below, at the point the grid is aimed at. */
export type RowPress =
  | { readonly slot: number }
  | { readonly submit: true }
  | { readonly grid: Point }
  | null;

interface RowDrawState extends FillDrawState {
  /** The row above the grid, a key a square and one for the button. */
  readonly rows: TileCache;
}

export interface RowRender<C> extends FillRender<C> {
  rowPress(board: FillBoard<C>, ds: FillDrawState, p: Point): RowPress;
}

/** The band's height at tile size `ts`: the row, and a quarter of a tile
 * above and below it. */
const bandOf = (ts: number): number => ts + 2 * Math.floor(ts / 4);
/** The space between the last square and the button. */
const gapOf = (ts: number): number => Math.floor(ts / 4);

export function rowRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  grid: FillRender<C>,
): RowRender<C> {
  const squareOf = (b: FillBoard<C>, ts: number, x: number): Rect => ({
    x: grid.origin(ts, b) + x * ts + (x === b.w ? gapOf(ts) : 0),
    y: gapOf(ts),
    w: ts,
    h: ts,
  });
  const within = (p: Point, r: Rect): boolean =>
    p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

  return {
    ...grid,
    computeSize: (p, size) => {
      const inner = grid.computeSize(p, size);
      return { w: inner.w + size + gapOf(size), h: inner.h + bandOf(size) };
    },
    newDrawState: (b, ts) =>
      Object.assign(grid.newDrawState(b, ts), { rows: new TileCache(b.w + 1) }),
    rowPress(b, ds, p) {
      const ts = ds.tileSize;
      if (p.y >= bandOf(ts)) return { grid: { x: p.x, y: p.y - bandOf(ts) } };
      for (let x = 0; x <= b.w; x++)
        if (within(p, squareOf(b, ts, x)))
          return x < b.w ? { slot: x } : { submit: true };
      return null;
    },
    redraw(dr, ds, frame) {
      const { rows } = ds as RowDrawState;
      const { state: b, ui } = frame;
      const ts = ds.tileSize;
      const first = rows.firstFrame();
      if (first) {
        const inner = grid.computeSize(
          { w: b.w, h: b.h, diff: 0, sizes: sizesOf(b) },
          ts,
        );
        const band = { x: 0, y: 0, w: inner.w + ts + gapOf(ts), h: bandOf(ts) };
        const right = { x: inner.w, y: band.h, w: ts + gapOf(ts), h: inner.h };
        for (const r of [band, right]) {
          dr.drawRect(r, COL_BACKGROUND);
          dr.drawUpdate(r);
        }
      }
      grid.redraw(shiftedDrawing(dr, bandOf(ts)), ds, frame);
      const { draw } = boardGlyphs(module, spaceOf(module, b), b.dealt);
      const cursor = ui.cursor.visible && ui.pencilMode !== true ? ui.cursor.x : -1;
      for (let x = 0; x <= b.w; x++) {
        const v = x < b.w ? (ui.entries?.[x] ?? 0) : ui.ready ? 1 : 0;
        const held = x < b.w && ui.holds?.[x] === true;
        const key = v * 4 + (held ? 2 : 0) + (cursor === x ? 1 : 0);
        if (!rows.changed(x, key) && !first) continue;
        const r = squareOf(b, ts, x);
        // The square, its frame, and the hold bar below it.
        // No wider than the square's own frame: the next one shares its edge.
        const clear = { x: r.x, y: r.y, w: r.w + 1, h: r.h + gapOf(ts) };
        dr.drawRect(clear, COL_BACKGROUND);
        const center = { x: r.x + (ts >> 1), y: r.y + (ts >> 1) };
        if (x < b.w) {
          dr.drawRect({ x: r.x, y: r.y, w: ts + 1, h: ts + 1 }, COL_GRID);
          dr.drawRect({ x: r.x + 1, y: r.y + 1, w: ts - 1, h: ts - 1 }, COL_CELL);
          if (v !== 0)
            dr.drawText(center, glyphFont(Math.floor((ts * 3) / 5)), COL_INK, draw(v));
          if (held)
            dr.drawRect(
              { x: r.x + 2, y: r.y + ts + 2, w: ts - 3, h: Math.max(2, ts >> 4) },
              COL_INK,
            );
        } else {
          // The button: a tick in a ring, faint until the row can go.
          const ink = v === 0 ? COL_GRID : COL_INK;
          const thick = Math.max(2, ts >> 4);
          dr.drawCircle(center, Math.floor(ts * 0.4), COL_CELL, ink);
          const s = Math.floor(ts / 6);
          const from = { x: center.x - s, y: center.y };
          const low = { x: center.x - (s >> 2), y: center.y + s - (s >> 2) };
          dr.drawLine(from, low, ink, thick);
          dr.drawLine(low, { x: center.x + s, y: center.y - s }, ink, thick);
        }
        if (cursor === x)
          drawThickRectOutline(dr, r.x, r.y, ts, ts, Math.max(2, ts >> 4), COL_CURSOR);
        dr.drawUpdate(clear);
      }
    },
  };
}

/** The sizes a board's params gave, which its clues hold among them. */
const sizesOf = <C>(b: FillBoard<C>): Readonly<Record<string, number>> =>
  b.dealt as Readonly<Record<string, number>>;
