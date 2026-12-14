/**
 * A mine: a black ball with four spikes and a glint, on a square the player
 * set off or one a token may not enter.
 */

import { BLACK, WHITE } from "../../color/colors.ts";
import { INK } from "../../color/palette.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { Painter } from "./painter.ts";

/** A mine filling a tile of `ts` pixels about `c`, its body and glint in the
 * colors named and a pixel of `outline` round it. */
export function drawMine(
  dr: GameDrawing,
  { x: cx, y: cy }: Point,
  ts: number,
  { body, glint, outline }: { body: number; glint: number; outline: number },
): void {
  const r = Math.floor(ts / 2) - 3;
  const spike = Math.floor(r / 6);
  // The mine's shape in the outline's color a pixel proud of it, then the
  // mine: a rim, so a black mine stands off the dark scheme's floor.
  for (const [grow, color] of [
    [1, outline],
    [0, body],
  ]) {
    const s = spike + grow;
    const reach = r + grow;
    dr.drawCircle({ x: cx, y: cy }, Math.floor((5 * r) / 6) + grow, color, color);
    dr.drawRect({ x: cx - s, y: cy - reach, w: 2 * s + 1, h: 2 * reach + 1 }, color);
    dr.drawRect({ x: cx - reach, y: cy - s, w: 2 * reach + 1, h: 2 * s + 1 }, color);
  }
  // A glint, so it reads as a shiny sphere.
  const third = Math.floor(r / 3);
  dr.drawRect({ x: cx - third, y: cy - third, w: third, h: Math.floor(r / 4) }, glint);
}

export const mine: Painter = {
  // `BLACK` and `WHITE`, not `INK` and `PAPER`: a mine is a black ball with a
  // glint on it in both schemes.
  colors: () => [BLACK, WHITE, INK],
  surface: null,
  paint(dr, { x, y, w: ts }, slot) {
    const half = Math.floor(ts / 2);
    drawMine(dr, { x: x + half, y: y + half }, ts, {
      body: slot[0],
      glint: slot[1],
      outline: slot[2],
    });
  },
};
