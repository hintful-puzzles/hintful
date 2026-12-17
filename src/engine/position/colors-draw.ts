/**
 * A planning game's drawing where its description draws `colors`: a layer
 * whose value is a color, each square flat in the palette's free colors, with
 * a line where two neighbors differ (`bounds: unlike`). The cursor and a mark
 * on a square are black, as they are read against a square of any color.
 */

import { BLACK, FREE, FREE_NAMES } from "../color/colors.ts";
import { surfaceGrid } from "../color/palette.ts";
import { COL_HINT_OUTLINE, FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { ColorWord } from "../contract/color-word.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Rect } from "../contract/types.ts";
import { drawRectOutline } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import {
  drawCellRing,
  drawMarkSides,
  type MarkBand,
  MarkOutlines,
} from "../render/hint-mark.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

/** What a board of colored squares draws. */
export interface ColorsDraw {
  /** The layer whose value at a square is its color, and where a line is
   * drawn between two squares. */
  readonly colors: {
    readonly layer: string;
    readonly bounds: "unlike" | "joined";
    /** The value `joined` leaves bare, which no color names. */
    readonly empty?: number;
  };
}

/** The cell of `board` that its win flash spreads from. */
export type WaveSource = (board: PositionBoard<unknown>) => number;

/** Each square's steps from `waveSource`'s cell, across and down: a board won
 * by being one color is one region. With none, the diagonal's. */
export function waveStep(
  waveSource: WaveSource | null,
  board: PositionBoard<unknown>,
): (x: number, y: number) => number {
  const source = waveSource?.(board) ?? null;
  return source === null
    ? sweepStep
    : (x, y) =>
        Math.abs(x - (source % board.w)) + Math.abs(y - Math.floor(source / board.w));
}

/** The cursor and a mark on a square. */
export const COL_ON_SQUARE = FIRST_GAME_SLOT;
/** The line between two squares of different colors, and the frame. */
export const COL_BOUND = FIRST_GAME_SLOT + 1;
/** A square of value `v` paints `COL_SQUARE + v`. */
export const COL_SQUARE = FIRST_GAME_SLOT + 2;

/** The most values a layer of colors may hold: one a free color. */
export const MOST_COLORS = FREE.length;

export function colorsColors(background: Color): Color[] {
  const out = rolePalette(background);
  // `BLACK`, not ink: a mark is read against a square, not the board, and
  // stays black in both schemes.
  out[COL_ON_SQUARE] = BLACK;
  out[COL_BOUND] = surfaceGrid(background);
  FREE.forEach((c, i) => {
    out[COL_SQUARE + i] = c;
  });
  return out;
}

/** How a hint says value `v`: by the name of its color, so the word and the
 * square come from one place. */
export const colorWord = (v: number): ColorWord => FREE_NAMES[v];

/** How a hint says value `v` of `draw`'s layer: the first color is the value
 * after `empty`, where the board has one. */
export function colorWordOf({ colors }: ColorsDraw): (v: number) => ColorWord {
  const { empty } = colors;
  return empty === undefined ? colorWord : (v) => FREE_NAMES[v - empty - 1];
}

/** Never zero: a phone's tile is under 32 pixels, and the line between two
 * colors is drawn there too. */
const lineWidth = (ts: number): number => Math.max(1, Math.floor(ts / 32));

// A square's sides and corners where its neighbor there is of another color
// or off the board: its four sides, then its four corners from the top left,
// clockwise.
const LEFT = 1;
const RIGHT = 2;
const UP = 4;
const DOWN = 8;
const UP_LEFT = 16;
const UP_RIGHT = 32;
const DOWN_RIGHT = 64;
const DOWN_LEFT = 128;

/** What one square shows. */
interface Square {
  readonly value: number;
  /** The sides and corners it draws a line on. */
  readonly edges: number;
  readonly cursor: boolean;
  readonly stripes: boolean;
  readonly tone: WinTone;
}

/** A square's cache key, beside its hint mark sides (a byte). */
const drawnKey = (s: Square, sides: number): number =>
  s.value |
  (s.edges << 4) |
  (s.cursor ? 1 << 12 : 0) |
  (s.stripes ? 1 << 13 : 0) |
  (s.tone << 14) |
  (sides << 16);

/** The sides and corners of square `(x, y)` where its neighbor holds
 * another value than it, or there is none. */
function edgesOf(
  values: ArrayLike<number>,
  w: number,
  h: number,
  x: number,
  y: number,
) {
  const v = values[y * w + x];
  const unlike = (dx: number, dy: number): boolean => {
    const nx = x + dx;
    const ny = y + dy;
    return nx < 0 || ny < 0 || nx >= w || ny >= h || values[ny * w + nx] !== v;
  };
  return (
    (unlike(-1, 0) ? LEFT : 0) |
    (unlike(1, 0) ? RIGHT : 0) |
    (unlike(0, -1) ? UP : 0) |
    (unlike(0, 1) ? DOWN : 0) |
    (unlike(-1, -1) ? UP_LEFT : 0) |
    (unlike(1, -1) ? UP_RIGHT : 0) |
    (unlike(1, 1) ? DOWN_RIGHT : 0) |
    (unlike(-1, 1) ? DOWN_LEFT : 0)
  );
}

/** Paint the board `draw` describes, its win flash spreading from
 * `waveSource`'s cell, or along the diagonal where there is none. */
export function redrawColors<P extends Layers, B, M>(
  draw: ColorsDraw,
  waveSource: WaveSource | null,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const b = border(ts);
  const line = lineWidth(ts);
  // The frame, as heavy as the line between two colors, which the squares on
  // the edge draw inside it.
  if (ds.tiles.firstFrame())
    dr.drawRect(
      { x: b - line, y: b - line, w: ts * w + 2 * line, h: ts * h + 2 * line },
      COL_BOUND,
    );

  const values = state.position[draw.colors.layer];
  const named = stepMarks(hint ?? frame.deadEnd);
  const marks = new MarkOutlines(named.of("ring", CELL), named.of("outline", CELL), {
    words: named,
  });
  const striped = new Set(named.of("stripes", CELL).map((p) => p.y * w + p.x));
  const step = waveStep(waveSource, state.board);

  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = (c - x) / w;
    const square: Square = {
      value: values[c],
      edges: edgesOf(values, w, h, x, y),
      cursor: ui.cursor?.visible === true && ui.cursor.x === x && ui.cursor.y === y,
      stripes: striped.has(c),
      tone: flash.win(step(x, y)),
    };
    if (!ds.tiles.changed(c, drawnKey(square, marks.packed(x, y)))) continue;
    const box: Rect = { x: x * ts + b, y: y * ts + b, w: ts, h: ts };
    drawSquare(dr, box, ts, line, square);
    // Inside the lines, which this square draws, so a mark never covers the
    // line between two colors.
    const inner: Rect = {
      x: box.x + line,
      y: box.y + line,
      w: ts - 2 * line,
      h: ts - 2 * line,
    };
    const band: MarkBand = { box: inner, outer: 0, inner: Math.max(2, ts >> 4) };
    drawMarkSides(dr, band, marks.evidenceSides(x, y), COL_HINT_OUTLINE);
    if (marks.targetSides(x, y)) drawCellRing(dr, band, NOTHING_TO_CLEAR);
    dr.drawUpdate(box);
  }
}

/** A square's color, its stripes, its lines and the cursor. */
function drawSquare(
  dr: GameDrawing,
  box: Rect,
  ts: number,
  line: number,
  { value, edges, cursor, stripes, tone }: Square,
): void {
  dr.drawRect(box, tone ? winSlot(tone) : COL_SQUARE + value);
  if (stripes) dr.drawHatch(box, hatchPeriod(ts));
  const { x, y } = box;
  const far = ts - line;
  const lines: readonly [number, Rect][] = [
    [LEFT, { x, y, w: line, h: ts }],
    [RIGHT, { x: x + far, y, w: line, h: ts }],
    [UP, { x, y, w: ts, h: line }],
    [DOWN, { x, y: y + far, w: ts, h: line }],
    [UP_LEFT, { x, y, w: line, h: line }],
    [UP_RIGHT, { x: x + far, y, w: line, h: line }],
    [DOWN_RIGHT, { x: x + far, y: y + far, w: line, h: line }],
    [DOWN_LEFT, { x, y: y + far, w: line, h: line }],
  ];
  for (const [edge, r] of lines) if (edges & edge) dr.drawRect(r, COL_BOUND);
  if (cursor) {
    const inset = Math.floor(ts / 8);
    const side = ts - 2 * inset;
    drawRectOutline(
      dr,
      { x: x + inset, y: y + inset, w: side, h: side },
      COL_ON_SQUARE,
    );
  }
}
