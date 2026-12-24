/**
 * A sheep and a wolf, each a face from the front: the sheep a dark face in a
 * white fleece with its ears out to the sides, the wolf a gray mask with its
 * ears up and its muzzle down to a point. The two are told apart by outline
 * alone, so by a player who sees no color and at a small tile.
 */

import { BLACK, WHITE } from "../../color/colors.ts";
import { WOLF_FUR } from "../../color/materials.ts";
import { INK } from "../../color/palette.ts";
import { COL_ERROR } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Point, Rect } from "../../contract/types.ts";
import type { Painter } from "./painter.ts";

/** Where a tile's points lie, `x` and `y` from -1 to 1 across the box the face
 * is drawn in, and how long a length of the box is. */
interface Box {
  at(x: number, y: number): Point;
  size(r: number): number;
}

/** The face's box in `tile`: four fifths of it. */
function boxIn(tile: Rect): Box {
  const half = 0.4 * tile.w;
  const cx = tile.x + tile.w / 2;
  const cy = tile.y + tile.h / 2;
  return {
    at: (x, y) => ({ x: Math.round(cx + x * half), y: Math.round(cy + y * half) }),
    size: (r) => Math.max(1, r * half),
  };
}

/** How many tufts the fleece has round it, and how many points draw each. */
const TUFTS = 11;
const TUFT_POINTS = 6;

/** The fleece's outline, a ring of tufts, grown by `grow`. */
const fleece = ({ at }: Box, grow: number): Point[] =>
  Array.from({ length: TUFTS * TUFT_POINTS }, (_, i) => {
    const turn = (2 * Math.PI * i) / (TUFTS * TUFT_POINTS);
    const r = 0.82 + 0.13 * Math.abs(Math.sin((TUFTS * turn) / 2)) + grow;
    return at(r * Math.sin(turn), -r * Math.cos(turn));
  });

function drawSheep(
  dr: GameDrawing,
  box: Box,
  [wool, face]: readonly number[],
  outline: number,
): void {
  const { at, size } = box;
  dr.drawPolygon(fleece(box, 0.09), outline, outline);
  dr.drawPolygon(fleece(box, 0), wool, wool);
  for (const s of [-1, 1])
    dr.drawPolygon(
      [at(s * 0.25, -0.12), at(s * 0.68, -0.2), at(s * 0.62, 0.08), at(s * 0.28, 0.14)],
      face,
      face,
    );
  dr.drawPolygon(
    [
      at(-0.32, -0.25),
      at(0.32, -0.25),
      at(0.34, 0.2),
      at(0.2, 0.62),
      at(-0.2, 0.62),
      at(-0.34, 0.2),
    ],
    face,
    face,
  );
  for (const s of [-1, 1]) dr.drawCircle(at(s * 0.15, 0.06), size(0.08), wool, wool);
}

function drawWolf(
  dr: GameDrawing,
  { at }: Box,
  [muzzle, dark, fur]: readonly number[],
  outline: number,
): void {
  const half: readonly (readonly [number, number])[] = [
    [0.22, -0.45],
    [0.68, -0.98],
    [0.8, -0.15],
    [0.95, 0.2],
    [0.5, 0.42],
    [0.16, 0.92],
  ];
  dr.drawPolygon(
    [
      ...half.map(([x, y]) => at(x, y)),
      ...half.toReversed().map(([x, y]) => at(-x, y)),
    ],
    fur,
    outline,
  );
  dr.drawPolygon(
    [at(-0.2, 0.25), at(0.2, 0.25), at(0.13, 0.86), at(-0.13, 0.86)],
    muzzle,
    muzzle,
  );
  for (const s of [-1, 1])
    dr.drawPolygon(
      [at(s * 0.18, 0.1), at(s * 0.52, -0.14), at(s * 0.42, 0.1)],
      dark,
      dark,
    );
  dr.drawPolygon([at(-0.15, 0.68), at(0.15, 0.68), at(0, 0.92)], dark, dark);
}

/** An animal's painter: its face in its own colors, outlined in ink, or in the
 * error role where a rule breaks at its cell. */
const animal = (draw: typeof drawSheep): Painter => ({
  colors: () => [WHITE, BLACK, WOLF_FUR, INK],
  surface: null,
  paint(dr, tile, slot, error) {
    draw(dr, boxIn(tile), slot, error ? COL_ERROR : slot[3]);
  },
});

export const sheep: Painter = animal(drawSheep);
export const wolf: Painter = animal(drawWolf);
