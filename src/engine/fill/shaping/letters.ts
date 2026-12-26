/** What a square of a board whose shapes are laid shows beside its own marks: the
 * letter the player penciled there, and the shape held over it, before it is laid. */

import { PENTOMINO_LETTERS } from "../../board/pentominoes.ts";
import { glyphFont } from "../../render/draw.ts";
import { drawMarkSides, outlineSides } from "../../render/hint-mark.ts";
import type { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { FillUi } from "../play.ts";
import type { TileFrame } from "../render/layers/layer.ts";
import { listOf } from "../space.ts";
import { heldSquares, strokeEdit } from "./input.ts";
import { letterSlot } from "./state.ts";
import { shapingUi } from "./ui.ts";

/** A square's word: one more than its letter, one more than the shape held
 * over it, and the sides of that shape's outline. */
const LETTER = 0xf;
const HELD_SHIFT = 4;
const SIDES_SHIFT = 8;

/** The squares of board `b` whose clue of `kind` is the picked shape's
 * letter. */
export function squaresOfShape(b: FillBoard, kind: string, ui: FillUi): number[] {
  const { picked } = shapingUi.of(ui);
  const { at, v } = listOf(b.dealt, kind);
  return picked < 0 ? [] : [...at].filter((_, k) => v[k] === picked);
}

/** Packs into `into`, a word a square, what board `b` shows of its letters,
 * the stroke under way among them, and of the shape held. */
export function packShaped(
  module: FillModule,
  into: OverlaySidecar,
  b: FillBoard,
  ui: FillUi,
): void {
  into.clear();
  if (module.play?.shapes !== undefined) packLetters(module, into, b, ui);
  packHeld(module, into, b, ui);
}

function packLetters(
  module: FillModule,
  into: OverlaySidecar,
  b: FillBoard,
  ui: FillUi,
): void {
  const letters = letterSlot.of(b).slice();
  const drawn = strokeEdit(module, b, ui)?.letter ?? [];
  for (let i = 0; i < drawn.length; i += 2) letters[drawn[i]] = drawn[i + 1];
  letters.forEach((v, c) => {
    into.add(c, v);
  });
}

function packHeld(
  module: FillModule,
  into: OverlaySidecar,
  b: FillBoard,
  ui: FillUi,
): void {
  const held = heldSquares(module, b, ui);
  if (held === null) return;
  const over = (x: number, y: number): boolean =>
    x >= 0 && x < b.w && held.includes(y * b.w + x);
  const { picked } = shapingUi.of(ui);
  for (const c of held)
    into.add(
      c,
      ((picked + 1) << HELD_SHIFT) |
        (outlineSides(c % b.w, Math.floor(c / b.w), over) << SIDES_SHIFT),
    );
}

/** The shape held over a square, from its word: its color, `tints` the first
 * shape's slot, in an outline of `pencil`, since nothing is laid yet and the
 * cursor's mark in it says which square a letter goes on. */
export function paintHeld(
  word: number,
  tints: number,
  pencil: number,
  frame: TileFrame,
): void {
  const shape = ((word >> HELD_SHIFT) & 0xf) - 1;
  if (shape < 0) return;
  const { dr, ts, tile } = frame;
  dr.drawRect(tile, tints + shape);
  const band = { box: tile, outer: 0, inner: Math.max(3, ts >> 3) };
  drawMarkSides(dr, band, word >> SIDES_SHIFT, pencil);
}

/** The letter penciled on a square, from its word, smaller than a given
 * one. */
export function paintLetter(word: number, pencil: number, frame: TileFrame): void {
  const v = word & LETTER;
  if (v === 0) return;
  const { dr, ts, tx, ty } = frame;
  dr.drawText(
    { x: tx + (ts >> 1), y: ty + (ts >> 1) },
    glyphFont(Math.floor(ts * 0.42)),
    pencil,
    PENTOMINO_LETTERS[v - 1],
  );
}
