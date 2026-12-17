/**
 * How a board of spans (`play.spans`) is drawn: each island a disc with its
 * number, wider than its square, and each line between two islands as that
 * many bars side by side, a line no bridge may take as pairs of small
 * crosses, and a limit as `≤n` on its middle square. An island marked done, or
 * by the player's preference one with all its lines, lifts; the two islands a
 * drag joins turn green, and the line shows what letting go would leave.
 *
 * A square is painted whole, clipped to itself and, at the board's edge, to
 * the margin beside it: an island's disc reaches past its square, so each
 * square draws the discs of the islands beside it too.
 */

import { gridText } from "../../board/grid-text.ts";
import { COL_BACKGROUND, COL_ERROR, COL_HINT_OUTLINE } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { n2cUpper } from "../../game-id/desc-alphabet.ts";
import { liveErrors } from "../../render/live-errors.ts";
import { NOTHING_TO_CLEAR, ringFits, textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../../render/win-wave.ts";
import { rulesOf } from "../answer.ts";
import { type Clues, type FillBoard, spaceOf } from "../board.ts";
import { ASKED_SPAN } from "../marks.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillRender } from "../render.ts";
import type { SpansHighlights } from "./hint.ts";
import { spansBorder } from "./input.ts";
import {
  COL_CURSOR_WASH,
  COL_HELD,
  COL_ISLAND,
  COL_LINE,
  COL_SETTLED,
  colors,
  drawAdded,
  drawIsland,
  drawLineLook,
  type IslandLook,
  islandWord,
  type LineLook,
  limitClear,
  lineWord,
  ringAcross,
  ringStroke,
  WAYS,
} from "./pieces.ts";
import {
  crossedByDrawn,
  drawnOn,
  limitOn,
  lockedAt,
  type Spans,
  spanMost,
  spansOf,
} from "./spans.ts";
import { spansUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 24;

/** What a board of spans is drawn from. */
interface SpansCx<C extends Clues<C>> {
  readonly module: FillRenderModule<C>;
  readonly play: FillPlay;
  readonly previewed: (b: FillBoard<C>, ui: FillUi) => FillBoard<C>;
  readonly rules: ReturnType<typeof rulesOf>;
  /** The kind of clue an island's number is. */
  readonly kind: string;
}

export function spansRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
  previewed: (b: FillBoard<C>, ui: FillUi) => FillBoard<C>,
): FillRender<C> {
  const cx: SpansCx<C> = {
    module,
    play,
    previewed,
    rules: rulesOf(module),
    kind: play.spans?.clue ?? "",
  };
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: spansBorder,
    gap: () => 0,
    computeSize: (p, ts) => ({
      w: p.w * ts + 2 * spansBorder(ts),
      h: p.h * ts + 2 * spansBorder(ts),
    }),
    colors,
    newDrawState: (b, tileSize) =>
      bareDrawState(tileSize, new TileCache(b.w * b.h, { words: 6 })),
    ...NO_MARGINS,
    numbersLeft: (b) => {
      const { number } = spansOf(module, b);
      const got = drawnAt(module, b);
      return number.filter((n, c) => n > 0 && got[c] !== n).length;
    },
    keySwatch: () => null,
    redraw: (dr, ds, frame) => {
      const f = frameOf(cx, dr, ds.tileSize, frame);
      const { w, h, border } = f;
      for (let c = 0; c < w * h; c++) {
        const sq = squareLook(f, c);
        const [k0, k1, k2, k3, k4, k5] = sq.words;
        if (!ds.tiles.changed(c, k0, k1, k2, k3, k4, k5)) continue;
        const x = c % w;
        const y = Math.floor(c / w);
        const rect = rectOf(f, x, y);
        const at = { x: border + x * f.ts, y: border + y * f.ts };
        dr.clip(rect);
        dr.drawRect(rect, COL_BACKGROUND);
        if (sq.own === null) drawOpen(f, c, at, sq);
        else drawIslandSquare(f, at, sq.lines, sq.own);
        dr.unclip();
        dr.drawUpdate(rect);
      }
    },
  };
}

/** The islands and the spans a rule or Check & Save finds wrong. */
function wrongOf<C extends Clues<C>>(
  { module, rules, kind }: SpansCx<C>,
  b: FillBoard<C>,
  spans: Spans,
  mistakes: readonly { readonly cell: number; readonly kind: string }[],
): { islands: Uint8Array; lines: Uint8Array } {
  const sp = spaceOf(module, b);
  const islands = new Uint8Array(sp.cells.length);
  const lines = new Uint8Array(spans.list.length);
  const span = (e: number): void => {
    const s = spans.of[e];
    if (s < 0) return;
    lines[s] = 1;
    islands[spans.list[s].a] = 1;
    islands[spans.list[s].b] = 1;
  };
  const clueCell: number[] = [];
  spans.clue.forEach((k, c) => {
    if (k >= 0) clueCell[k] = c;
  });
  const live = liveErrors(rules, b);
  for (const k of live.clues.get(kind) ?? []) islands[clueCell[k]] = 1;
  // A broken rule names edges; one with no line drawn is a lone island's
  // ruled-out ways, which its number already shows.
  for (const at of [...live.byRule.values()].flat())
    for (const e of at)
      if (spans.of[e] >= 0 && drawnOn(b, spans.list[spans.of[e]]) > 0) span(e);
  for (const m of mistakes)
    if (m.kind === "value") span(m.cell);
    else if (m.kind === "done") islands[clueCell[m.cell]] = 1;
  return { islands, lines };
}

/** The lines each island has drawn to it. */
function drawnAt<C extends Clues<C>>(
  module: FillRenderModule<C>,
  b: FillBoard<C>,
): Int32Array {
  const spans = spansOf(module, b);
  const got = new Int32Array(b.w * b.h);
  for (const span of spans.list) {
    const n = drawnOn(b, span);
    got[span.a] += n;
    got[span.b] += n;
  }
  return got;
}

type SpansFrame<C extends Clues<C>> = ReturnType<typeof frameOf<C>>;

/** The drag from an island, while it is running. */
function liveDrag(ui: FillUi) {
  const { drag } = spansUi.of(ui);
  return drag?.live ? drag : null;
}

/** What a frame of board `frame.state` reads as it draws: the board, its
 * spans and what is wrong, the drag held, and what the hint's step marks. */
function frameOf<C extends Clues<C>>(
  cx: SpansCx<C>,
  dr: GameDrawing,
  ts: number,
  frame: Parameters<FillRender<C>["redraw"]>[2],
) {
  const { module } = cx;
  const { state: b, ui, flash, mistakes } = frame;
  const { w } = b;
  const spans = spansOf(module, b);
  const held = liveDrag(ui);
  // Each square is asked about once a frame, however often it is drawn.
  const tones = new Map<number, WinTone>();
  const tone = (c: number): WinTone => {
    const asked = tones.get(c) ?? flash.win(sweepStep(c % w, Math.floor(c / w)));
    tones.set(c, asked);
    return asked;
  };
  const marks = stepMarks(frame.hint);
  const outlined = new Set(marks.of("outline", CELL).map((p) => p.y * w + p.x));
  const highlights = frame.hint?.highlights as SpansHighlights | undefined;
  return {
    cx,
    dr,
    ts,
    border: spansBorder(ts),
    half: Math.floor(ts / 2),
    w,
    h: b.h,
    b,
    ui,
    sp: spaceOf(module, b),
    spans,
    most: spanMost(module, b),
    shown: cx.previewed(b, ui),
    wrong: wrongOf(cx, b, spans, mistakes ?? []),
    got: drawnAt(module, b),
    held,
    heldSpan: held !== null && held.span >= 0 ? spans.list[held.span] : null,
    tone,
    ringed: new Set(marks.of("ring", ASKED_SPAN)),
    outlined,
    target: new Map((highlights?.targets ?? []).map((t) => [t.span, t])),
    // A line a sentence names, and one joining the islands of a group it
    // outlines.
    banded: new Set([
      ...marks.of("outline", ASKED_SPAN),
      ...(highlights?.joins ?? []).filter((s) => {
        const { a, b: far } = spans.list[s];
        return outlined.has(a) && outlined.has(far);
      }),
    ]),
  };
}

/** The square of line `s` its limit is written on. */
function limitSquare<C extends Clues<C>>({ spans }: SpansFrame<C>, s: number): number {
  const { middle } = spans.list[s];
  return middle[Math.floor((middle.length - 1) / 2)];
}

/** The limit the step sets on line `s`, 0 the crosses, or `null`. */
function asksOf<C extends Clues<C>>(f: SpansFrame<C>, s: number): number | null {
  return f.ringed.has(s) ? (f.target.get(s)?.limit ?? null) : null;
}

/** The limit the board writes on line `s`, or 0 where it writes none. */
function limitShown<C extends Clues<C>>(f: SpansFrame<C>, s: number): number {
  const limit = limitOn(f.b, f.spans.list[s], f.most);
  return limit > 0 && limit < f.most ? limit : 0;
}

/** Whether a line crossing `s` on square `c` writes a limit there, the step's
 * counted where `asked`. */
function crossingLimit<C extends Clues<C>>(
  f: SpansFrame<C>,
  s: number,
  c: number,
  asked: boolean,
): boolean {
  return f.spans.list.some(
    (_, t) =>
      t !== s &&
      limitSquare(f, t) === c &&
      (limitShown(f, t) > 0 || (asked && (asksOf(f, t) ?? 0) > 0)),
  );
}

/** Where a limit on square `c` of line `s` is centered: apart from the middle
 * where the line crossing there writes one too. A limit the step writes over
 * the board's own goes where that is, and nothing of the board's moves for
 * one. */
function limitAt<C extends Clues<C>>(
  f: SpansFrame<C>,
  s: number,
  c: number,
  across: boolean,
): Point {
  const { ts, border, half, w } = f;
  const asked = limitShown(f, s) === 0 && (asksOf(f, s) ?? 0) > 0;
  const apart = crossingLimit(f, s, c, asked) ? Math.floor(ts / 4) : 0;
  return {
    x: border + (c % w) * ts + half - (across ? 0 : apart),
    y: border + Math.floor(c / w) * ts + half + (across ? -apart : apart),
  };
}

/** Whether line `s` lies across. */
function lies<C extends Clues<C>>({ spans, w }: SpansFrame<C>, s: number): boolean {
  return spans.list[s].b - spans.list[s].a < w;
}

/** The ring round line `s`, a pill along its squares. It holds the limit the
 * step writes there and keeps off those crossing it. */
function ringOf<C extends Clues<C>>(f: SpansFrame<C>, s: number, adds: number) {
  const { spans, ts, border, w, b } = f;
  const { middle } = spans.list[s];
  const across = lies(f, s);
  const first = middle[0];
  const ox = border + (first % w) * ts;
  const oy = border + Math.floor(first / w) * ts;
  const along = middle.length * ts;
  const room = { x: ox, y: oy, w: across ? along : ts, h: across ? ts : along };
  // A label clear of the line's bars takes the whole square.
  const flanked =
    (asksOf(f, s) ?? 0) > 0 && limitShown(f, s) === 0 && drawnOn(b, spans.list[s]) > 0;
  const wide = flanked ? ts : ringAcross(ts, adds);
  const inset = Math.floor((ts - wide) / 2);
  const box = across
    ? { x: ox, y: oy + inset, w: along, h: wide }
    : { x: ox + inset, y: oy, w: wide, h: along };
  const enclose: Rect[] = [];
  const avoid: Rect[] = [];
  spans.list.forEach((_, t) => {
    const c = limitSquare(f, t);
    const limit = asksOf(f, t) || limitShown(f, t);
    if (limit === 0 || !middle.includes(c)) return;
    const at = limitAt(f, t, c, lies(f, t));
    // A step's limit written over no other is kept clear of the bars.
    const bars = limitShown(f, t) === 0 ? drawnOn(b, spans.list[t]) : 0;
    for (const { origin, options, text } of limitClear(
      ts,
      at.x,
      at.y,
      limit,
      lies(f, t),
      asksOf(f, t) ? bars : 0,
    ))
      (t === s ? enclose : avoid).push(textBox(origin, options, text));
  });
  // A square too small for a ring clear of its text still has its ring.
  const clear = { enclose, avoid };
  const fits = ringFits(box, clear, ringStroke(ts), room) !== null;
  return { box, clear: fits ? clear : NOTHING_TO_CLEAR, room };
}

/** The island at square `c` as the frame shows it, or `null` where it has
 * none. */
function islandLook<C extends Clues<C>>(
  f: SpansFrame<C>,
  c: number,
): IslandLook | null {
  const { spans, ui, w, held, heldSpan, b, got } = f;
  if (spans.clue[c] < 0) return null;
  const lit = f.tone(c);
  const cursor = ui.cursor.visible && ui.cursor.y * w + ui.cursor.x === c;
  const ends =
    held !== null && (c === held.from || c === heldSpan?.a || c === heldSpan?.b);
  return {
    number: spans.number[c],
    ink:
      lit !== WIN_NONE
        ? COL_LINE
        : ends
          ? COL_HELD
          : f.wrong.islands[c]
            ? COL_ERROR
            : f.outlined.has(c)
              ? COL_HINT_OUTLINE
              : COL_LINE,
    face:
      lit !== WIN_NONE
        ? winSlot(lit)
        : cursor
          ? COL_CURSOR_WASH
          : lockedAt(f.cx.play, b, c) ||
              (spansUi.of(ui).satisfied && got[c] === spans.number[c])
            ? COL_SETTLED
            : COL_ISLAND,
  };
}

/** The line on edge `e` as square `c` shows it, or `null` where the edge is
 * on no line. */
function lineLook<C extends Clues<C>>(
  f: SpansFrame<C>,
  e: number,
  c: number,
): LineLook | null {
  const { spans, held, b, most, ringed, ui } = f;
  const { play } = f.cx;
  const s = spans.of[e];
  if (s < 0) return null;
  const span = spans.list[s];
  const of = s === held?.span ? f.shown : b;
  const count = drawnOn(of, span);
  const limit = limitOn(of, span, most);
  const lit = count > 0 ? f.tone(c) : WIN_NONE;
  let clear = 0;
  if (ringed.has(s))
    span.middle.forEach((m, k) => {
      if (crossingLimit(f, s, m, true)) clear |= 1 << (k % 11);
    });
  return {
    clear,
    count,
    crossed: limit === 0,
    limit: limit > 0 && limit < most ? limit : 0,
    asks: asksOf(f, s),
    outlined: f.banded.has(s),
    color:
      lit !== WIN_NONE
        ? winSlot(lit)
        : f.wrong.lines[s]
          ? COL_ERROR
          : s === held?.span
            ? COL_HELD
            : COL_LINE,
    locked: lockedAt(play, b, span.a) || lockedAt(play, b, span.b),
    possible:
      spansUi.of(ui).possible &&
      count === 0 &&
      limit > 0 &&
      !crossedByDrawn(spans, b, span),
    ringed: ringed.has(s),
    adds: ringed.has(s) ? (f.target.get(s)?.lines ?? 0) : 0,
  };
}

/** Square `(x, y)` as a rectangle, grown into the margin beside it. */
function rectOf<C extends Clues<C>>(
  { border, ts, w, h }: SpansFrame<C>,
  x: number,
  y: number,
): Rect {
  const left = x === 0 ? 0 : border + x * ts;
  const top = y === 0 ? 0 : border + y * ts;
  const right = x === w - 1 ? w * ts + 2 * border : border + (x + 1) * ts;
  const bottom = y === h - 1 ? h * ts + 2 * border : border + (y + 1) * ts;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

type SquareLook = ReturnType<typeof squareLook>;

/** What square `c` shows: its island, or the lines through it and the islands
 * beside it; and the words its tile is keyed by. */
function squareLook<C extends Clues<C>>(f: SpansFrame<C>, c: number) {
  const { w, h, sp } = f;
  const x = c % w;
  const y = Math.floor(c / w);
  const own = islandLook(f, c);
  const beside = WAYS.map(([dx, dy]) => {
    const nx = x + dx;
    const ny = y + dy;
    return nx >= 0 && nx < w && ny >= 0 && ny < h
      ? { n: ny * w + nx, e: sp.edgeOf(c, ny * w + nx) }
      : null;
  });
  // A square with no island shows the lines through it; an island's shows the
  // half of each line that reaches it.
  const lines = beside.map((at) =>
    at === null ? null : lineLook(f, at.e, own === null ? c : at.n),
  );
  const across = own === null ? (lines[0] ?? lines[1]) : null;
  const down = own === null ? (lines[2] ?? lines[3]) : null;
  const around =
    own === null ? beside.map((at) => (at === null ? null : islandLook(f, at.n))) : [];
  const words =
    own === null
      ? [lineWord(across), lineWord(down), ...around.map(islandWord)]
      : [islandWord(own), ...lines.map(lineWord), 0];
  return { own, beside, lines, across, down, around, words };
}

/** A square with no island, at `(ox, oy)`: the lines through it, the islands
 * beside it, and the limits and rings written on it. */
function drawOpen<C extends Clues<C>>(
  f: SpansFrame<C>,
  c: number,
  { x: ox, y: oy }: Point,
  sq: SquareLook,
): void {
  const { dr, ts, half, spans } = f;
  const { beside, across, down, around } = sq;
  // Where bars cross bevels or crosses, the bars are drawn last.
  const both = [
    { look: across, across: true },
    { look: down, across: false },
  ].sort((p, q) => (p.look?.count ?? 0) - (q.look?.count ?? 0));
  for (const { look, across: flat } of both)
    if (look !== null)
      drawLineLook(dr, ts, { x: ox, y: oy, len: ts, across: flat }, look, true);
  around.forEach((island, k) => {
    if (island === null) return;
    const [dx, dy] = WAYS[k];
    drawIsland(dr, ts, ox + dx * ts + half, oy + dy * ts + half, island, false);
  });
  const lineAt = (flat: boolean): number => spans.of[beside[flat ? 0 : 2]?.e ?? 0];
  for (const { look, across: flat } of both)
    if (look?.limit)
      drawLimit(f, c, lineAt(flat), {
        flat,
        limit: look.limit,
        color: look.color,
        patched: true,
      });
  // Last, so neither an island's rim nor a bar covers a ring. Every square of
  // a ringed line draws the one ring in its own clip.
  for (const { look, across: flat } of both) {
    if (look === null || !look.ringed) continue;
    const s = lineAt(flat);
    const { box, clear, room } = ringOf(f, s, look.adds);
    dr.drawRing(box, clear, ringStroke(ts), {
      room,
      inside: (ink) => {
        // A step's limit is written over the line's bars, and takes the place
        // of one the board writes.
        if (look.asks !== null) {
          const patched = look.limit > 0;
          drawLimit(f, c, s, {
            flat,
            limit: look.asks,
            color: ink,
            patched,
            bars: patched ? 0 : look.count,
          });
        }
        drawAdded(dr, ts, { x: ox, y: oy, across: flat }, look, ink);
      },
    });
  }
}

/** Patches the board under limit `limit` of line `s`, where square `c` holds
 * it, and writes it in `color`: no patch where `patched` is false. */
function drawLimit<C extends Clues<C>>(
  f: SpansFrame<C>,
  c: number,
  s: number,
  {
    flat,
    limit,
    color,
    patched,
    bars = 0,
  }: {
    readonly flat: boolean;
    readonly limit: number;
    readonly color: number;
    readonly patched: boolean;
    readonly bars?: number;
  },
): void {
  const { dr, ts, half } = f;
  if (limitSquare(f, s) !== c) return;
  const at = limitAt(f, s, c, flat);
  const bw = Math.floor((ts * 3) / 4);
  if (patched)
    dr.drawRect(
      { x: at.x - Math.floor(bw / 2), y: at.y - Math.floor(half / 2), w: bw, h: half },
      COL_BACKGROUND,
    );
  if (limit === 0) return;
  for (const { origin, options, text } of limitClear(ts, at.x, at.y, limit, flat, bars))
    dr.drawText(origin, options, color, text);
}

/** An island's square at `(ox, oy)`: the half of each line that reaches it,
 * and the island. */
function drawIslandSquare<C extends Clues<C>>(
  { dr, ts, half }: SpansFrame<C>,
  { x: ox, y: oy }: Point,
  lines: SquareLook["lines"],
  own: IslandLook,
): void {
  lines.forEach((look, k) => {
    if (look === null) return;
    const [dx, dy] = WAYS[k];
    const flat = dy === 0;
    const x = dx > 0 ? ox + ts - half : ox;
    const y = dy > 0 ? oy + ts - half : oy;
    drawLineLook(dr, ts, { x, y, len: half, across: flat }, look, false);
  });
  drawIsland(dr, ts, ox + half, oy + half, own, true);
}

/** The board as text: the numbers, `.` for an empty square, `-` and `=` for a
 * line across of one and more, `|` and `"` down, and `~` and `!` for a line
 * no bridge may take. */
export function spansText<C>(module: FillRenderModule<C>, b: FillBoard<C>): string {
  const spans = spansOf(module, b);
  const sp = spaceOf(module, b);
  const most = spanMost(module, b);
  return gridText(b.w, b.h, (x, y) => {
    const c = y * b.w + x;
    if (spans.clue[c] >= 0) return n2cUpper(spans.number[c]);
    let cross = ".";
    for (const [nx, ny, across] of [
      [x + 1, y, true],
      [x, y + 1, false],
    ] as const) {
      if (nx >= b.w || ny >= b.h) continue;
      const s = spans.of[sp.edgeOf(c, ny * b.w + nx)];
      if (s < 0) continue;
      const n = drawnOn(b, spans.list[s]);
      if (n > 0) return across ? (n > 1 ? "=" : "-") : n > 1 ? '"' : "|";
      if (limitOn(b, spans.list[s], most) === 0) cross = across ? "~" : "!";
    }
    return cross;
  });
}
