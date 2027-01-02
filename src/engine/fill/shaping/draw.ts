/** What a board whose shapes are laid draws on the shared grid: the letter the
 * player penciled on a square, the shape held over it before it is laid, the
 * squares of the letter picked, and the colors of its finished pieces. */

import { PENTOMINO_LETTERS, pentominoOf } from "../../board/pentominoes.ts";
import { FREE, SHAPE_FILLS } from "../../color/colors.ts";
import { GOAL_WASH } from "../../color/palette.ts";
import type { Color } from "../../contract/types.ts";
import { glyphFont } from "../../render/draw.ts";
import { drawMarkSides, outlineSides } from "../../render/hint-mark.ts";
import type { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import { wallGroups } from "../../solve/described-rules.ts";
import { type FillBoard, type FillModule, ruledValues, spaceOf } from "../board.ts";
import { listOf } from "../clues.ts";
import type { DrawnExtra, OwnDrawing, WholePiece } from "../extra.ts";
import { type FillUi, twoValued } from "../play.ts";
import { finishedOf } from "../render/layers/finished.ts";
import type { TileFrame } from "../render/layers/layer.ts";
import type { FillPalette } from "../render/palette.ts";
import { heldSquares, strokeEdit } from "./input.ts";
import { finishedPieces } from "./shade.ts";
import { letterSlot, wallOf } from "./state.ts";
import { shapingUi } from "./ui.ts";

/** How large a penciled letter is, of its square. */
const LETTER = 0.42;

/** Where a held shape's sides begin in its square's word, past the shape. */
const HELD = 0xf;
const SIDES_SHIFT = 4;

/** What a whole piece wears in place of the shaded color, by its shape's place in
 * the letters of `play.pieces`: strong enough to read as shaded, and none near
 * that color, a mistake's red or the hint's blues. */
export const PIECE_FILLS: readonly Color[] = [0, 2, 4, 8, 6].map((k) => FREE[k]);

/** The squares of board `b` whose clue of `kind` is the picked shape's
 * letter. */
function squaresOfShape(b: FillBoard, kind: string, ui: FillUi): number[] {
  const { picked } = shapingUi.of(ui);
  const { at, v } = listOf(b.dealt, kind);
  return picked < 0 ? [] : [...at].filter((_, k) => v[k] === picked);
}

/** The finished regions of board `b`, each its shape and its squares; `null`
 * on a board that finishes none. */
export function finishedShapes(
  module: FillModule,
  b: FillBoard,
): readonly WholePiece[] | null {
  const finished = finishedOf(module, b);
  if (finished === null) return null;
  const groups = wallGroups(ruledValues(module, b), spaceOf(module, b), wallOf(module));
  return [...groups.cells.values()]
    .filter((G) => finished[G[0]] === 1)
    .map((cells) => ({ shape: pentominoOf(b.w, cells), cells }));
}

/** Packs into `into` one more than the letter on each square of `b`, the stroke
 * under way among them, 0 for none. */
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

/** Packs into `into` one more than the shape held over each square, and the sides
 * of its outline there. */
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
      (picked + 1) | (outlineSides(c % b.w, Math.floor(c / b.w), over) << SIDES_SHIFT),
    );
}

/** The shape held over a square, from its word: its color in an outline of
 * pencil, since nothing is laid yet and the cursor's mark in it says which square
 * a letter goes on. */
function paintHeld(
  word: number,
  { COL_TINT, COL_PENCIL }: FillPalette,
  { dr, ts, tile }: TileFrame,
): void {
  const shape = (word & HELD) - 1;
  if (shape < 0) return;
  dr.drawRect(tile, COL_TINT + shape);
  const band = { box: tile, outer: 0, inner: Math.max(3, ts >> 3) };
  drawMarkSides(dr, band, word >> SIDES_SHIFT, COL_PENCIL);
}

/** The letter penciled on a square, smaller than a given one. */
function paintLetter(
  letter: number,
  { COL_PENCIL }: FillPalette,
  { dr, ts, tx, ty }: TileFrame,
): void {
  if (letter === 0) return;
  dr.drawText(
    { x: tx + (ts >> 1), y: ty + (ts >> 1) },
    glyphFont(Math.floor(ts * LETTER)),
    COL_PENCIL,
    PENTOMINO_LETTERS[letter - 1],
  );
}

/** What the mode draws of its own on `module`'s board. */
export function shapesDrawing(module: FillModule): OwnDrawing {
  const { shapes, pieces, primary } = twoValued(module.play);
  const held: DrawnExtra = {
    inTiles: {
      place: "piece",
      pack: (into, { b, ui }) => packHeld(module, into, b, ui),
      paint: paintHeld,
    },
  };
  if (pieces !== undefined)
    return {
      colors: { pencils: true, tints: PIECE_FILLS },
      drawn: [
        {
          ...held,
          whole: { wears: "piece", of: (b) => finishedPieces(b, pieces, primary) },
        },
      ],
    };
  if (shapes === undefined) throw new Error("shaping: neither shapes nor pieces");
  const letters: DrawnExtra = {
    inTiles: {
      place: "mark",
      pack: (into, { b, ui }) => packLetters(module, into, b, ui),
      paint: paintLetter,
    },
    lit(b, ui, lay) {
      for (const c of squaresOfShape(b, shapes, ui)) lay(c, 0);
    },
    inRing: (value) => (dr, tile, ink) =>
      dr.drawText(
        { x: tile.x + (tile.w >> 1), y: tile.y + (tile.h >> 1) },
        glyphFont(Math.floor(tile.w * LETTER)),
        ink,
        PENTOMINO_LETTERS[value - 1],
      ),
    whole: { wears: "surface", of: (b) => finishedShapes(module, b) ?? [] },
  };
  return {
    colors: { pencils: true, tints: SHAPE_FILLS, washes: [{ color: () => GOAL_WASH }] },
    drawn: [held, letters],
  };
}
