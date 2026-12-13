/**
 * Where a line from corner to corner meets another at a point: a piece that
 * reaches a corner (`Painter.reaches`) spills into the cells sharing a side
 * there, and each of them draws that spill, or a joint is pinched where its
 * tiles meet. Packed a corner two bits, clockwise from the top left.
 */

import { COL_ERROR } from "../../../color/roles.ts";
import type { OverlaySidecar } from "../../../render/overlay-sidecar.ts";
import { cornerStub } from "../../../render/pieces/diagonal.ts";
import type { Clues, FillBoard } from "../../board.ts";
import type { FillSetup } from "../setup.ts";
import { ERR_AT } from "../tile-word.ts";
import type { TileFrame } from "./layer.ts";

/** A spill's color, each beating the one before where two share a corner. */
const FADED = 1;
const INK = 2;
const ERROR = 3;

/** Each corner's two neighbors across a side: the step to each, and which
 * corner of that neighbor meets at the same point. */
const ACROSS = [
  [
    { dx: -1, dy: 0, corner: 1 },
    { dx: 0, dy: -1, corner: 3 },
  ],
  [
    { dx: 1, dy: 0, corner: 0 },
    { dx: 0, dy: -1, corner: 2 },
  ],
  [
    { dx: 1, dy: 0, corner: 3 },
    { dx: 0, dy: 1, corner: 1 },
  ],
  [
    { dx: -1, dy: 0, corner: 2 },
    { dx: 0, dy: 1, corner: 0 },
  ],
] as const;

/** Pack each cell's spills for this frame: `word` a cell's tile word, and
 * `faded` whether its piece is drawn quieter. */
export function packJoints<C extends Clues<C>>(
  cx: FillSetup<C>,
  joints: OverlaySidecar,
  b: FillBoard<C>,
  word: ArrayLike<number>,
  faded: (c: number) => boolean,
): void {
  joints.clear();
  const { byValue } = cx.pal;
  if (![...byValue.values()].some((p) => p.painter.reaches !== undefined)) return;
  const { w, h } = b;
  const reaches = (c: number, corner: number) =>
    byValue.get(b.values[c])?.painter.reaches?.includes(corner) === true;
  for (let c = 0; c < w * h; c++) {
    const [x, y] = [c % w, Math.floor(c / w)];
    ACROSS.forEach((sides, k) => {
      // Its own piece covers the corner.
      if (reaches(c, k)) return;
      let spill = 0;
      for (const { dx, dy, corner } of sides) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!reaches(n, corner)) continue;
        spill = Math.max(spill, word[n] & ERR_AT ? ERROR : faded(n) ? FADED : INK);
      }
      joints.add(c, spill << (2 * k));
    });
  }
}

/** Draw the spills `packed` into the tile, in the color of the pieces that
 * spill or, `faded`, in that of highlight `quiet`. */
export function paintJoints<C extends Clues<C>>(
  cx: FillSetup<C>,
  packed: number,
  frame: TileFrame,
): void {
  if (packed === 0) return;
  const ink = [...cx.pal.byValue.values()].find((p) => p.painter.reaches !== undefined)
    ?.slot[0];
  if (ink === undefined) throw new Error("render: a spill of no piece");
  const quiet =
    cx.pal.COL_HIGHLIGHT_PAINT +
    (cx.play.highlights ?? []).findIndex((h) => h.paint === "faded");
  for (let k = 0; k < 4; k++) {
    const spill = (packed >> (2 * k)) & 3;
    if (spill === 0) continue;
    const color = spill === ERROR ? COL_ERROR : spill === INK ? ink : quiet;
    cornerStub(frame.dr, frame.tile, k, color);
  }
}
