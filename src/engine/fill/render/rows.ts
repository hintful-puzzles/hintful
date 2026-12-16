/**
 * A board probed by rows (`row-probe.ts`) as it is drawn: a row for each the
 * board takes, stacked above the grid, a square over each of the grid's
 * columns. A row written is its values and its score (`play.pegs`); the row
 * being written is squares to write in, with the button that submits it past
 * them, and a row the hint suggests is ringed in those squares; a row still to
 * come is small holes. The grid is drawn below them by the
 * renderer any fill board has, and once the board is over it shows the answer.
 *
 * Where rows are scored by place (`probed.places`) there is no score past a
 * row and no button: each written square is told by its mark, filled in its
 * place, on a disc elsewhere, and in faint ink where neither. A board with no
 * notes draws no grid.
 */

import { COL_BACKGROUND, COL_CURSOR, COL_ERROR } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, NOTE, stepMarks } from "../../contract/hint-words.ts";
import type { KeyStatus, Point, Rect, Size } from "../../contract/types.ts";
import { drawThickRectOutline, glyphFont } from "../../render/draw.ts";
import { hatchPeriod } from "../../render/hatch.ts";
import {
  type PencilIndicatorCache,
  pencilIndicatorBox,
  pencilIndicatorReach,
  repaintPencilIndicator,
} from "../../render/pencil-indicator.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import { shiftedDrawing } from "../../render/shifted.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { type Flash, sweepStep, type WinTone, winSlot } from "../../render/win-wave.ts";
import { ABSENT, ELSEWHERE, IN_PLACE } from "../../solve/describe-runtime/placed.ts";
import { type Clues, type FillBoard, spaceOf } from "../board.ts";
import { boardGlyphs } from "../glyphs.ts";
import type { FillUi } from "../play.ts";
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
  /** The pencil-mode indicator, at the whole canvas's top right: the grid's
   * own place for it is partway down. */
  readonly indicator: PencilIndicatorCache;
}

export interface RowRender<C> extends FillRender<C> {
  rowPress(board: FillBoard<C>, ds: FillDrawState, p: Point): RowPress;
  /** Where rows are scored by place, each value's key as its best mark in any
   * row draws it; a value not yet written has none. */
  keyStatus(board: FillBoard<C>): KeyStatus[];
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
/** The space between two squares of a row scored by place, each a tile of
 * its own. */
const spaceBetween = (ts: number): number => Math.max(2, ts >> 3);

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

/** Row `r`'s kind, `written` rows being written and the game `over` or
 * not. */
const rowKind = (r: number, written: number, over: boolean): number =>
  r < written ? WRITTEN : r === written && !over ? WRITING : AHEAD;

export function rowRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  look: FillLook<C>,
  rows: RowProbe,
  grid: FillRender<C>,
): RowRender<C> {
  const cx = fillSetup(module, look, (b: FillBoard<C>) => b);
  const { pegs } = cx.play;
  const placed = rows.places;
  if (pegs === undefined && placed === undefined)
    throw new Error("play: a board of rows with no pegs");
  /** Whether the grid of notes is drawn under the rows. */
  const noted = cx.play.notes === true;

  /** The top of row `r`, the first clear of the pencil-mode indicator. */
  const topOf = (ts: number, r: number): number =>
    (noted ? Math.max(gapOf(ts), pencilIndicatorReach(ts)) : gapOf(ts)) +
    r * pitchOf(ts);
  /** The height of `limit` rows above the grid. */
  const bandOf = (ts: number, limit: number): number => topOf(ts, limit) + gapOf(ts);
  /** From one square's left to the next's. */
  const acrossOf = (ts: number): number =>
    ts + (placed === undefined ? 0 : spaceBetween(ts));
  /** The squares of a row, and the button past them where it is drawn. */
  const squares = (w: number): number => w + (placed === undefined ? 1 : 0);

  const squareOf = (b: FillBoard<C>, ts: number, x: number, r: number): Rect => ({
    x: grid.origin(ts, b) + x * acrossOf(ts) + (x === b.w ? gapOf(ts) : 0),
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
  /** The whole canvas of a board `w` wide whose grid would be `inner`. */
  const canvasOf = (ts: number, w: number, limit: number, inner: Size): Size => {
    if (!noted) {
      // The margin a grid of `w` squares of this size has.
      const margin = (inner.w - w * ts) >> 1;
      return {
        w: 2 * margin + w * acrossOf(ts) - spaceBetween(ts),
        h: bandOf(ts, limit),
      };
    }
    const more = added(ts, w, limit);
    return { w: inner.w + more.w, h: inner.h + more.h };
  };

  /** The board over: its grid holds the answer, which no note says. */
  const answered = (b: FillBoard<C>): FillBoard<C> =>
    rowOutcome(rows, b) === "ongoing" || b.held === null
      ? b
      : { ...b, values: Int16Array.from(b.held), pencil: null };

  /** What a frame's painting is done with: where to, how big, and how a value
   * is written. */
  interface Pen {
    readonly dr: GameDrawing;
    readonly ts: number;
    readonly glyph: (v: number) => string;
    readonly labeled: boolean;
    readonly pictured: boolean;
  }

  /** A square of a row, as one frame shows it. */
  interface Square {
    readonly kind: number;
    readonly tone: WinTone;
    readonly striped: boolean;
    readonly v: number;
    /** The value the hint suggests here, 0 for none. */
    readonly hinted: number;
    /** Where rows are scored by place, a written square's mark; else null. */
    readonly mark: number | null;
    /** In a row that was sent and refused. */
    readonly refused: boolean;
    readonly ring: boolean;
    readonly held: boolean;
    readonly here: boolean;
  }

  /** Value `v` in square `at`: its piece and, where the pieces are numbered,
   * its numeral; or its glyph, in `ink`. */
  const paintValue = (pen: Pen, v: number, at: Rect, color = COL_INK): void => {
    const { dr, glyph } = pen;
    const placed = pen.pictured ? cx.pal.byValue.get(v) : undefined;
    const center = { x: at.x + (at.w >> 1), y: at.y + (at.h >> 1) };
    if (placed === undefined) {
      dr.drawText(center, glyphFont(Math.floor((at.w * 3) / 5)), color, glyph(v));
      return;
    }
    placed.painter.paint(dr, at, placed.slot, false);
    const ink = placed.painter.label;
    if (pen.labeled && ink !== undefined)
      dr.drawText(center, glyphFont(Math.floor(at.w / 2)), placed.slot[ink], glyph(v));
  };

  /** The value the hint suggests for a square holding `v`: in the middle,
   * small, where nothing is written there, the value itself where it is the
   * one written, and in the corner beside another. Its ring is the mark and
   * the value is not: the app finds a mark by what a frame without it lacks,
   * and would take a piece drawn with it for the mark. */
  const paintSuggestion = (pen: Pen, at: Rect, square: Square): void => {
    const { dr, ts } = pen;
    const { v, hinted, ring } = square;
    const inside = { x: at.x + 1, y: at.y + 1, w: ts - 1, h: ts - 1 };
    const thick = Math.max(2, ts >> 4);
    if (v === hinted) {
      if (ring) dr.drawRing(inside, NOTHING_TO_CLEAR, thick);
      return;
    }
    const side = Math.floor(v === 0 ? (ts * 2) / 3 : ts / 2);
    const off = v === 0 ? (ts - side) >> 1 : ts - side - thick;
    const box = { x: at.x + off, y: at.y + off, w: side, h: side };
    paintValue(pen, hinted, box);
    if (ring) dr.drawRing(v === 0 ? inside : box, NOTHING_TO_CLEAR, thick);
  };

  /** A square over its cleared ground. */
  const paintSquare = (pen: Pen, at: Rect, square: Square): void => {
    const { dr, ts } = pen;
    const { kind, tone, v } = square;
    const thick = Math.max(2, ts >> 4);
    const tiled = placed !== undefined;
    if (tone !== 0) dr.drawRect(at, winSlot(tone));
    if (kind === WRITING || tiled) {
      dr.drawRect({ x: at.x, y: at.y, w: ts + 1, h: ts + 1 }, COL_GRID);
      dr.drawRect(
        { x: at.x + 1, y: at.y + 1, w: ts - 1, h: ts - 1 },
        tone !== 0 ? winSlot(tone) : COL_CELL,
      );
    }
    const ink = square.mark === null ? COL_INK : paintMark(pen, at, square.mark, tone);
    if (square.striped) dr.drawHatch(at, hatchPeriod(ts));
    if (v !== 0) paintValue(pen, v, at, ink);
    if (square.hinted !== 0) paintSuggestion(pen, at, square);
    if (v === 0 && kind !== WRITING && !tiled)
      dr.drawCircle(
        { x: at.x + (ts >> 1), y: at.y + (ts >> 1) },
        Math.floor(ts * 0.18),
        COL_CELL,
        COL_GRID,
      );
    if (square.held)
      dr.drawRect({ x: at.x + 2, y: at.y + ts + 2, w: ts - 3, h: thick }, COL_INK);
    if (square.refused || square.here) {
      const color = square.refused ? COL_ERROR : COL_CURSOR;
      drawThickRectOutline(dr, at.x, at.y, ts, ts, thick, color);
    }
  };

  /** A written square's mark, under its value: the ink the value takes over
   * it. A winning row is lit by the flash in place of its fill. */
  const paintMark = (pen: Pen, at: Rect, mark: number, tone: WinTone): number => {
    const { dr, ts } = pen;
    const { COL_SCORE } = cx.pal;
    if (mark === IN_PLACE) {
      if (tone !== 0) return COL_INK;
      dr.drawRect({ x: at.x + 1, y: at.y + 1, w: ts - 1, h: ts - 1 }, COL_SCORE);
      return COL_SCORE + 2;
    }
    if (mark === ELSEWHERE) {
      const center = { x: at.x + (ts >> 1), y: at.y + (ts >> 1) };
      dr.drawCircle(center, Math.floor(ts * 0.42), COL_SCORE + 1, COL_SCORE + 1);
      return COL_INK;
    }
    return tone !== 0 ? COL_INK : COL_SCORE + 3;
  };

  /** The button: a tick in a ring, faint until the row can go. */
  const paintButton = (pen: Pen, ready: boolean, here: boolean, at: Rect): void => {
    const { dr, ts } = pen;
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
  };

  /** A score's holes: a dark peg for each value in its place, then a light
   * one for each other the answer holds. */
  const paintScore = (
    pen: Pen,
    exact: number,
    total: number,
    w: number,
    at: Rect,
  ): void => {
    const { dr, ts } = pen;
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
  };

  /** The first frame's background: the whole canvas, or with a grid of
   * notes, all but the grid, which clears its own. */
  const clearAround = (
    dr: GameDrawing,
    canvas: Size,
    band: number,
    inner: Size,
  ): void => {
    const cleared = noted
      ? [
          { x: 0, y: 0, w: canvas.w, h: band },
          { x: inner.w, y: band, w: canvas.w - inner.w, h: inner.h },
        ]
      : [{ x: 0, y: 0, ...canvas }];
    for (const r of cleared) {
      dr.drawRect(r, COL_BACKGROUND);
      dr.drawUpdate(r);
    }
  };

  /**
   * The grid of notes below the rows, and the notes mode indicator. The grid
   * is the row below the last, for the win flash's sweep, and the cursor is
   * on it in notes mode alone. A suggested row is rung where it is to be
   * written, so the grid shows no hint then.
   */
  const redrawGrid = (
    dr: GameDrawing,
    ds: RowDrawState,
    frame: Parameters<FillRender<C>["redraw"]>[2],
    canvas: Size,
    suggesting: boolean,
  ): void => {
    const { state: b, ui, flash } = frame;
    const ts = ds.tileSize;
    const limit = rowLimit(rows, b);
    const inNotes = ui.pencilMode === true;
    const below: Flash = {
      time: flash.time,
      winning: flash.winning,
      win: (position) => flash.win(position - limit),
    };
    // Held as already shown, so the grid draws none partway down.
    ds.pencilModeShown = inNotes;
    grid.redraw(shiftedDrawing(dr, bandOf(ts, limit)), ds, {
      ...frame,
      state: answered(b),
      hint: suggesting ? undefined : frame.hint,
      prev: frame.prev === null ? null : answered(frame.prev),
      flash: below,
      ui: inNotes ? ui : { ...ui, cursor: { ...ui.cursor, visible: false } },
    });
    repaintPencilIndicator(
      dr,
      ds.indicator,
      inNotes,
      pencilIndicatorBox(canvas, ts),
      cx.pal.PENCIL_STYLE,
    );
  };

  /** What a row's end shows: its score once written, or its button. */
  interface RowEnd {
    readonly exact: number;
    readonly total: number;
    readonly ready: boolean;
    readonly here: boolean;
    readonly striped: boolean;
  }

  /** Past row `r`'s squares: a written row's score, or the row's button,
   * repainted when what it shows changes. */
  const paintRowEnd = (
    pen: Pen,
    b: FillBoard<C>,
    cache: TileCache,
    first: boolean,
    r: number,
    kind: number,
    end: RowEnd,
  ): void => {
    const { dr, ts } = pen;
    const { exact, total, ready, here, striped } = end;
    // The score's two counts are each at most the squares of a row.
    const key =
      kind |
      (ready ? 4 : 0) |
      (here ? 8 : 0) |
      (striped ? 16 : 0) |
      (exact << 5) |
      (total << 18);
    if (!cache.changed(r * (b.w + 1) + b.w, key) && !first) return;
    const at = squareOf(b, ts, b.w, r);
    const clear = { x: at.x, y: at.y, w: sideOf(ts, b.w) + 1, h: pitchOf(ts) };
    dr.drawRect(clear, COL_BACKGROUND);
    if (striped) dr.drawHatch(at, hatchPeriod(ts));
    if (kind === WRITING) paintButton(pen, ready, here, at);
    else if (kind === WRITTEN) paintScore(pen, exact, total, b.w, at);
    dr.drawUpdate(clear);
  };

  interface Shown {
    readonly written: readonly (readonly number[])[];
    readonly over: boolean;
    /** The column the cursor is on in the row, or -1. */
    readonly cursor: number;
    readonly suggested: readonly number[] | null;
    readonly ringed: ReadonlySet<number>;
    /** The rows a hint's step reads. */
    readonly read: ReadonlySet<number>;
    /** The marks of each written row, where rows are scored by place. */
    readonly marks: readonly unknown[] | null;
    readonly winRow: number;
    readonly ui: FillUi;
    readonly flash: Flash;
  }

  /** The square `x` of row `r`, a row of kind `kind`. */
  const squareShown = (s: Shown, kind: number, r: number, x: number): Square => {
    const writing = kind === WRITING;
    const hinted = writing ? (s.suggested?.[x] ?? 0) : 0;
    // On a row of tiles the winning row alone waves.
    const waves = placed === undefined || r === s.winRow;
    return {
      kind,
      tone: waves ? s.flash.win(sweepStep(x, placed === undefined ? r : 0)) : 0,
      striped: s.read.has(r),
      v: kind === WRITTEN ? s.written[r][x] : writing ? (s.ui.entries?.[x] ?? 0) : 0,
      hinted,
      ring: hinted !== 0 && s.ringed.has(x),
      held: writing && s.ui.holds?.[x] === true,
      here: writing && s.cursor === x,
      mark:
        kind === WRITTEN && s.marks !== null
          ? (s.marks[r] as readonly number[])[x]
          : null,
      refused: writing && s.ui.refused === true,
    };
  };

  /** Row `r`'s squares, each repainted when what it shows changes. */
  const paintRowSquares = (
    pen: Pen,
    b: FillBoard<C>,
    cache: TileCache,
    first: boolean,
    r: number,
    kind: number,
    shown: Shown,
  ): void => {
    const { dr, ts } = pen;
    for (let x = 0; x < b.w; x++) {
      const square = squareShown(shown, kind, r, x);
      const key = squareKey(square, pen.labeled);
      if (!cache.changed(r * squares(b.w) + x, key) && !first) continue;
      const at = squareOf(b, ts, x, r);
      // The square and the hold bar below it. Its frame's far edge is the
      // next square's to clear, the last one's its own: a square repaints
      // without its neighbors.
      const w = x === b.w - 1 || placed !== undefined ? ts + 1 : ts;
      const clear = { x: at.x, y: at.y, w, h: pitchOf(ts) };
      dr.drawRect(clear, COL_BACKGROUND);
      paintSquare(pen, at, square);
      dr.drawUpdate(clear);
    }
  };

  const squareKey = (s: Square, labeled: boolean): number =>
    s.kind |
    (s.tone << 2) |
    (s.held ? 16 : 0) |
    (s.here ? 32 : 0) |
    (labeled ? 64 : 0) |
    (s.striped ? 128 : 0) |
    (s.v << 8) |
    (s.hinted << 16) |
    ((s.mark === null ? 0 : s.mark + 1) << 24) |
    (s.refused ? 1 << 26 : 0) |
    (s.ring ? 1 << 30 : 0);

  return {
    ...grid,
    computeSize: (p, size) => {
      const inner = grid.computeSize(p, size);
      const limit = p.sizes?.[rows.limit];
      if (limit === undefined) throw new Error("probed row: params set no limit");
      return canvasOf(size, p.w, limit, inner);
    },
    newDrawState: (b, ts) =>
      Object.assign(grid.newDrawState(b, ts), {
        rows: new TileCache(rowLimit(rows, b) * squares(b.w)),
        indicator: { pencilModeShown: null },
      }),
    rowPoint(b, ds, x) {
      const at = squareOf(b, ds.tileSize, x, writtenRows(rows, b).length);
      return { x: at.x + (at.w >> 1), y: at.y + (at.h >> 1) };
    },
    rowBand: (b, ds) => bandOf(ds.tileSize, rowLimit(rows, b)),
    keyStatus(b) {
      if (placed === undefined) return [];
      const records = (b.dealt as Readonly<Record<string, unknown>>)[
        rows.kind
      ] as Readonly<Record<string, readonly (readonly number[])[]>>;
      // A value marked in place in one row outranks its mark in another, and
      // only a copy past those the answer has is marked absent.
      const best = new Map<number, number>();
      writtenRows(rows, b).forEach((row, r) => {
        row.forEach((v, x) => {
          if (v !== 0)
            best.set(v, Math.max(best.get(v) ?? ABSENT, records[placed][r][x]));
        });
      });
      const { COL_SCORE } = cx.pal;
      const glyphs = boardGlyphs(module, spaceOf(module, b), b.dealt);
      return [...best].map(([v, mark]): KeyStatus => {
        const button = glyphs.keyCode(v);
        if (mark === IN_PLACE)
          return { button, look: "fill", swatch: COL_SCORE, spoken: "in place" };
        if (mark === ELSEWHERE)
          return {
            button,
            look: "disc",
            swatch: COL_SCORE + 1,
            spoken: "in the word",
          };
        return { button, look: "faint", spoken: "not in the word" };
      });
    },
    rowPress(b, ds, p) {
      const ts = ds.tileSize;
      const band = bandOf(ts, rowLimit(rows, b));
      if (p.y >= band) return noted ? { grid: { x: p.x, y: p.y - band } } : null;
      const r = writtenRows(rows, b).length;
      for (let x = 0; x < squares(b.w); x++)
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
      const inner = grid.computeSize(
        { w: b.w, h: b.h, diff: 0, sizes: sizesOf(b) },
        ts,
      );
      const canvas = canvasOf(ts, b.w, limit, inner);
      if (first) clearAround(dr, canvas, band, inner);

      // The grid is the row below the last, for the win flash's sweep. The
      // cursor is on it in notes mode alone.
      const inNotes = ui.pencilMode === true;
      // A suggested row is rung where it is to be written, at a size its ring
      // can go round, and nowhere on the grid.
      const move = frame.hint?.move;
      const suggested = move !== undefined && "row" in move ? move.row : undefined;
      if (noted)
        redrawGrid(dr, ds as RowDrawState, frame, canvas, suggested !== undefined);

      const written = writtenRows(rows, b);
      const over = rowOutcome(rows, b) !== "ongoing";
      const cursor = ui.cursor.visible && !inNotes ? ui.cursor.x : -1;
      const records = (b.dealt as Readonly<Record<string, unknown>>)[
        rows.kind
      ] as Readonly<Record<string, readonly number[]>>;
      const glyph = cx.glyphOf(b);
      const pen: Pen = {
        dr,
        ts,
        glyph,
        labeled: ui.labeled === true,
        pictured: cx.pictured(ui),
      };
      // The rows a hint's step reads are striped, a record marked where the
      // list beneath a grid would have it.
      const marks = placed === undefined ? null : records[placed];
      const winRow = rowOutcome(rows, b) === "solved" ? written.length - 1 : -1;
      const read = new Set(
        stepMarks(frame.hint ?? frame.deadEnd)
          .of("stripes", CELL)
          .map((p) => recordAt(b.h, p)),
      );

      const ringed = new Set(
        suggested === undefined
          ? []
          : stepMarks(frame.hint)
              .of("ring", NOTE)
              .map((m) => m.x),
      );

      const shown: Shown = {
        written,
        over,
        cursor,
        suggested: suggested ?? null,
        ringed,
        read,
        marks,
        winRow,
        ui,
        flash,
      };
      for (let r = 0; r < limit; r++) {
        const kind = rowKind(r, written.length, over);
        paintRowSquares(pen, b, cache, first, r, kind, shown);
        if (pegs !== undefined)
          paintRowEnd(pen, b, cache, first, r, kind, {
            exact: kind === WRITTEN ? records[pegs.exact][r] : 0,
            total: kind === WRITTEN ? records[pegs.total][r] : 0,
            ready: kind === WRITING && ui.ready === true,
            here: kind === WRITING && cursor === b.w,
            striped: read.has(r),
          });
      }
    },
  };
}

/** The sizes a board's params gave, which its clues hold among them. */
const sizesOf = <C>(b: FillBoard<C>): Readonly<Record<string, number>> =>
  b.dealt as Readonly<Record<string, number>>;
