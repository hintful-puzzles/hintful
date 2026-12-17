/**
 * The pieces a board of spans is drawn with (`draw.ts`): its colors, an island's disc, a line's bars and crosses, a hint's added bars and a limit's text, and the words a square's tile is keyed by.
 */

import { mkhighlight } from "../../color/color-mkhighlight.ts";
import {
  cellSurface,
  givenSurface,
  HELD,
  highlightWash,
  INK,
} from "../../color/palette.ts";
import { COL_HINT_OUTLINE, FIRST_GAME_SLOT, rolePalette } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color } from "../../contract/types.ts";
import { glyphFont } from "../../render/draw.ts";

export const COL_LINE = FIRST_GAME_SLOT;

export const COL_HELD = FIRST_GAME_SLOT + 1;

/** The face of an island that is settled, and the band under a line a mark
 * has locked: the surface a given sits on. */
export const COL_SETTLED = FIRST_GAME_SLOT + 2;

/** The bevel of where a line could still go. */
const COL_POSSIBLE = FIRST_GAME_SLOT + 3;

/** The keyboard cursor, a wash, since green is an island a line is drawn
 * from. */
export const COL_CURSOR_WASH = FIRST_GAME_SLOT + 4;

/** The face of an island with lines still to take. */
export const COL_ISLAND = FIRST_GAME_SLOT + 5;

export function colors(background: Color): Color[] {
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
export interface LineLook {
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

export interface IslandLook {
  readonly number: number;
  readonly ink: number;
  readonly face: number;
}

/** A line's look as one word, none as 0. */
export const lineWord = (l: LineLook | null): number =>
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

export const islandWord = (i: IslandLook | null): number =>
  i === null ? 0 : i.number | (i.ink << 5) | (i.face << 10);

/** The ways out of a square, as `(dx, dy)`: left, right, up, down. */
export const WAYS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** The stroke of a hint's ring. */
export const ringStroke = (ts: number): number => Math.max(2, Math.floor(ts / 16));

/** How far across a ringed line its ring reaches: the whole square where the
 * step leaves more lines than two, so they stay apart inside it. */
export const ringAcross = (ts: number, adds: number): number =>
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

/** A stretch of a line from `(x, y)`, running across or down. */
interface Run {
  readonly x: number;
  readonly y: number;
  readonly across: boolean;
}

/** Draws the board's own bars, crosses or bevel along the stretch `run`. */
export function drawLineLook(
  dr: GameDrawing,
  ts: number,
  run: Run & { readonly len: number },
  look: LineLook,
  crosses: boolean,
): void {
  const { x, y, len, across } = run;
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
export function drawAdded(
  dr: GameDrawing,
  ts: number,
  run: Run,
  look: LineLook,
  ink: number,
): void {
  const { x, y, across } = run;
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
export function limitClear(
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
export const limitText = (ts: number, x: number, y: number, limit: number) => ({
  origin: { x, y },
  options: glyphFont(Math.floor((ts * 2) / 5)),
  text: `≤${limit}`,
});

/** An island's disc centered at `(x, y)`, its number where `numbered`. */
export function drawIsland(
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
