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
  ERROR_WASH,
  givenSurface,
  HELD,
  HINT_RING,
  highlightWash,
  INK,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Rect } from "../contract/types.ts";
import { n2cUpper } from "../game-id/desc-alphabet.ts";
import { glyphFont } from "../render/draw.ts";
import { liveErrors } from "../render/live-errors.ts";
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
/** A broken rule or a line Check & Save found wrong: the error's wash, not
 * its full red, since it is the ink of bars and numbers. */
const COL_WRONG = FIRST_GAME_SLOT + 4;
/** The keyboard cursor, a wash, since green is an island a line is drawn
 * from. */
const COL_CURSOR_WASH = FIRST_GAME_SLOT + 5;
/** The face of an island with lines still to take. */
const COL_ISLAND = FIRST_GAME_SLOT + 6;
/** The band round a line a hint's step asks about, and the lines it adds. */
const COL_RING = FIRST_GAME_SLOT + 7;

function colors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_LINE] = INK;
  out[COL_HELD] = HELD;
  out[COL_SETTLED] = givenSurface(background);
  out[COL_POSSIBLE] = mkhighlight(background).lowlight;
  out[COL_WRONG] = ERROR_WASH;
  out[COL_CURSOR_WASH] = highlightWash(background);
  out[COL_ISLAND] = cellSurface(background);
  out[COL_RING] = HINT_RING;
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
  /** The line a hint's step asks about, banded. */
  readonly ringed: boolean;
  /** The lines the step leaves here, or 0 where it draws none. */
  readonly adds: number;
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
      (l.adds << 14);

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

/** Draws a line's bars, crosses or bevel along a stretch of `len` from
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
  /** A rectangle `long` along the line and `wide` across it, `at` across. */
  const bar = (at: number, long: number, wide: number, color: number): void =>
    dr.drawRect(
      across ? { x, y: y + at, w: long, h: wide } : { x: x + at, y, w: wide, h: long },
      color,
    );
  const lw = Math.floor(ts / 8);
  if (look.crossed && !look.ringed) {
    if (!crosses) return;
    const off = Math.floor((ts * 2) / 8);
    const side = Math.floor((ts * 3) / 8);
    for (const k of [1, 5]) {
      const along = Math.floor((ts * k) / 8);
      const at = across ? { x: x + along, y: y + side } : { x: x + side, y: y + along };
      const to = { x: at.x + off, y: at.y + off };
      dr.drawLine(at, to, look.color, 1);
      dr.drawLine({ x: to.x, y: at.y }, { x: at.x, y: to.y }, look.color, 1);
    }
    return;
  }
  const n = look.adds || (look.count === 0 && look.possible ? 1 : look.count);
  // A limit a step asks for has no bar to band, so the band holds one's room.
  const room = n || (look.ringed ? 1 : 0);
  if (room === 0) return;
  // The gap between bars shrinks until the bundle fits the square.
  let gap = lw;
  const bundle = (): number => lw * room + gap * (room + 1);
  while (bundle() > ts) gap--;
  let at = Math.floor(ts / 2) - Math.floor(bundle() / 2);
  if (look.locked && look.count > 0) bar(at, len, bundle(), COL_SETTLED);
  if (look.ringed) {
    bar(at - 2, len, 2, COL_RING);
    bar(at + bundle(), len, 2, COL_RING);
  }
  const color = look.count === 0 && look.adds === 0 ? COL_POSSIBLE : look.color;
  for (let i = 0; i < n; i++, at += lw + gap)
    bar(at + gap, len, lw, look.adds > 0 && i >= look.count ? COL_RING : color);
}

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
      const tone = (c: number): WinTone =>
        flash.win(sweepStep(c % w, Math.floor(c / w)));
      const marks = stepMarks(frame.hint);
      const ringed = new Set(marks.of("ring", ASKED_SPAN));
      const outlined = new Set(marks.of("outline", CELL).map((p) => p.y * w + p.x));
      const targets =
        (frame.hint?.highlights as SpansHighlights | undefined)?.targets ?? [];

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
                    ? COL_WRONG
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
          return {
            count,
            crossed: limit === 0,
            limit: limit > 0 && limit < most ? limit : 0,
            color:
              lit !== WIN_NONE
                ? winSlot(lit)
                : wrong.lines[s]
                  ? COL_WRONG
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
            adds: ringed.has(s) ? (targets.find((t) => t.span === s)?.lines ?? 0) : 0,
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

      for (let c = 0; c < w * h; c++) {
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
        const [k0, k1, k2, k3, k4, k5] = words;
        if (!ds.tiles.changed(c, k0, k1, k2, k3, k4, k5)) continue;

        const rect = rectOf(x, y);
        const ox = border + x * ts;
        const oy = border + y * ts;
        dr.clip(rect);
        dr.drawRect(rect, COL_BACKGROUND);
        if (own === null) {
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
          for (const { look, across: flat } of both) {
            const span =
              look === null ? null : spans.list[spans.of[beside[flat ? 0 : 2]?.e ?? 0]];
            // The middle of the line's squares.
            if (
              !look?.limit ||
              !span ||
              span.middle[Math.floor((span.middle.length - 1) / 2)] !== c
            )
              continue;
            const apart = across?.limit && down?.limit ? Math.floor(ts / 4) : 0;
            const cx = ox + half - (flat ? 0 : apart);
            const cy = oy + half + (flat ? -apart : apart);
            const bw = Math.floor((ts * 3) / 4);
            dr.drawRect(
              {
                x: cx - Math.floor(bw / 2),
                y: cy - Math.floor(half / 2),
                w: bw,
                h: half,
              },
              COL_BACKGROUND,
            );
            dr.drawText(
              { x: cx, y: cy },
              glyphFont(Math.floor((ts * 2) / 5)),
              look.color,
              `≤${look.limit}`,
            );
          }
        } else {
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
        }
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
