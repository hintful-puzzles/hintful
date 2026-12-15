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

import { gridText } from "../board/grid-text.ts";
import { mkhighlight } from "../color/color-mkhighlight.ts";
import {
  cellSurface,
  givenSurface,
  HELD,
  highlightWash,
  INK,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { n2cUpper } from "../game-id/desc-alphabet.ts";
import { glyphFont } from "../render/draw.ts";
import { liveErrors } from "../render/live-errors.ts";
import { NOTHING_TO_CLEAR, ringFits, textBox } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import { rulesOf } from "./answer.ts";
import { type Clues, type FillBoard, spaceOf } from "./board.ts";
import { ASKED_SPAN } from "./marks.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { bareDrawState, NO_MARGINS } from "./render/bare.ts";
import type { FillRenderModule } from "./render/setup.ts";
import type { FillRender } from "./render.ts";
import {
  crossedByDrawn,
  drawnOn,
  limitOn,
  lockedAt,
  type Spans,
  spanMost,
  spansOf,
} from "./spans.ts";
import type { SpansHighlights } from "./spans-hint.ts";
import { spansBorder } from "./spans-input.ts";

const PREFERRED_TILE_SIZE = 24;

const COL_LINE = FIRST_GAME_SLOT;
const COL_HELD = FIRST_GAME_SLOT + 1;
/** The face of an island that is settled, and the band under a line a mark
 * has locked: the surface a given sits on. */
const COL_SETTLED = FIRST_GAME_SLOT + 2;
/** The bevel of where a line could still go. */
const COL_POSSIBLE = FIRST_GAME_SLOT + 3;
/** The keyboard cursor, a wash, since green is an island a line is drawn
 * from. */
const COL_CURSOR_WASH = FIRST_GAME_SLOT + 4;
/** The face of an island with lines still to take. */
const COL_ISLAND = FIRST_GAME_SLOT + 5;

function colors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_LINE] = INK;
  out[COL_HELD] = HELD;
  out[COL_SETTLED] = givenSurface(background);
  out[COL_POSSIBLE] = mkhighlight(background).lowlight;
  // A wash, not the cursor ring: the green a ring takes is an island a line is
  // being drawn from.
  out[COL_CURSOR_WASH] = highlightWash(background);
  out[COL_ISLAND] = cellSurface(background);
  return out;
}

/** What a square draws of the line through it along one axis. */
interface LineLook {
  readonly count: number;
  readonly crossed: boolean;
  /** The limit written, or 0 for none. */
  readonly limit: number;
  readonly color: number;
  readonly locked: boolean;
  readonly possible: boolean;
  /** The line a hint's step asks about, ringed. */
  readonly ringed: boolean;
  /** The lines the step leaves here, or 0 where it draws none. */
  readonly adds: number;
  /** The limit the step sets, 0 the crosses, or `null` where it sets none. */
  readonly asks: number | null;
  /** A line the step reasons from, banded in the outline's ink. */
  readonly outlined: boolean;
  /** Which squares of a ringed line hold a crossing line's limit, which its
   * ring keeps clear of: a bit a square along it. */
  readonly clear: number;
}

interface IslandLook {
  readonly number: number;
  readonly ink: number;
  readonly face: number;
}

/** A line's look as one word, none as 0. */
const lineWord = (l: LineLook | null): number =>
  l === null
    ? 0
    : l.count |
      (l.crossed ? 8 : 0) |
      (l.limit << 4) |
      (l.color << 6) |
      (l.locked ? 1 << 11 : 0) |
      (l.possible ? 1 << 12 : 0) |
      (l.ringed ? 1 << 13 : 0) |
      (l.adds << 14) |
      (((l.asks ?? -1) + 1) << 17) |
      (l.outlined ? 1 << 20 : 0) |
      (l.clear << 21);

const islandWord = (i: IslandLook | null): number =>
  i === null ? 0 : i.number | (i.ink << 5) | (i.face << 10);

/** The islands and the lines a frame shows, read once. */
interface Scene {
  island(c: number): IslandLook | null;
  /** The line on edge `e` as square `c` shows it, or `null` where the edge is
   * on no line. */
  line(e: number, c: number): LineLook | null;
}

/** The ways out of a square, as `(dx, dy)`: left, right, up, down. */
const WAYS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** The stroke of a hint's ring. */
const ringStroke = (ts: number): number => Math.max(2, Math.floor(ts / 16));

/** How far across a ringed line its ring reaches: the whole square where the
 * step leaves more lines than two, so they stay apart inside it. */
const ringAcross = (ts: number, adds: number): number =>
  adds > 2 ? ts : Math.floor((ts * 7) / 8);

/** Draws a rectangle `long` along the line and `wide` across it, `at`
 * across the stretch from `(x, y)`. */
const barPainter =
  (dr: GameDrawing, x: number, y: number, across: boolean) =>
  (at: number, long: number, wide: number, color: number): void =>
    dr.drawRect(
      across ? { x, y: y + at, w: long, h: wide } : { x: x + at, y, w: wide, h: long },
      color,
    );

/** How `n` bars lie across a square: the gap between them, which shrinks
 * until the bundle fits in `fits`, and where the bundle starts. */
function bundleOf(ts: number, n: number, fits: number) {
  const lw = Math.floor(ts / 8);
  let gap = lw;
  const size = (): number => lw * n + gap * (n + 1);
  while (size() > fits && gap > 1) gap--;
  return { lw, gap, size: size(), at: Math.floor(ts / 2) - Math.floor(size() / 2) };
}

/** A pair of small crosses along a square's stretch of a line. */
function drawCrosses(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  across: boolean,
  color: number,
): void {
  const off = Math.floor((ts * 2) / 8);
  const side = Math.floor((ts * 3) / 8);
  for (const k of [1, 5]) {
    const along = Math.floor((ts * k) / 8);
    const at = across ? { x: x + along, y: y + side } : { x: x + side, y: y + along };
    const to = { x: at.x + off, y: at.y + off };
    dr.drawLine(at, to, color, 1);
    dr.drawLine({ x: to.x, y: at.y }, { x: at.x, y: to.y }, color, 1);
  }
}

/** Draws the board's own bars, crosses or bevel along a stretch of `len` from
 * `(x, y)`, running across or down. */
function drawLineLook(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  len: number,
  across: boolean,
  look: LineLook,
  crosses: boolean,
): void {
  if (look.crossed) {
    if (crosses) drawCrosses(dr, ts, x, y, across, look.color);
    return;
  }
  const n = look.count === 0 && look.possible ? 1 : look.count;
  if (n === 0) return;
  const bar = barPainter(dr, x, y, across);
  const { lw, gap, size, at } = bundleOf(ts, n, ts);
  if (look.locked && look.count > 0) bar(at, len, size, COL_SETTLED);
  if (look.outlined) {
    bar(at - 2, len, 2, COL_HINT_OUTLINE);
    bar(at + size, len, 2, COL_HINT_OUTLINE);
  }
  const color = look.count === 0 ? COL_POSSIBLE : look.color;
  for (let i = 0; i < n; i++) bar(at + gap + i * (lw + gap), len, lw, color);
}

/** Draws what a hint's step adds to a line, in the ring's `ink`: its new bars
 * beside those there, which stay where they are, or its crosses. */
function drawAdded(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  across: boolean,
  look: LineLook,
  ink: number,
): void {
  if (look.asks === 0) drawCrosses(dr, ts, x, y, across, ink);
  const added = look.adds - look.count;
  if (look.adds === 0 || added <= 0) return;
  const bar = barPainter(dr, x, y, across);
  const inner = ringAcross(ts, look.adds) - 2 * ringStroke(ts);
  if (look.count === 0) {
    const { lw, gap, at } = bundleOf(ts, added, inner);
    for (let i = 0; i < added; i++) bar(at + gap + i * (lw + gap), ts, lw, ink);
    return;
  }
  const there = bundleOf(ts, look.count, ts);
  const { lw } = there;
  const first = there.at + there.gap;
  const end = there.at + look.count * (lw + there.gap);
  // The new bars go to either side in turn, the far side first.
  const after = Math.ceil(added / 2);
  const before = added - after;
  const low = Math.floor(ts / 2) - Math.floor(inner / 2);
  let gap = there.gap;
  while (
    gap > 1 &&
    (first - before * (lw + gap) < low || end + after * (lw + gap) > low + inner)
  )
    gap--;
  for (let i = 0; i < after; i++) bar(end + gap + i * (lw + gap), ts, lw, ink);
  for (let i = 1; i <= before; i++) bar(first - i * (lw + gap), ts, lw, ink);
}

/** The texts that write a step's limit at `(x, y)` on a line already
 * carrying `bars`, clear of them: above a line across, and `≤` and the number
 * either side of one down. */
function limitClear(
  ts: number,
  x: number,
  y: number,
  limit: number,
  across: boolean,
  bars: number,
): ReturnType<typeof limitText>[] {
  const whole = limitText(ts, x, y, limit);
  if (bars === 0) return [whole];
  const { lw, gap, size } = bundleOf(ts, bars, ts);
  const clear = (Math.ceil((size - 2 * gap) / 2) || lw) + Math.floor(ts / 8);
  // Smaller than a limit written alone, so it keeps inside its ring.
  const options = glyphFont(Math.floor((ts * 7) / 20));
  if (across) return [{ ...whole, options, origin: { x, y: y - clear } }];
  return [
    { options, origin: { x: x - clear, y }, text: "≤" },
    { options, origin: { x: x + clear, y }, text: String(limit) },
  ];
}

/** How a limit is written, centered at `(x, y)`. */
const limitText = (ts: number, x: number, y: number, limit: number) => ({
  origin: { x, y },
  options: glyphFont(Math.floor((ts * 2) / 5)),
  text: `≤${limit}`,
});

/** An island's disc centered at `(x, y)`, its number where `numbered`. */
function drawIsland(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  look: IslandLook,
  numbered: boolean,
): void {
  const radius = Math.floor((ts * 12) / 20);
  dr.drawCircle({ x, y }, radius, look.ink, look.ink);
  dr.drawCircle({ x, y }, radius - Math.floor(ts / 8), look.face, look.face);
  if (!numbered) return;
  const size = Math.floor((ts * (look.number < 10 ? 7 : 5)) / 10);
  dr.drawText(
    { x, y },
    glyphFont(size),
    look.ink === COL_HELD ? COL_LINE : look.ink,
    String(look.number),
  );
}

export function spansRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
  previewed: (b: FillBoard<C>, ui: FillUi) => FillBoard<C>,
): FillRender<C> {
  const rules = rulesOf(module);
  const kind = play.spans?.clue ?? "";

  /** The islands and the spans a rule or Check & Save finds wrong. */
  function wrongOf(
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

  /** The islands whose lines sum to their numbers, and those short or over. */
  function drawnAt(b: FillBoard<C>): Int32Array {
    const spans = spansOf(module, b);
    const got = new Int32Array(b.w * b.h);
    for (const span of spans.list) {
      const n = drawnOn(b, span);
      got[span.a] += n;
      got[span.b] += n;
    }
    return got;
  }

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
      const got = drawnAt(b);
      return number.filter((n, c) => n > 0 && got[c] !== n).length;
    },
    keySwatch: () => null,
    redraw: (dr, ds, frame) => {
      const { state: b, ui, flash, mistakes } = frame;
      const ts = ds.tileSize;
      const border = spansBorder(ts);
      const half = Math.floor(ts / 2);
      const { w, h } = b;
      const sp = spaceOf(module, b);
      const spans = spansOf(module, b);
      const most = spanMost(module, b);
      const shown = previewed(b, ui);
      const wrong = wrongOf(b, spans, mistakes ?? []);
      const got = drawnAt(b);
      const held = ui.spanDrag?.live ? ui.spanDrag : null;
      const heldSpan = held !== null && held.span >= 0 ? spans.list[held.span] : null;
      // Each square is asked about once a frame, however often it is drawn.
      const tones = new Map<number, WinTone>();
      const tone = (c: number): WinTone => {
        const asked = tones.get(c) ?? flash.win(sweepStep(c % w, Math.floor(c / w)));
        tones.set(c, asked);
        return asked;
      };
      const marks = stepMarks(frame.hint);
      const ringed = new Set(marks.of("ring", ASKED_SPAN));
      const outlined = new Set(marks.of("outline", CELL).map((p) => p.y * w + p.x));
      const highlights = frame.hint?.highlights as SpansHighlights | undefined;
      const targets = highlights?.targets ?? [];
      // A line a sentence names, and one joining the islands of a group it
      // outlines.
      const banded = new Set([
        ...marks.of("outline", ASKED_SPAN),
        ...(highlights?.joins ?? []).filter((s) => {
          const { a, b: far } = spans.list[s];
          return outlined.has(a) && outlined.has(far);
        }),
      ]);

      /** The square of line `s` its limit is written on. */
      const limitSquare = (s: number): number => {
        const { middle } = spans.list[s];
        return middle[Math.floor((middle.length - 1) / 2)];
      };
      const target = new Map(targets.map((t) => [t.span, t]));
      /** The limit the step sets on line `s`, 0 the crosses, or `null`. */
      const asksOf = (s: number): number | null =>
        ringed.has(s) ? (target.get(s)?.limit ?? null) : null;
      /** The limit the board writes on line `s`, or 0 where it writes none. */
      const limitShown = (s: number): number => {
        const limit = limitOn(b, spans.list[s], most);
        return limit > 0 && limit < most ? limit : 0;
      };
      /** Whether a line crossing `s` on square `c` writes a limit there, the
       * step's counted where `asked`. */
      const crossingLimit = (s: number, c: number, asked: boolean): boolean =>
        spans.list.some(
          (_, t) =>
            t !== s &&
            limitSquare(t) === c &&
            (limitShown(t) > 0 || (asked && (asksOf(t) ?? 0) > 0)),
        );
      /** Where a limit on square `c` of line `s` is centered: apart from the
       * middle where the line crossing there writes one too. A limit the step
       * writes over the board's own goes where that is, and nothing of the
       * board's moves for one. */
      const limitAt = (s: number, c: number, across: boolean): Point => {
        const asked = limitShown(s) === 0 && (asksOf(s) ?? 0) > 0;
        const apart = crossingLimit(s, c, asked) ? Math.floor(ts / 4) : 0;
        return {
          x: border + (c % w) * ts + half - (across ? 0 : apart),
          y: border + Math.floor(c / w) * ts + half + (across ? -apart : apart),
        };
      };
      const lies = (s: number): boolean => spans.list[s].b - spans.list[s].a < w;
      /** The ring round line `s`, a pill along its squares. It holds the
       * limit the step writes there and keeps off those crossing it. */
      const ringOf = (s: number, adds: number) => {
        const { middle } = spans.list[s];
        const across = lies(s);
        const first = middle[0];
        const ox = border + (first % w) * ts;
        const oy = border + Math.floor(first / w) * ts;
        const along = middle.length * ts;
        const room = { x: ox, y: oy, w: across ? along : ts, h: across ? ts : along };
        // A label clear of the line's bars takes the whole square.
        const flanked =
          (asksOf(s) ?? 0) > 0 && limitShown(s) === 0 && drawnOn(b, spans.list[s]) > 0;
        const wide = flanked ? ts : ringAcross(ts, adds);
        const inset = Math.floor((ts - wide) / 2);
        const box = across
          ? { x: ox, y: oy + inset, w: along, h: wide }
          : { x: ox + inset, y: oy, w: wide, h: along };
        const enclose: Rect[] = [];
        const avoid: Rect[] = [];
        spans.list.forEach((_, t) => {
          const c = limitSquare(t);
          const limit = asksOf(t) || limitShown(t);
          if (limit === 0 || !middle.includes(c)) return;
          const at = limitAt(t, c, lies(t));
          // A step's limit written over no other is kept clear of the bars.
          const bars = limitShown(t) === 0 ? drawnOn(b, spans.list[t]) : 0;
          for (const { origin, options, text } of limitClear(
            ts,
            at.x,
            at.y,
            limit,
            lies(t),
            asksOf(t) ? bars : 0,
          ))
            (t === s ? enclose : avoid).push(textBox(origin, options, text));
        });
        // A square too small for a ring clear of its text still has its ring.
        const clear = { enclose, avoid };
        const fits = ringFits(box, clear, ringStroke(ts), room) !== null;
        return { box, clear: fits ? clear : NOTHING_TO_CLEAR, room };
      };

      const scene: Scene = {
        island(c) {
          if (spans.clue[c] < 0) return null;
          const lit = tone(c);
          const cursor = ui.cursor.visible && ui.cursor.y * w + ui.cursor.x === c;
          const ends =
            held !== null &&
            (c === held.from || c === heldSpan?.a || c === heldSpan?.b);
          return {
            number: spans.number[c],
            ink:
              lit !== WIN_NONE
                ? COL_LINE
                : ends
                  ? COL_HELD
                  : wrong.islands[c]
                    ? COL_ERROR
                    : outlined.has(c)
                      ? COL_HINT_OUTLINE
                      : COL_LINE,
            face:
              lit !== WIN_NONE
                ? winSlot(lit)
                : cursor
                  ? COL_CURSOR_WASH
                  : lockedAt(play, b, c) ||
                      (ui.satisfied !== false && got[c] === spans.number[c])
                    ? COL_SETTLED
                    : COL_ISLAND,
          };
        },
        line(e, c) {
          const s = spans.of[e];
          if (s < 0) return null;
          const span = spans.list[s];
          const of = s === held?.span ? shown : b;
          const count = drawnOn(of, span);
          const limit = limitOn(of, span, most);
          const lit = count > 0 ? tone(c) : WIN_NONE;
          let clear = 0;
          if (ringed.has(s))
            span.middle.forEach((m, k) => {
              if (crossingLimit(s, m, true)) clear |= 1 << (k % 11);
            });
          return {
            clear,
            count,
            crossed: limit === 0,
            limit: limit > 0 && limit < most ? limit : 0,
            asks: asksOf(s),
            outlined: banded.has(s),
            color:
              lit !== WIN_NONE
                ? winSlot(lit)
                : wrong.lines[s]
                  ? COL_ERROR
                  : s === held?.span
                    ? COL_HELD
                    : COL_LINE,
            locked: lockedAt(play, b, span.a) || lockedAt(play, b, span.b),
            possible:
              ui.possible === true &&
              count === 0 &&
              limit > 0 &&
              !crossedByDrawn(spans, b, span),
            ringed: ringed.has(s),
            adds: ringed.has(s) ? (target.get(s)?.lines ?? 0) : 0,
          };
        },
      };

      /** Square `(x, y)` as a rectangle, grown into the margin beside it. */
      const rectOf = (x: number, y: number): Rect => {
        const left = x === 0 ? 0 : border + x * ts;
        const top = y === 0 ? 0 : border + y * ts;
        const right = x === w - 1 ? w * ts + 2 * border : border + (x + 1) * ts;
        const bottom = y === h - 1 ? h * ts + 2 * border : border + (y + 1) * ts;
        return { x: left, y: top, w: right - left, h: bottom - top };
      };

      /** What square `c` shows: its island, or the lines through it and the
       * islands beside it; and the words its tile is keyed by. */
      const squareOf = (c: number) => {
        const x = c % w;
        const y = Math.floor(c / w);
        const own = scene.island(c);
        const beside = WAYS.map(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          return nx >= 0 && nx < w && ny >= 0 && ny < h
            ? { n: ny * w + nx, e: sp.edgeOf(c, ny * w + nx) }
            : null;
        });
        // A square with no island shows the lines through it; an island's
        // shows the half of each line that reaches it.
        const lines = beside.map((at) =>
          at === null ? null : scene.line(at.e, own === null ? c : at.n),
        );
        const across = own === null ? (lines[0] ?? lines[1]) : null;
        const down = own === null ? (lines[2] ?? lines[3]) : null;
        const around =
          own === null
            ? beside.map((at) => (at === null ? null : scene.island(at.n)))
            : [];
        const words =
          own === null
            ? [lineWord(across), lineWord(down), ...around.map(islandWord)]
            : [islandWord(own), ...lines.map(lineWord), 0];
        return { own, beside, lines, across, down, around, words };
      };
      type Square = ReturnType<typeof squareOf>;

      /** A square with no island: the lines through it, the islands beside it,
       * and the limits and rings written on it. */
      const drawOpen = (c: number, ox: number, oy: number, sq: Square): void => {
        const { beside, across, down, around } = sq;
        // Where bars cross bevels or crosses, the bars are drawn last.
        const both = [
          { look: across, across: true },
          { look: down, across: false },
        ].sort((p, q) => (p.look?.count ?? 0) - (q.look?.count ?? 0));
        for (const { look, across: flat } of both)
          if (look !== null) drawLineLook(dr, ts, ox, oy, ts, flat, look, true);
        around.forEach((island, k) => {
          if (island === null) return;
          const [dx, dy] = WAYS[k];
          drawIsland(dr, ts, ox + dx * ts + half, oy + dy * ts + half, island, false);
        });
        const lineAt = (flat: boolean): number =>
          spans.of[beside[flat ? 0 : 2]?.e ?? 0];
        /** Patches the board under limit `limit` of the line, and writes
         * it in `color`: no patch where `patched` is false. */
        const drawLimit = (
          flat: boolean,
          limit: number,
          color: number,
          patched: boolean,
          bars = 0,
        ): void => {
          const s = lineAt(flat);
          if (limitSquare(s) !== c) return;
          const at = limitAt(s, c, flat);
          const bw = Math.floor((ts * 3) / 4);
          if (patched)
            dr.drawRect(
              {
                x: at.x - Math.floor(bw / 2),
                y: at.y - Math.floor(half / 2),
                w: bw,
                h: half,
              },
              COL_BACKGROUND,
            );
          if (limit === 0) return;
          for (const { origin, options, text } of limitClear(
            ts,
            at.x,
            at.y,
            limit,
            flat,
            bars,
          ))
            dr.drawText(origin, options, color, text);
        };
        for (const { look, across: flat } of both)
          if (look?.limit) drawLimit(flat, look.limit, look.color, true);
        // Last, so neither an island's rim nor a bar covers a ring. Every
        // square of a ringed line draws the one ring in its own clip.
        for (const { look, across: flat } of both) {
          if (look === null || !look.ringed) continue;
          const { box, clear, room } = ringOf(lineAt(flat), look.adds);
          dr.drawRing(box, clear, ringStroke(ts), {
            room,
            inside: (ink) => {
              // A step's limit is written over the line's bars, and takes
              // the place of one the board writes.
              if (look.asks !== null) {
                const patched = look.limit > 0;
                drawLimit(flat, look.asks, ink, patched, patched ? 0 : look.count);
              }
              drawAdded(dr, ts, ox, oy, flat, look, ink);
            },
          });
        }
      };

      /** An island's square: the half of each line that reaches it, and the
       * island. */
      const drawIslandSquare = (
        ox: number,
        oy: number,
        lines: Square["lines"],
        own: IslandLook,
      ): void => {
        lines.forEach((look, k) => {
          if (look === null) return;
          const [dx, dy] = WAYS[k];
          const flat = dy === 0;
          drawLineLook(
            dr,
            ts,
            dx > 0 ? ox + ts - half : ox,
            dy > 0 ? oy + ts - half : oy,
            half,
            flat,
            look,
            false,
          );
        });
        drawIsland(dr, ts, ox + half, oy + half, own, true);
      };

      for (let c = 0; c < w * h; c++) {
        const sq = squareOf(c);
        const [k0, k1, k2, k3, k4, k5] = sq.words;
        if (!ds.tiles.changed(c, k0, k1, k2, k3, k4, k5)) continue;

        const x = c % w;
        const y = Math.floor(c / w);
        const rect = rectOf(x, y);
        const ox = border + x * ts;
        const oy = border + y * ts;
        dr.clip(rect);
        dr.drawRect(rect, COL_BACKGROUND);
        if (sq.own === null) drawOpen(c, ox, oy, sq);
        else drawIslandSquare(ox, oy, sq.lines, sq.own);
        dr.unclip();
        dr.drawUpdate(rect);
      }
    },
  };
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
