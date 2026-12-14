/**
 * A flag on its stand: a mark on a square the player has not opened. The art
 * is upstream mines.c's.
 */

import { RED } from "../../color/colors.ts";
import { INK } from "../../color/palette.ts";
import type { Painter } from "./painter.ts";

export const flag: Painter = {
  // Red because a flag is the player's and deliberate, not because anything
  // is wrong.
  colors: () => [RED, INK],
  surface: null,
  paint(dr, { x, y, w: ts }, slot) {
    const poly = (color: number, ...at: (readonly [number, number])[]) =>
      dr.drawPolygon(
        at.map(([dx, dy]) => ({
          x: x + Math.trunc(ts * dx),
          y: y + Math.trunc(ts * dy),
        })),
        color,
        color,
      );
    poly(
      slot[1],
      [0.6, 0.35],
      [0.6, 0.7],
      [0.8, 0.8],
      [0.25, 0.8],
      [0.55, 0.7],
      [0.55, 0.35],
    );
    poly(slot[0], [0.6, 0.2], [0.6, 0.5], [0.2, 0.35]);
  },
};
