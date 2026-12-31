/**
 * An open cell's notes (`play.notes`), in a grid within it, each the hint
 * strikes crossed through in its own color, so it still reads as the
 * player's. On a board drawn as pictures each note is its value's piece,
 * small, in a two-by-two grid (`cell-text.ts`'s `pictureSlots`), or, where
 * every piece points, each on the side it points to (`pointedSlot`).
 */

import type { GameDrawing } from "../../../contract/game.ts";
import type { Rect } from "../../../contract/types.ts";
import { drawStrike, glyphFont, strikeClearance } from "../../../render/draw.ts";
import { JOIN_DOWN, JOIN_LEFT, JOIN_RIGHT, JOIN_UP } from "../../../render/piece.ts";
import { surfaceOf } from "../../../render/pieces/painter.ts";
import { NOTHING_TO_CLEAR } from "../../../render/ring.ts";
import type { FillBoard } from "../../board.ts";
import type { FillUi } from "../../play.ts";
import type { Placed } from "../palette.ts";
import { BALL, JOIN_SHIFT, NOTES_MODE } from "../tile-word.ts";
import type { TileFrame } from "./layer.ts";

/** The values a note word holds, least first. */
export const notesIn = (noteWord: number): number[] => {
  const out: number[] = [];
  for (let v = 1; v < 32; v++) if (noteWord & (1 << v)) out.push(v);
  return out;
};

/** Cell `i`'s note word: its notes, and `NOTES_MODE` where the selection,
 * on it (`selected`), takes notes, or is armed for one. */
export const noteKey = (
  b: FillBoard,
  i: number,
  selected: boolean,
  ui: FillUi,
): number =>
  (b.pencil?.[i] ?? 0) |
  (selected && (ui.notes?.on || ui.armed === "note") ? NOTES_MODE : 0);

/** The steps across to the side each join names. */
const ACROSS: ReadonlyMap<number, readonly [number, number]> = new Map([
  [JOIN_UP, [0, -1]],
  [JOIN_RIGHT, [1, 0]],
  [JOIN_DOWN, [0, 1]],
  [JOIN_LEFT, [-1, 0]],
]);

/** A struck part's glyph (`play.click.strike`), upstream Magnets' `?` at
 * its size, centered on the side the cell's join names, where its part's
 * other square draws the rest of it, or on the cell. */
export function paintStrike(
  color: number,
  glyph: string,
  { dr, ts, tx, ty, lineWord }: TileFrame,
): void {
  const [dx, dy] = ACROSS.get((lineWord >> JOIN_SHIFT) & 0xf) ?? [0, 0];
  const half = Math.floor(ts / 2);
  dr.drawText(
    { x: tx + half + dx * half, y: ty + half + dy * half },
    glyphFont(Math.floor((7 * ts) / 10)),
    color,
    glyph,
  );
}

/** Where each of `count` values' notes goes on a board where every value has
 * a place of its own, whatever else the cell notes: the cell's surface cut
 * into the columns and lines that leave a note's shorter side longest, wasting
 * fewest places. Such a note is a block of color, so it need not be square. */
function placedSlots(tile: Rect, count: number): Rect[] {
  const area = surfaceOf(tile);
  let best = { across: 1, side: 0, waste: 0 };
  for (let across = 1; across <= count; across++) {
    const down = Math.ceil(count / across);
    const side = Math.min(area.w / across, area.h / down);
    const waste = across * down - count;
    if (side > best.side || (side === best.side && waste < best.waste))
      best = { across, side, waste };
  }
  const { across } = best;
  const down = Math.ceil(count / across);
  const xOf = (i: number) => area.x + Math.floor((i * area.w) / across);
  const yOf = (i: number) => area.y + Math.floor((i * area.h) / down);
  return Array.from({ length: count }, (_, j) => {
    const [i, k] = [j % across, Math.floor(j / across)];
    return { x: xOf(i), y: yOf(k), w: xOf(i + 1) - xOf(i), h: yOf(k + 1) - yOf(k) };
  });
}

/** A frame round a note's place, in the hint's ink. */
function ringNote(dr: GameDrawing, box: Rect, ts: number): void {
  dr.drawRing(box, NOTHING_TO_CLEAR, Math.max(2, ts >> 4));
}

/** Where the notes `shown` go, drawn as `pieces`: each in its value's place
 * of `places` where it has one; where every piece points, each on the side it
 * points to, whatever else the cell notes; else filling the cell in turn. */
function pictureBoxes(
  { lay, ts, at, tile, part }: TileFrame,
  places: number,
  shown: readonly number[],
  pieces: readonly (Placed | null)[],
): Rect[] {
  const walls = part?.walls ?? null;
  if (places > 0) {
    const all = placedSlots(tile, places);
    return shown.map((v) => all[v - 1]);
  }
  const ways = pieces.map((p) => p?.painter.points ?? null);
  return ways.every((way): way is readonly [number, number] => way !== null)
    ? ways.map((way) => lay.pointedSlot(ts, at, walls, way))
    : lay.pictureSlots(ts, at, walls, shown.length);
}

/** One note as its piece `placed` in `box`, or its glyph where it has none,
 * and its glyph over the piece where `labeled`. */
function drawPictureNote(
  dr: GameDrawing,
  COL_PENCIL: number,
  box: Rect,
  placed: Placed | null,
  glyph: () => string,
  labeled: boolean,
): void {
  // The piece is drawn in three quarters of its tile: a tile a third
  // larger than the slot fills it.
  const side = Math.min(box.w, box.h);
  const grown = Math.floor((side * 4) / 3);
  const inset = Math.floor((grown - side) / 2);
  const piece = { x: box.x - inset, y: box.y - inset, w: grown, h: grown };
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  if (placed?.painter.note !== undefined) placed.painter.note(dr, box, placed.slot);
  else if (placed !== null) placed.painter.paint(dr, piece, placed.slot, false);
  else dr.drawText(middle, glyphFont(Math.floor(box.w / 2)), COL_PENCIL, glyph());
  const ink = placed?.painter.label;
  if (labeled && placed !== null && ink !== undefined)
    dr.drawText(middle, glyphFont(Math.floor(side * 0.7)), placed.slot[ink], glyph());
}

/** A cell's notes, each its glyph; or where `pieceOf` is given, the board
 * drawn as pictures, each its value's piece. A note the hint strikes is
 * crossed, and one it rings has the ring round its place. */
export function paintNotes(
  COL_PENCIL: number,
  COL_HINT_STRIKE: number,
  frame: TileFrame,
  {
    glyph,
    pieceOf,
    places,
    labeled,
  }: {
    readonly glyph: (v: number) => string;
    readonly pieceOf: ((v: number) => Placed | null) | null;
    /** The number of values, where each has a place of its own, else 0. */
    readonly places: number;
    /** Whether each piece is numbered. */
    readonly labeled: boolean;
  },
): void {
  const { dr, ts, at, tile, word, lineWord, noteWord, part, struck, ringed, lay } =
    frame;
  if ((word & 0xff) !== 0) return;
  const shown = notesIn(noteWord);
  if (pieceOf !== null) {
    const pieces = shown.map(pieceOf);
    const boxes = pictureBoxes(frame, places, shown, pieces);
    boxes.forEach((box, j) => {
      const placed = pieces[j];
      const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      drawPictureNote(dr, COL_PENCIL, box, placed, () => glyph(shown[j]), labeled);
      if (ringed & (1 << shown[j])) ringNote(dr, box, ts);
      if (struck & (1 << shown[j]))
        drawStrike(
          dr,
          middle,
          Math.floor((Math.min(box.w, box.h) * 2) / 3),
          COL_HINT_STRIKE,
          tile,
          {
            slant: true,
          },
        );
    });
    return;
  }
  lay
    .noteSlots(ts, at, part?.walls ?? null, shown.length, (lineWord & BALL) !== 0)
    .forEach(({ origin, options }, j) => {
      const strikes = (struck & (1 << shown[j])) !== 0;
      dr.drawText(
        origin,
        strikes ? { ...options, clearRadius: strikeClearance(options.size) } : options,
        COL_PENCIL,
        glyph(shown[j]),
      );
      if (strikes) drawStrike(dr, origin, options.size, COL_HINT_STRIKE, tile);
      if (ringed & (1 << shown[j])) {
        const side = options.size;
        const { x, y } = origin;
        ringNote(dr, { x: x - side / 2, y: y - side / 2, w: side, h: side }, ts);
      }
    });
}
