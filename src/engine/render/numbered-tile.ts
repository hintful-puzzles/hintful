/**
 * A raised tile with its number on it, as a game of sliding numbers draws one,
 * and the hint's marks on its face. The marks are drawn with the tile, so they
 * ride its slide.
 */

import { COL_HINT_OUTLINE } from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { DrawTextOptions, Point, Rect } from "../contract/types.ts";
import { drawRaisedTile, glyphFont, raisedBevelWidth } from "./draw.ts";
import { drawMarkSides, MARK_ALL } from "./hint-mark.ts";
import { textBox } from "./ring.ts";

/** The colors of a numbered tile but its face, which the win flash changes. */
export interface NumberedTileInks {
  readonly text: number;
  readonly highlight: number;
  readonly lowlight: number;
}

/** A tile's face inside its bevel, where its marks go. */
function faceBox(ts: number, { x, y }: Point): Rect {
  const hw = raisedBevelWidth(ts);
  return { x: x + hw, y: y + hw, w: ts - 2 * hw, h: ts - 2 * hw };
}

const markWidth = (ts: number): number => Math.max(2, Math.floor(ts / 16));

/** Where a tile's number is drawn, for the tile and for a ring round it. */
function numberText(
  ts: number,
  { x, y }: Point,
): { origin: Point; options: DrawTextOptions } {
  return { origin: { x: x + ts / 2, y: y + ts / 2 }, options: glyphFont(ts / 3) };
}

/** The hint's ring on the face of the tile at `at`, round its number, or in
 * an empty square, where `tile` is `null`. */
export function ringTileFace(
  dr: GameDrawing,
  ts: number,
  at: Point,
  tile: number | null,
): void {
  const { origin, options } = numberText(ts, at);
  const enclose = tile === null ? [] : [textBox(origin, options, String(tile))];
  dr.drawRing(faceBox(ts, at), { enclose, avoid: [] }, markWidth(ts));
}

/** The hint's outline on the face of the tile at `at`, or in an empty square
 * where its face would be. */
export function outlineTileFace(dr: GameDrawing, ts: number, at: Point): void {
  const band = { box: faceBox(ts, at), outer: 0, inner: markWidth(ts) };
  drawMarkSides(dr, band, MARK_ALL, COL_HINT_OUTLINE);
}

/** The tile numbered `tile`, its top left corner at `at`. */
export function drawNumberedTile(
  dr: GameDrawing,
  ts: number,
  at: Point,
  tile: number,
  { face, ringed }: { face: number; ringed: boolean },
  inks: NumberedTileInks,
): void {
  drawRaisedTile(dr, { ...at, w: ts, h: ts }, ts, face, inks.highlight, inks.lowlight);
  const { origin, options } = numberText(ts, at);
  dr.drawText(origin, options, inks.text, String(tile));
  if (ringed) ringTileFace(dr, ts, at, tile);
}
