/**
 * A board probed by rows (`row-probe.ts`) as it is drawn: a row for each the
 * board takes, stacked above the grid, a square over each of the grid's
 * columns. A row written is its values and its score (`play.pegs`); the row
 * being written is squares to write in, with the button that submits it past
 * them; a row still to come is small holes. The grid is drawn below them by the
 * renderer any fill board has, and once the board is over it shows the answer.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../../color/roles.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline, glyphFont } from "../../render/draw.ts";
import { hatchPeriod } from "../../render/hatch.ts";
import { shiftedDrawing } from "../../render/shifted.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { type Flash, sweepStep, winSlot } from "../../render/win-wave.ts";
import type { Clues, FillBoard } from "../board.ts";
import { recordAt } from "../record-list.ts";
import type { FillDrawState, FillLook, FillRender } from "../render.ts";
import { type RowProbe, rowLimit, rowOutcome, writtenRows } from "../row-probe.ts";
import { COL_CELL, COL_GRID, COL_INK } from "./palette.ts";
import { type FillRenderModule, fillSetup } from "./setup.ts";

/** Where a press lands on such a board: a square of the row being written, the
 * submit button, or the grid below, at the point the grid is aimed at. */
export type RowPress =
  | { readonly slot: number }
  | { readonly submit: true }
  | { readonly grid: Point }
  | null;

interface RowDrawState extends FillDrawState {
  /** Per row, a key a square and one for what lies past them. */
  readonly rows: TileCache;
}

export interface RowRender<C> extends FillRender<C> {
  rowPress(board: FillBoard<C>, ds: FillDrawState, p: Point): RowPress;
  /** The middle of square `x` of the row being written. */
  rowPoint(board: FillBoard<C>, ds: FillDrawState, x: number): Point;
  /** How far down the grid's own points lie, past the rows. */
  rowBand(board: FillBoard<C>, ds: FillDrawState): number;
}

/** The space above the first row and below the last, and before the column
 * past the squares. */
const gapOf = (ts: number): number => Math.floor(ts / 4);
/** From one row's top to the next's: a square, and room for a held one's bar. */
const pitchOf = (ts: number): number => ts + Math.max(4, ts >> 3);
/** The top of row `r`. */
const topOf = (ts: number, r: number): number => gapOf(ts) + r * pitchOf(ts);
/** The height of `limit` rows above the grid. */
const bandOf = (ts: number, limit: number): number => topOf(ts, limit) + gapOf(ts);

/** A score's holes, a hole a square of the row, in two lines. */
function holesOf(ts: number, w: number) {
  const size = Math.floor(ts * 0.35);
  const space = Math.max(1, Math.floor(ts * 0.1));
  const across = Math.ceil(w / 2);
  return { size, space, across, width: across * (size + space) - space };
}
/** The width of the column past the squares: the button's, or the score's. */
const sideOf = (ts: number, w: number): number => Math.max(ts, holesOf(ts, w).width);

/** A row's kind, in the low bits of its keys. */
const AHEAD = 0;
const WRITTEN = 1;
const WRITING = 2;

export function rowRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  look: FillLook<C>,
  rows: RowProbe,
  grid: FillRender<C>,
): RowRender<C> {
  const cx = fillSetup(module, look, (b: FillBoard<C>) => b);
  const pegs = cx.play.pegs;
  if (pegs === undefined) throw new Error("play: a board of rows with no pegs");

  const squareOf = (b: FillBoard<C>, ts: number, x: number, r: number): Rect => ({
    x: grid.origin(ts, b) + x * ts + (x === b.w ? gapOf(ts) : 0),
    y: topOf(ts, r),
    w: ts,
    h: ts,
  });
  const within = (p: Point, r: Rect): boolean =>
    p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
  /** A board's size past the grid's. */
  const added = (ts: number, w: number, limit: number) => ({
    w: sideOf(ts, w) + gapOf(ts),
    h: bandOf(ts, limit),
  });

  /** The board over: its grid holds the answer, which no note says. */
  const answered = (b: FillBoard<C>): FillBoard<C> =>
    rowOutcome(rows, b) === "ongoing" || b.held === null
      ? b
      : { ...b, values: Int16Array.from(b.held), pencil: null };

  return {
    ...grid,
    computeSize: (p, size) => {
      const inner = grid.computeSize(p, size);
      const limit = p.sizes?.[rows.limit];
      if (limit === undefined) throw new Error("probed row: params set no limit");
      const more = added(size, p.w, limit);
      return { w: inner.w + more.w, h: inner.h + more.h };
    },
    newDrawState: (b, ts) =>
      Object.assign(grid.newDrawState(b, ts), {
        rows: new TileCache(rowLimit(rows, b) * (b.w + 1)),
      }),
    rowPoint(b, ds, x) {
      const at = squareOf(b, ds.tileSize, x, writtenRows(rows, b).length);
      return { x: at.x + (at.w >> 1), y: at.y + (at.h >> 1) };
    },
    rowBand: (b, ds) => bandOf(ds.tileSize, rowLimit(rows, b)),
    rowPress(b, ds, p) {
      const ts = ds.tileSize;
      const band = bandOf(ts, rowLimit(rows, b));
      if (p.y >= band) return { grid: { x: p.x, y: p.y - band } };
      const r = writtenRows(rows, b).length;
      for (let x = 0; x <= b.w; x++)
        if (within(p, squareOf(b, ts, x, r)))
          return x < b.w ? { slot: x } : { submit: true };
      return null;
    },
    redraw(dr, ds, frame) {
      const cache = (ds as RowDrawState).rows;
      const { state: b, ui, flash } = frame;
      const ts = ds.tileSize;
      const limit = rowLimit(rows, b);
      const band = bandOf(ts, limit);
      const first = cache.firstFrame();
      if (first) {
        const inner = grid.computeSize(
          { w: b.w, h: b.h, diff: 0, sizes: sizesOf(b) },
          ts,
        );
        const more = added(ts, b.w, limit);
        const above = { x: 0, y: 0, w: inner.w + more.w, h: band };
        const beside = { x: inner.w, y: band, w: more.w, h: inner.h };
        for (const r of [above, beside]) {
          dr.drawRect(r, COL_BACKGROUND);
          dr.drawUpdate(r);
        }
      }

      // The grid is the row below the last, for the win flash's sweep. The
      // cursor is on it in notes mode alone.
      const below: Flash = {
        time: flash.time,
        winning: flash.winning,
        win: (position) => flash.win(position - limit),
      };
      const inNotes = ui.pencilMode === true;
      grid.redraw(shiftedDrawing(dr, band), ds, {
        ...frame,
        state: answered(b),
        prev: frame.prev === null ? null : answered(frame.prev),
        flash: below,
        ui: inNotes ? ui : { ...ui, cursor: { ...ui.cursor, visible: false } },
      });

      const written = writtenRows(rows, b);
      const over = rowOutcome(rows, b) !== "ongoing";
      const cursor = ui.cursor.visible && !inNotes ? ui.cursor.x : -1;
      const glyph = cx.glyphOf(b);
      const records = (b.dealt as Readonly<Record<string, unknown>>)[
        rows.kind
      ] as Readonly<Record<string, readonly number[]>>;
      const labeled = ui.labeled === true;
      // The rows a hint's step reads are striped, a record marked where the
      // list beneath a grid would have it.
      const read = new Set(
        stepMarks(frame.hint ?? frame.deadEnd)
          .of("stripes", CELL)
          .map((p) => recordAt(b.h, p)),
      );

      /** Value `v` in square `r`: its piece and, where the pieces are
       * numbered, its numeral; or its glyph. */
      const paintValue = (v: number, at: Rect, pictured: boolean): void => {
        const placed = pictured ? cx.pal.byValue.get(v) : undefined;
        const center = { x: at.x + (ts >> 1), y: at.y + (ts >> 1) };
        if (placed === undefined) {
          dr.drawText(center, glyphFont(Math.floor((ts * 3) / 5)), COL_INK, glyph(v));
          return;
        }
        placed.painter.paint(dr, at, placed.slot, false);
        const ink = placed.painter.label;
        if (labeled && ink !== undefined)
          dr.drawText(
            center,
            glyphFont(Math.floor(ts / 2)),
            placed.slot[ink],
            glyph(v),
          );
      };

      for (let r = 0; r < limit; r++) {
        const kind =
          r < written.length
            ? WRITTEN
            : r === written.length && !over
              ? WRITING
              : AHEAD;
        for (let x = 0; x < b.w; x++) {
          const v =
            kind === WRITTEN
              ? written[r][x]
              : kind === WRITING
                ? (ui.entries?.[x] ?? 0)
                : 0;
          const held = kind === WRITING && ui.holds?.[x] === true;
          const here = kind === WRITING && cursor === x;
          const tone = flash.win(sweepStep(x, r));
          const striped = read.has(r);
          const key =
            kind |
            (tone << 2) |
            (held ? 16 : 0) |
            (here ? 32 : 0) |
            (labeled ? 64 : 0) |
            (striped ? 128 : 0) |
            (v << 8);
          if (!cache.changed(r * (b.w + 1) + x, key) && !first) continue;
          const at = squareOf(b, ts, x, r);
          // The square and the hold bar below it. Its frame's far edge is the
          // next square's to clear, the last one's its own: a square repaints
          // without its neighbors.
          const w = x === b.w - 1 ? ts + 1 : ts;
          const clear = { x: at.x, y: at.y, w, h: pitchOf(ts) };
          dr.drawRect(clear, COL_BACKGROUND);
          if (tone !== 0) dr.drawRect(at, winSlot(tone));
          if (kind === WRITING) {
            dr.drawRect({ x: at.x, y: at.y, w: ts + 1, h: ts + 1 }, COL_GRID);
            dr.drawRect({ x: at.x + 1, y: at.y + 1, w: ts - 1, h: ts - 1 }, COL_CELL);
          }
          if (striped) dr.drawHatch(at, hatchPeriod(ts));
          if (v !== 0) paintValue(v, at, cx.pictured(ui));
          else if (kind !== WRITING)
            dr.drawCircle(
              { x: at.x + (ts >> 1), y: at.y + (ts >> 1) },
              Math.floor(ts * 0.18),
              COL_CELL,
              COL_GRID,
            );
          if (held)
            dr.drawRect(
              { x: at.x + 2, y: at.y + ts + 2, w: ts - 3, h: Math.max(2, ts >> 4) },
              COL_INK,
            );
          if (here)
            drawThickRectOutline(
              dr,
              at.x,
              at.y,
              ts,
              ts,
              Math.max(2, ts >> 4),
              COL_CURSOR,
            );
          dr.drawUpdate(clear);
        }

        // Past the squares: a written row's score, or the row's button.
        const exact = kind === WRITTEN ? records[pegs.exact][r] : 0;
        const total = kind === WRITTEN ? records[pegs.total][r] : 0;
        const ready = kind === WRITING && ui.ready === true;
        const here = kind === WRITING && cursor === b.w;
        const striped = read.has(r);
        // The score's two counts are each at most the squares of a row.
        const key =
          kind |
          (ready ? 4 : 0) |
          (here ? 8 : 0) |
          (striped ? 16 : 0) |
          (exact << 5) |
          (total << 18);
        if (!cache.changed(r * (b.w + 1) + b.w, key) && !first) continue;
        const at = squareOf(b, ts, b.w, r);
        const clear = { x: at.x, y: at.y, w: sideOf(ts, b.w) + 1, h: pitchOf(ts) };
        dr.drawRect(clear, COL_BACKGROUND);
        if (striped) dr.drawHatch(at, hatchPeriod(ts));
        if (kind === WRITING) paintButton(ready, here, at);
        else paintScore(kind === WRITTEN, exact, total, b.w, at);
        dr.drawUpdate(clear);
      }

      /** The button: a tick in a ring, faint until the row can go. */
      function paintButton(ready: boolean, here: boolean, at: Rect): void {
        const center = { x: at.x + (ts >> 1), y: at.y + (ts >> 1) };
        const ink = ready ? COL_INK : COL_GRID;
        const thick = Math.max(2, ts >> 4);
        dr.drawCircle(center, Math.floor(ts * 0.4), COL_CELL, ink);
        const s = Math.floor(ts / 6);
        const from = { x: center.x - s, y: center.y };
        const low = { x: center.x - (s >> 2), y: center.y + s - (s >> 2) };
        dr.drawLine(from, low, ink, thick);
        dr.drawLine(low, { x: center.x + s, y: center.y - s }, ink, thick);
        if (here) drawThickRectOutline(dr, at.x, at.y, ts, ts, thick, COL_CURSOR);
      }

      /** A score's holes: a dark peg for each value in its place, then a
       * light one for each other the answer holds; a row unwritten, none. */
      function paintScore(
        written: boolean,
        exact: number,
        total: number,
        w: number,
        at: Rect,
      ): void {
        if (!written) return;
        const { size, space, across } = holesOf(ts, w);
        const top = at.y + ((ts - (2 * size + space)) >> 1);
        const radius = Math.floor((size - 1) / 2);
        for (let i = 0; i < w; i++) {
          const center = {
            x: at.x + (i % across) * (size + space) + radius,
            y: top + Math.floor(i / across) * (size + space) + radius,
          };
          const peg = i < exact ? 0 : i < total ? 1 : null;
          if (peg === null) dr.drawCircle(center, radius, COL_CELL, COL_GRID);
          else dr.drawCircle(center, radius, cx.pal.COL_SCORE + peg, COL_INK);
        }
      }
    },
  };
}

/** The sizes a board's params gave, which its clues hold among them. */
const sizesOf = <C>(b: FillBoard<C>): Readonly<Record<string, number>> =>
  b.dealt as Readonly<Record<string, number>>;
